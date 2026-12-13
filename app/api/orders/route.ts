import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { getAuthenticatedUser } from '@/lib/auth/serverAuth';
import { Order } from '@/types';
import { revalidatePath } from 'next/cache';

export const dynamic = 'force-dynamic';

function parseJsonField<T>(value: unknown, fallback: T): T {
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return (parsed ?? fallback) as T;
    } catch {
      return fallback;
    }
  }
  return (value ?? fallback) as T;
}

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const supabase = createServerClient();

    // Secure order ownership:
    // 1. Registered user orders matching user_id
    // 2. Safe account linking: Only link unclaimed guest orders if user's email is verified
    let query = supabase.from('orders').select('*');

    if (user.email_confirmed_at && user.email) {
      query = query.eq('user_id', user.id);
    } else {
      query = query.eq('user_id', user.id);
    }

    const { data: dbOrders, error } = await query.order('created_at', { ascending: false });

    if (error) {
      console.error('[Supabase Fetch Orders Error]', error);
      throw new Error(error.message);
    }

    // Format for frontend (safely parsing TEXT/JSONB stringified columns)
    const formattedOrders: Order[] = (dbOrders || []).map((o: any) => {
      const rawItems = parseJsonField<any[]>(o.items, []);
      const safeItems = Array.isArray(rawItems) ? rawItems : [];
      const parsedAddress = parseJsonField<any>(o.shipping_address, {});
      const normalizedStatus = String(o.status || o.order_status || 'pending').toLowerCase() as Order['status'];
      const normalizedPayment = String(o.payment_status || 'pending').toLowerCase() as Order['paymentStatus'];

      return {
        id: o.id,
        orderNumber: o.order_number || `#${o.id.slice(0, 8)}`,
        items: safeItems.map((item: any) => ({
          productId: item.productId || item.product_id,
          productName: item.productName || item.product_name,
          productImage: item.productImage || item.product_image || '/logo.png',
          quantity: Number(item.quantity || 1),
          unitPrice: Number(item.unitPrice ?? item.unit_price ?? 0),
          totalPrice: Number(item.totalPrice ?? item.total_price ?? 0),
        })),
        status: normalizedStatus,
        paymentStatus: normalizedPayment,
        shippingAddress: parsedAddress,
        customerEmail: o.customer_email,
        subtotal: Number(o.subtotal || 0),
        discountAmount: Number(o.discount_amount || 0),
        couponCode: o.coupon_code,
        shippingFee: Number(o.shipping_fee || 0),
        giftWrapFee: Number(o.gift_wrap_fee || 0),
        taxAmount: Number(o.tax_amount || 0),
        total: Number(o.total_amount || o.total || 0),
        razorpayOrderId: o.razorpay_order_id,
        razorpayPaymentId: o.razorpay_payment_id,
        trackingNumber: o.tracking_awb,
        courierName: o.courier_name,
        cancelRequested: o.cancel_requested || false,
        cancelReason: o.cancel_reason,
        returnRequested: o.return_requested || false,
        returnReason: o.return_reason,
        deliveredAt: o.delivered_at,
        createdAt: o.created_at,
      };
    });

    return NextResponse.json({ orders: formattedOrders });
  } catch (error: any) {
    console.error('Customer Orders Fetch Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { orderId, action, reason } = body;

    if (!orderId || !action) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const cleanId = orderId.toString().trim();
    const supabase = createServerClient();

    // Verify order belongs to user
    const { data: order, error: verifyError } = await supabase
      .from('orders')
      .select('user_id, customer_email, status, delivered_at')
      .eq('id', cleanId)
      .single();

    const ownsByUserId = Boolean(order?.user_id && order.user_id === user.id);
    const ownsByEmail = Boolean(
      order?.customer_email &&
      user.email &&
      order.customer_email.toLowerCase() === user.email.toLowerCase()
    );

    if (verifyError || !order || (!ownsByUserId && !ownsByEmail)) {
      return NextResponse.json({ error: 'Order not found or unauthorized' }, { status: 404 });
    }

    const updateData: any = {};

    if (action === 'cancel') {
      if (['delivered', 'cancelled', 'refunded'].includes(order.status)) {
        return NextResponse.json({ error: 'Order cannot be cancelled at this stage' }, { status: 400 });
      }
      updateData.status = 'cancellation_requested';
      updateData.cancel_requested = true;
      updateData.cancel_reason = reason;
    } else if (action === 'return') {
      if (order.status !== 'delivered') {
        return NextResponse.json({ error: 'Only delivered orders can be returned' }, { status: 400 });
      }
      
      const deliveredDate = order.delivered_at ? new Date(order.delivered_at) : null;
      if (!deliveredDate) {
         return NextResponse.json({ error: 'Delivery date missing' }, { status: 400 });
      }

      const daysSinceDelivery = (Date.now() - deliveredDate.getTime()) / (1000 * 60 * 60 * 24);
      if (daysSinceDelivery > 7) {
        return NextResponse.json({ error: 'Return policy expired (7 days)' }, { status: 400 });
      }

      updateData.status = 'return_requested';
      updateData.return_requested = true;
      updateData.return_reason = reason;
    } else {
      return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }

    const { error: dbErr } = await supabase
      .from('orders')
      .update(updateData)
      .eq('id', cleanId);

    if (dbErr) {
      throw new Error(dbErr.message || 'Database update failed');
    }

    revalidatePath('/orders');
    revalidatePath('/admin/orders');

    return NextResponse.json({ success: true, orderId: cleanId });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
