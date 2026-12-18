import { getGuestTrackingHmacSecret, PRIMARY_GUEST_TRACKING_KEY_VERSION, validateIdentifier } from '@/lib/security/validators';
import {
  calculateWeightShippingQuote,
  extractShippingPolicy,
  extractWeightSlabs,
} from '@/lib/shipping/shippingRules';
import type { ShippingMethodId } from '@/lib/admin/adminTypes';
import { products as defaultProducts } from '@/data/products';
import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { getAuthenticatedUser } from '@/lib/auth/serverAuth';
import Razorpay from 'razorpay';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request);
    const body = await request.json();
    const { items, couponCode, shippingAddress, isGiftWrapped, giftMessage, shippingMethod: rawShippingMethod } = body;
    const shippingMethod: ShippingMethodId =
      rawShippingMethod === 'express_air' ? 'express_air' : 'surface';

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: 'Cart items are required' }, { status: 400 });
    }
    if (!shippingAddress || !shippingAddress.fullName || !shippingAddress.phone || !shippingAddress.pincode) {
      return NextResponse.json({ error: 'Complete shipping address is required' }, { status: 400 });
    }

    // Strict input validation: reject missing product IDs, non-positive integer / null / negative quantities
    for (const item of items) {
      if (!item || typeof item !== 'object') {
        return NextResponse.json({ error: 'Invalid cart item payload' }, { status: 400 });
      }
      if (!item.productId || typeof item.productId !== 'string' || item.productId.trim() === '') {
        return NextResponse.json({ error: 'Missing or invalid productId in cart items' }, { status: 400 });
      }
      const qty = item.quantity;
      if (qty === null || qty === undefined || typeof qty !== 'number' || !Number.isInteger(qty) || qty <= 0) {
        return NextResponse.json(
          { error: `Invalid quantity for product "${item.productId}". Quantity must be a positive integer.` },
          { status: 400 }
        );
      }
    }

    // Step 1: Aggregate duplicate cart lines by identifier before stock validation or reservation creation
    const aggregatedMap = new Map<string, { quantity: number; slug?: string }>();
    for (const item of items) {
      const pid = item.productId.trim();
      const rawSlug = typeof item.slug === 'string' && item.slug.trim() ? item.slug.trim() : undefined;
      const existing = aggregatedMap.get(pid);
      aggregatedMap.set(pid, {
        quantity: (existing?.quantity || 0) + item.quantity,
        slug: existing?.slug || rawSlug,
      });
    }

    const uniqueProductIds = Array.from(aggregatedMap.keys());
    const supabase = createServerClient();

    // Helper: select authoritative product columns, falling back safely if optional columns differ
    const PRODUCT_COLUMNS = 'id, name, slug, price, compare_at_price, stock, reserved_quantity, images, is_active, weight_grams';
    const isMissingColumnError = (err: any) =>
      err?.code === '42703' ||
      err?.code === 'PGRST204' ||
      /column .* does not exist|could not find the .* column|schema cache/i.test(String(err?.message || ''));

    const runProductQuery = async (
      applyFilter: (query: any) => any
    ): Promise<{ rows: any[] | null; error: any }> => {
      const first = await applyFilter(supabase.from('products').select(PRODUCT_COLUMNS));
      if (!first.error) {
        return { rows: first.data || [], error: null };
      }
      if (isMissingColumnError(first.error)) {
        console.warn('Checkout product column fallback triggered:', first.error.message || first.error);
        const fallback = await applyFilter(supabase.from('products').select('*'));
        if (!fallback.error) {
          return { rows: fallback.data || [], error: null };
        }
        return { rows: null, error: fallback.error };
      }
      return { rows: null, error: first.error };
    };

    // Detect UUID vs non-UUID identifiers so non-UUID strings never hit a UUID column filter
    const uuidIds: string[] = [];
    const nonUuidIds: string[] = [];
    for (const id of uniqueProductIds) {
      const { isUuid } = validateIdentifier(id);
      if (isUuid) {
        uuidIds.push(id);
      } else {
        nonUuidIds.push(id);
      }
    }

    // Build candidate slugs from cart item slugs, non-UUID IDs, and static catalog mappings
    const staticById = new Map(defaultProducts.map((p) => [p.id, p]));
    const staticBySlug = new Map(defaultProducts.map((p) => [p.slug, p]));
    const candidateSlugsSet = new Set<string>();
    for (const [pid, entry] of aggregatedMap.entries()) {
      if (entry.slug) candidateSlugsSet.add(entry.slug);
      if (!validateIdentifier(pid).isUuid) {
        candidateSlugsSet.add(pid);
        const staticMatch = staticById.get(pid) || staticBySlug.get(pid);
        if (staticMatch?.slug) candidateSlugsSet.add(staticMatch.slug);
      }
    }
    const candidateSlugs = Array.from(candidateSlugsSet);

    const fetchedRows: any[] = [];

    if (uuidIds.length > 0) {
      const { rows, error: productsErr } = await runProductQuery((q) => q.in('id', uuidIds));
      if (productsErr || !rows) {
        console.error('Checkout product lookup error:', productsErr);
        return NextResponse.json({ error: 'Failed to fetch product data' }, { status: 500 });
      }
      fetchedRows.push(...rows);
    }

    if (candidateSlugs.length > 0) {
      const { rows, error: productsErr } = await runProductQuery((q) => q.in('slug', candidateSlugs));
      if (productsErr || !rows) {
        console.error('Checkout product lookup error:', productsErr);
        return NextResponse.json({ error: 'Failed to fetch product data' }, { status: 500 });
      }
      fetchedRows.push(...rows);
    }

    const byId = new Map<string, any>();
    const bySlug = new Map<string, any>();
    for (const row of fetchedRows) {
      if (row?.id) byId.set(String(row.id), row);
      if (row?.slug) bySlug.set(String(row.slug), row);
    }

    const resolveProduct = (pid: string, entrySlug?: string) => {
      if (byId.has(pid)) return byId.get(pid);
      if (entrySlug && bySlug.has(entrySlug)) return bySlug.get(entrySlug);
      if (bySlug.has(pid)) return bySlug.get(pid);
      const staticMatch = staticById.get(pid) || staticBySlug.get(pid);
      if (staticMatch?.slug && bySlug.has(staticMatch.slug)) return bySlug.get(staticMatch.slug);
      return undefined;
    };

    // Fallback for TEXT primary-key `public.products` if a non-UUID ID wasn't matched by slug
    const unmatchedNonUuidIds = nonUuidIds.filter((pid) => !resolveProduct(pid, aggregatedMap.get(pid)?.slug));
    if (unmatchedNonUuidIds.length > 0) {
      let idColumnSupportsText = fetchedRows.some(
        (r) => typeof r?.id === 'string' && !validateIdentifier(r.id).isUuid
      );
      if (!idColumnSupportsText) {
        const { data: sampleRows, error: sampleErr } = await supabase
          .from('products')
          .select('id')
          .limit(1);
        if (sampleErr) {
          console.error('Checkout product lookup error:', sampleErr);
          return NextResponse.json({ error: 'Failed to fetch product data' }, { status: 500 });
        }
        if (sampleRows && sampleRows.length > 0 && typeof sampleRows[0].id === 'string') {
          idColumnSupportsText = !validateIdentifier(sampleRows[0].id).isUuid;
        }
      }

      if (idColumnSupportsText) {
        const { rows, error: productsErr } = await runProductQuery((q) => q.in('id', unmatchedNonUuidIds));
        if (productsErr || !rows) {
          console.error('Checkout product lookup error:', productsErr);
          return NextResponse.json({ error: 'Failed to fetch product data' }, { status: 500 });
        }
        for (const row of rows) {
          if (row?.id) byId.set(String(row.id), row);
          if (row?.slug) bySlug.set(String(row.slug), row);
        }
      }
    }

    // Aggregate resolved quantities by authoritative DB product ID
    const resolvedTotals = new Map<string, { product: any; quantity: number }>();
    for (const [productId, entry] of aggregatedMap.entries()) {
      const product = resolveProduct(productId, entry.slug);
      if (!product) {
        return NextResponse.json({ error: `Product not found: ${productId}` }, { status: 400 });
      }
      const existing = resolvedTotals.get(product.id);
      resolvedTotals.set(product.id, {
        product,
        quantity: (existing?.quantity || 0) + entry.quantity,
      });
    }

    const validatedItems: Array<{
      productId: string; productName: string; productImage: string;
      quantity: number; unitPrice: number; totalPrice: number; weightGrams: number;
    }> = [];

    for (const { product, quantity: aggregatedQty } of resolvedTotals.values()) {
      if (product.is_active === false) {
        return NextResponse.json({ error: `Product "${product.name}" is no longer available` }, { status: 400 });
      }

      // Validate available stock = stock - reserved_quantity (safe defaults if columns omitted)
      const currentStock = Number(product.stock ?? product.stock_quantity ?? 0);
      const reservedQty = Number(product.reserved_quantity ?? 0);
      const availableStock = currentStock - reservedQty;

      if (availableStock < aggregatedQty) {
        return NextResponse.json({
          error: `Insufficient stock for "${product.name}". Available: ${Math.max(0, availableStock)}`
        }, { status: 400 });
      }

      let images: string[] = [];
      try {
        images = typeof product.images === 'string' ? JSON.parse(product.images) : (Array.isArray(product.images) ? product.images : []);
      } catch {
        images = [];
      }

      const staticFallback = staticById.get(product.id) || (product.slug ? staticBySlug.get(product.slug) : undefined);
      const unitWeightGrams = Math.max(
        1,
        Number(product.weight_grams ?? staticFallback?.weightGrams ?? 250)
      );

      validatedItems.push({
        productId: product.id,
        productName: product.name,
        productImage: images[0] || '/logo.png',
        quantity: aggregatedQty,
        unitPrice: Number(product.price),
        totalPrice: Number(product.price) * aggregatedQty,
        weightGrams: unitWeightGrams,
      });
    }

    // Step 3: Calculate base totals server-side using authoritative weight-based shipping rules
    const subtotal = validatedItems.reduce((sum, i) => sum + i.totalPrice, 0);
    const totalWeightGrams = validatedItems.reduce((sum, i) => sum + i.weightGrams * i.quantity, 0);
    let shippingRulesRaw: any = null;
    try {
      const { data: settingsRows } = await supabase
        .from('site_settings')
        .select('id, settings')
        .eq('id', 'shipping_rules')
        .maybeSingle();
      if (settingsRows?.settings) shippingRulesRaw = settingsRows.settings;
    } catch {
      // Fallback to default weight slabs
    }

    const activeSlabs = extractWeightSlabs(shippingRulesRaw);
    const activePolicy = extractShippingPolicy(shippingRulesRaw);
    const shippingQuote = calculateWeightShippingQuote({
      totalWeightGrams,
      subtotal,
      method: shippingMethod,
      slabs: activeSlabs,
      policy: activePolicy,
    });

    if (!shippingQuote.available) {
      return NextResponse.json(
        { error: shippingQuote.reasonIfUnavailable || 'Selected shipping method is unavailable for this parcel weight' },
        { status: 400 }
      );
    }

    const shippingFee = shippingQuote.fee;
    const giftWrapFee = isGiftWrapped ? 30 : 0;
    const taxAmount = 0;

    // Step 4: Determine guest status and generate high-entropy guest tracking token if guest
    const isGuest = !user;
    let rawGuestToken: string | null = null;
    let versionedTrackingHash: string | null = null;
    let trackingExpiresAt: string | null = null;

    if (isGuest) {
      // 256 bits of high entropy
      rawGuestToken = crypto.randomBytes(32).toString('hex');
      const hmacSecret = getGuestTrackingHmacSecret(PRIMARY_GUEST_TRACKING_KEY_VERSION);
      const hmacDigest = crypto.createHmac('sha256', hmacSecret).update(rawGuestToken).digest('hex');
      versionedTrackingHash = `${PRIMARY_GUEST_TRACKING_KEY_VERSION}:${hmacDigest}`;
      trackingExpiresAt = new Date(Date.now() + 30 * 86400000).toISOString();
    }

    const orderId = crypto.randomUUID();
    const orderNumber = `#${Date.now().toString().slice(-6)}`;

    // Step 5: Secure inventory holds via reserve_order_inventory RPC before external gateway / DB order creation
    const reservationPayload = validatedItems.map(item => ({
      product_id: item.productId,
      quantity: item.quantity,
    }));

    const { data: resData, error: resErr } = await supabase.rpc('reserve_order_inventory', {
      p_order_id: orderId,
      p_items: reservationPayload,
      p_duration_minutes: 15,
    });

    if (resErr || !resData?.success) {
      console.error('[Checkout] Inventory reservation failed:', resErr || resData);
      const errMsg = resErr?.message || resData?.message || 'Failed to secure inventory hold';
      return NextResponse.json({ error: errMsg }, { status: 400 });
    }

    // Step 6: Store pending order in database to anchor subtotal and customer identity
    const customerEmail = shippingAddress.email || user?.email || null;
    let discountAmount = 0;
    let validatedCouponCode: string | null = null;
    const initialTotal = Math.max(1, subtotal + shippingFee + giftWrapFee + taxAmount);

    const baseOrderRecord = {
      id: orderId,
      order_number: orderNumber,
      status: 'pending',
      order_status: 'PENDING',
      payment_status: 'PENDING',
      subtotal,
      shipping_fee: shippingFee,
      gift_wrap_fee: giftWrapFee,
      tax_amount: taxAmount,
      discount_amount: 0,
      coupon_code: null,
      total: initialTotal,
      total_amount: initialTotal,
      customer_email: customerEmail,
      user_id: user?.id || null,
      is_guest: isGuest,
      tracking_token_hash: isGuest ? versionedTrackingHash : null,
      tracking_token_expires_at: isGuest ? trackingExpiresAt : null,
      shipping_address: JSON.stringify({
        ...shippingAddress,
        isGiftWrapped: !!isGiftWrapped,
        giftMessage: giftMessage || '',
        shippingMethod,
        totalWeightGrams,
      }),
      items: JSON.stringify(validatedItems),
      created_at: new Date().toISOString(),
    };

    let { error: insertErr } = await supabase.from('orders').insert({
      ...baseOrderRecord,
      customer_name: shippingAddress.fullName || null,
      customer_phone: shippingAddress.phone || null,
    });

    if (insertErr && isMissingColumnError(insertErr)) {
      console.warn('[Checkout] Order insert optional column fallback triggered:', insertErr.message || insertErr);
      ({ error: insertErr } = await supabase.from('orders').insert(baseOrderRecord));
    }

    if (insertErr) {
      console.error('[Checkout] Order insert error:', insertErr);
      const { data: holds } = await supabase
        .from('inventory_reservations')
        .select('id, product_id, quantity')
        .eq('order_id', orderId)
        .eq('status', 'PENDING');
      if (holds && holds.length > 0) {
        for (const h of holds) {
          const { data: prod } = await supabase
            .from('products')
            .select('reserved_quantity')
            .eq('id', h.product_id)
            .single();
          if (prod) {
            await supabase
              .from('products')
              .update({ reserved_quantity: Math.max(0, Number(prod.reserved_quantity || 0) - Number(h.quantity || 0)) })
              .eq('id', h.product_id);
          }
        }
        await supabase
          .from('inventory_reservations')
          .update({ status: 'RELEASED', updated_at: new Date().toISOString() })
          .eq('order_id', orderId)
          .eq('status', 'PENDING');
      }
      return NextResponse.json({ error: 'Failed to create order' }, { status: 500 });
    }

    // Step 7: Wire atomic coupon reservation via reserve_coupon_usage tied to persisted order
    if (couponCode && typeof couponCode === 'string' && couponCode.trim() !== '') {
      const codeToApply = couponCode.trim().toUpperCase();
      const { data: couponRes, error: couponErr } = await supabase.rpc('reserve_coupon_usage', {
        p_code: codeToApply,
        p_order_id: orderId,
        p_duration_minutes: 15,
      });

      if (couponErr || !couponRes?.success) {
        const errMsg = couponErr?.message || couponRes?.error || 'Invalid or inapplicable coupon';
        console.error('[Checkout] Coupon reservation failed:', errMsg);
        // Safely rollback inventory hold and delete uncommitted order
        await supabase.rpc('cancel_order_and_restore_inventory', {
          p_order_id: orderId,
          p_reason: `Coupon reservation failed: ${errMsg}`,
        });
        await supabase.from('orders').delete().eq('id', orderId);
        return NextResponse.json({ error: errMsg }, { status: 400 });
      }

      discountAmount = Number(couponRes.discount_amount || 0);
      validatedCouponCode = couponRes.code || codeToApply;

      // Update persisted order with authoritative coupon discount and recalculated total
      const updatedTotal = Math.max(1, subtotal + shippingFee + giftWrapFee + taxAmount - discountAmount);
      const { error: couponUpdateErr } = await supabase.from('orders').update({
        discount_amount: discountAmount,
        coupon_code: validatedCouponCode,
        total: updatedTotal,
        total_amount: updatedTotal,
      }).eq('id', orderId);
      if (couponUpdateErr) {
        await supabase.rpc('release_coupon_usage', { p_order_id: orderId });
        await supabase.rpc('cancel_order_and_restore_inventory', {
          p_order_id: orderId,
          p_reason: 'Failed to persist coupon discount on order',
        });
        await supabase.from('orders').delete().eq('id', orderId);
        return NextResponse.json({ error: 'Failed to apply coupon to order' }, { status: 500 });
      }
    }

    const finalTotal = Math.max(1, subtotal + shippingFee + giftWrapFee + taxAmount - discountAmount);
    const amountInPaise = Math.round(finalTotal * 100);

    if (!Number.isInteger(amountInPaise) || amountInPaise < 100) {
      if (validatedCouponCode) {
        await supabase.rpc('release_coupon_usage', { p_order_id: orderId });
      }
      await supabase.rpc('cancel_order_and_restore_inventory', {
        p_order_id: orderId,
        p_reason: 'Order amount below minimum 100 paise',
      });
      await supabase.from('orders').delete().eq('id', orderId);
      return NextResponse.json({ error: 'Order amount must be at least ₹1 (100 paise)' }, { status: 400 });
    }

    // Step 8: Create Razorpay order with server-calculated final total
    const key_id = process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
    const key_secret = process.env.RAZORPAY_KEY_SECRET;
    if (!key_id || !key_secret) {
      if (validatedCouponCode) {
        await supabase.rpc('release_coupon_usage', { p_order_id: orderId });
      }
      await supabase.rpc('cancel_order_and_restore_inventory', {
        p_order_id: orderId,
        p_reason: 'Payment gateway configuration missing',
      });
      await supabase.from('orders').delete().eq('id', orderId);
      return NextResponse.json({ error: 'Payment gateway not configured' }, { status: 500 });
    }

    const razorpay = new Razorpay({ key_id, key_secret });
    let razorpayOrder;
    try {
      razorpayOrder = await razorpay.orders.create({
        amount: amountInPaise,
        currency: 'INR',
        receipt: `rcpt_${Date.now()}`,
      });
    } catch (rzpErr: any) {
      console.error('[Checkout] Razorpay error:', rzpErr);
      if (validatedCouponCode) {
        await supabase.rpc('release_coupon_usage', { p_order_id: orderId });
      }
      await supabase.rpc('cancel_order_and_restore_inventory', {
        p_order_id: orderId,
        p_reason: 'Razorpay order creation failed',
      });
      await supabase.from('orders').delete().eq('id', orderId);
      const isAuthFailure =
        rzpErr?.statusCode === 401 ||
        /authentication failed/i.test(String(rzpErr?.error?.description || rzpErr?.message || ''));
      return NextResponse.json(
        { error: isAuthFailure ? 'Payment gateway authentication failed' : 'Failed to initiate payment gateway order' },
        { status: isAuthFailure ? 401 : 500 }
      );
    }

    // Step 9: Bind Razorpay order ID to persisted order (check error to prevent orphaned payments)
    const { error: bindErr } = await supabase.from('orders').update({
      razorpay_order_id: razorpayOrder.id,
      updated_at: new Date().toISOString(),
    }).eq('id', orderId);
    if (bindErr) {
      console.error('[Checkout] Failed to bind razorpay_order_id:', bindErr);
      if (validatedCouponCode) {
        await supabase.rpc('release_coupon_usage', { p_order_id: orderId });
      }
      await supabase.rpc('cancel_order_and_restore_inventory', {
        p_order_id: orderId,
        p_reason: 'Failed to bind payment gateway order ID',
      });
      await supabase.from('orders').delete().eq('id', orderId);
      return NextResponse.json({ error: 'Failed to initialize payment session' }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      order_id: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency || 'INR',
      razorpayOrderId: razorpayOrder.id,
      key: key_id,
      orderId,
      orderNumber,
      total: finalTotal,
      subtotal,
      shippingFee,
      shippingMethod,
      totalWeightGrams,
      giftWrapFee,
      discountAmount,
      amountInPaise,
      ...(isGuest && rawGuestToken ? { guestTrackingToken: rawGuestToken } : {}),
    });
  } catch (error: any) {
    console.error('[Checkout Error]', error);
    return NextResponse.json({ error: error.message || 'Checkout failed' }, { status: 500 });
  }
}
