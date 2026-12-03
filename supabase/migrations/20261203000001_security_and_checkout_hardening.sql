-- Security & Checkout Hardening Migration (Audit Remediation)
-- Fixes:
--   1. H7: Replace STORE_ADMIN denylist in has_admin_permission with explicit allowlist; revoke authenticated INSERT on admin_audit_logs.
--   2. H2: Canonical v_order.id locking & reservation queries + case-insensitive PAID idempotency + physical stock floor in confirm_order_payment (5-arg canonical signature).
--   3. M1: Atomic ON CONFLICT upsert in check_rate_limit (preserving p_limit parameter name) to prevent 23505 unique_violation races.

-- 1. Hardened RBAC permission function (explicit allowlist for all 6 roles)
CREATE OR REPLACE FUNCTION public.has_admin_permission(required_permission TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_role TEXT;
BEGIN
  SELECT role INTO v_role
  FROM public.admin_users
  WHERE id = auth.uid() AND is_active = true;

  IF v_role IS NULL THEN
    RETURN false;
  END IF;

  CASE v_role
    WHEN 'SUPER_ADMIN' THEN
      RETURN true;
    WHEN 'STORE_ADMIN' THEN
      RETURN required_permission IN (
        'products.read', 'products.manage', 'inventory.read', 'inventory.adjust',
        'collections.manage', 'orders.read', 'orders.read_masked', 'orders.fulfill',
        'orders.cancel', 'orders.refund', 'customers.read', 'customers.read_masked',
        'customers.export', 'coupons.manage', 'campaigns.manage', 'reviews.read',
        'reviews.moderate', 'cms.manage', 'shipping.manage'
      );
    WHEN 'ORDER_MANAGER' THEN
      RETURN required_permission IN (
        'products.read', 'inventory.read', 'orders.read', 'orders.read_masked',
        'orders.fulfill', 'orders.cancel', 'orders.refund', 'shipping.manage'
      );
    WHEN 'PRODUCT_MANAGER' THEN
      RETURN required_permission IN (
        'products.read', 'products.manage', 'inventory.read', 'inventory.adjust',
        'collections.manage'
      );
    WHEN 'CONTENT_MANAGER' THEN
      RETURN required_permission IN (
        'products.read', 'cms.manage', 'reviews.read', 'reviews.moderate',
        'campaigns.manage'
      );
    WHEN 'SUPPORT_AGENT' THEN
      RETURN required_permission IN (
        'products.read', 'orders.read_masked', 'customers.read_masked', 'reviews.read'
      );
    ELSE
      RETURN false;
  END CASE;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.has_admin_permission(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_admin_permission(TEXT) TO authenticated, service_role;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.admin_audit_logs FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.admin_audit_logs TO authenticated;
GRANT ALL ON public.admin_audit_logs TO service_role;

-- 2. Atomic check_rate_limit (fixes 23505 unique_violation race; preserves p_limit parameter name)
CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_key TEXT,
  p_limit INTEGER,
  p_window_seconds INTEGER
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_count INTEGER;
  v_now TIMESTAMPTZ := pg_catalog.clock_timestamp();
BEGIN
  INSERT INTO public.rate_limits (key, count, window_start)
  VALUES (p_key, 1, v_now)
  ON CONFLICT (key) DO UPDATE
  SET
    count = CASE
      WHEN public.rate_limits.window_start < (v_now - pg_catalog.make_interval(secs => p_window_seconds))
      THEN 1
      ELSE public.rate_limits.count + 1
    END,
    window_start = CASE
      WHEN public.rate_limits.window_start < (v_now - pg_catalog.make_interval(secs => p_window_seconds))
      THEN v_now
      ELSE public.rate_limits.window_start
    END
  RETURNING count INTO v_count;

  RETURN v_count <= p_limit;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.check_rate_limit(TEXT, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_rate_limit(TEXT, INTEGER, INTEGER) TO service_role;

-- 3. Hardened confirm_order_payment (canonical 5-arg signature, v_order.id locking, case-insensitive PAID, physical stock floor)
DROP FUNCTION IF EXISTS public.confirm_order_payment(TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.confirm_order_payment(
  p_order_id TEXT,
  p_payment_id TEXT,
  p_razorpay_order_id TEXT DEFAULT NULL,
  p_amount NUMERIC DEFAULT NULL,
  p_currency TEXT DEFAULT 'INR'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_order RECORD;
  v_res RECORD;
  v_prod RECORD;
  v_active_count INTEGER := 0;
BEGIN
  IF p_order_id IS NULL OR p_order_id = '' THEN
    RAISE EXCEPTION 'INVALID_ARGUMENT: p_order_id is required';
  END IF;

  IF p_payment_id IS NULL OR p_payment_id = '' THEN
    RAISE EXCEPTION 'INVALID_ARGUMENT: p_payment_id is required';
  END IF;

  -- Lock order row FOR UPDATE using canonical lookup
  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id OR order_number = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ORDER_NOT_FOUND: Order % not found', p_order_id;
  END IF;

  -- Level 1: Canonical order-level transactional advisory lock on v_order.id
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(v_order.id));

  -- Validate payment parameters against persisted order
  IF p_currency IS NOT NULL AND pg_catalog.upper(p_currency) != 'INR' THEN
    RAISE EXCEPTION 'INVALID_CURRENCY: Expected INR, got %', p_currency;
  END IF;

  IF p_razorpay_order_id IS NOT NULL AND v_order.razorpay_order_id IS NOT NULL AND v_order.razorpay_order_id != p_razorpay_order_id THEN
    RAISE EXCEPTION 'ORDER_MISMATCH: razorpay_order_id mismatch (expected %, got %)', v_order.razorpay_order_id, p_razorpay_order_id;
  END IF;

  IF p_amount IS NOT NULL AND v_order.total_amount IS NOT NULL AND p_amount != v_order.total_amount THEN
    RAISE EXCEPTION 'AMOUNT_MISMATCH: Expected total_amount %, got %', v_order.total_amount, p_amount;
  END IF;

  -- Case-insensitive idempotency check
  IF pg_catalog.upper(coalesce(v_order.payment_status, '')) = 'PAID' THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', true,
      'idempotent', true,
      'order_id', v_order.id,
      'status', v_order.order_status,
      'message', 'Order payment already confirmed'
    );
  END IF;

  -- Check active unexpired pending reservations keyed by canonical v_order.id
  SELECT pg_catalog.count(*) INTO v_active_count
  FROM public.inventory_reservations
  WHERE order_id = v_order.id
    AND status = 'PENDING'
    AND expires_at > pg_catalog.clock_timestamp();

  IF v_active_count = 0 THEN
    UPDATE public.orders
    SET payment_status = 'PAID',
        order_status = CASE WHEN pg_catalog.upper(coalesce(v_order.order_status, '')) = 'CANCELLED' THEN 'CANCELLED' ELSE 'INVENTORY_CONFLICT' END,
        razorpay_payment_id = coalesce(p_payment_id, razorpay_payment_id),
        updated_at = pg_catalog.clock_timestamp()
    WHERE id = v_order.id;

    RETURN pg_catalog.jsonb_build_object(
      'success', true,
      'conflict', CASE WHEN pg_catalog.upper(coalesce(v_order.order_status, '')) = 'CANCELLED' THEN false ELSE true END,
      'idempotent', false,
      'order_id', v_order.id,
      'status', CASE WHEN pg_catalog.upper(coalesce(v_order.order_status, '')) = 'CANCELLED' THEN 'CANCELLED' ELSE 'INVENTORY_CONFLICT' END,
      'message', CASE WHEN pg_catalog.upper(coalesce(v_order.order_status, '')) = 'CANCELLED' THEN 'Payment captured for cancelled order; order remains cancelled' ELSE 'Payment captured but inventory hold expired; order flagged for recovery' END
    );
  END IF;

  -- Level 2: Lock products in strict ascending ID order to prevent deadlocks
  PERFORM 1
  FROM public.products p
  WHERE p.id IN (
    SELECT ir.product_id
    FROM public.inventory_reservations ir
    WHERE ir.order_id = v_order.id AND ir.status = 'PENDING' AND ir.expires_at > pg_catalog.clock_timestamp()
  )
  ORDER BY p.id ASC
  FOR UPDATE;

  -- Level 3: Lock reservations in ascending product_id order and verify physical stock floor
  FOR v_res IN
    SELECT id, product_id, quantity
    FROM public.inventory_reservations
    WHERE order_id = v_order.id AND status = 'PENDING' AND expires_at > pg_catalog.clock_timestamp()
    ORDER BY product_id ASC
    FOR UPDATE
  LOOP
    SELECT id, stock, reserved_quantity INTO v_prod
    FROM public.products
    WHERE id = v_res.product_id;

    IF NOT FOUND OR v_prod.stock < v_res.quantity THEN
      UPDATE public.orders
      SET payment_status = 'PAID',
          order_status = 'INVENTORY_CONFLICT',
          razorpay_payment_id = coalesce(p_payment_id, razorpay_payment_id),
          updated_at = pg_catalog.clock_timestamp()
      WHERE id = v_order.id;

      RETURN pg_catalog.jsonb_build_object(
        'success', false,
        'conflict', true,
        'idempotent', false,
        'order_id', v_order.id,
        'status', 'INVENTORY_CONFLICT',
        'message', 'Insufficient physical stock during payment confirmation'
      );
    END IF;

    UPDATE public.products
    SET stock = stock - v_res.quantity,
        reserved_quantity = GREATEST(0, reserved_quantity - v_res.quantity),
        updated_at = pg_catalog.clock_timestamp()
    WHERE id = v_prod.id;

    UPDATE public.inventory_reservations
    SET status = 'CONFIRMED',
        updated_at = pg_catalog.clock_timestamp()
    WHERE id = v_res.id;

    INSERT INTO public.inventory_movements (
      product_id,
      quantity_change,
      previous_stock,
      new_stock,
      previous_reserved,
      new_reserved,
      movement_type,
      reference_id,
      notes
    ) VALUES (
      v_res.product_id,
      -v_res.quantity,
      v_prod.stock,
      v_prod.stock - v_res.quantity,
      v_prod.reserved_quantity,
      GREATEST(0, v_prod.reserved_quantity - v_res.quantity),
      'RESERVATION_CONFIRMED',
      v_order.id,
      'Payment captured, stock permanently deducted'
    );
  END LOOP;

  UPDATE public.orders
  SET payment_status = 'PAID',
      order_status = 'PROCESSING',
      razorpay_payment_id = coalesce(p_payment_id, razorpay_payment_id),
      updated_at = pg_catalog.clock_timestamp()
  WHERE id = v_order.id;

  RETURN pg_catalog.jsonb_build_object(
    'success', true,
    'idempotent', false,
    'order_id', v_order.id,
    'status', 'PROCESSING',
    'message', 'Payment confirmed and inventory deducted'
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.confirm_order_payment(TEXT, TEXT, TEXT, NUMERIC, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_order_payment(TEXT, TEXT, TEXT, NUMERIC, TEXT) TO service_role;
