import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { requireAdminPermission, logAdminAction } from '@/lib/admin/adminAuth';
import { validateIdentifier } from '@/lib/security/validators';
import { revalidatePath } from 'next/cache';

export const dynamic = 'force-dynamic';

async function findCouponByIdentifier(
  supabase: ReturnType<typeof createServerClient>,
  rawId: string
) {
  const parsed = validateIdentifier(rawId);
  if (parsed.isUuid) {
    const { data: byId } = await supabase
      .from('coupons')
      .select('*')
      .eq('id', parsed.value)
      .maybeSingle();
    if (byId) return byId;
  }

  const cleanCode = rawId.trim().toUpperCase();
  const { data: byCode } = await supabase
    .from('coupons')
    .select('*')
    .eq('code', cleanCode)
    .maybeSingle();
  return byCode || null;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminPermission(request, 'coupons.manage');
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await params;
    const supabase = createServerClient();
    const coupon = await findCouponByIdentifier(supabase, id);

    if (!coupon) {
      return NextResponse.json({ error: 'Coupon not found' }, { status: 404 });
    }

    return NextResponse.json({ coupon });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminPermission(request, 'coupons.manage');
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await params;
    const body = await request.json();
    const supabase = createServerClient();

    const existing = await findCouponByIdentifier(supabase, id);
    if (!existing) {
      return NextResponse.json({ error: 'Coupon not found' }, { status: 404 });
    }

    const updateData: any = {
      updated_at: new Date().toISOString(),
    };

    if (body.discountType !== undefined) updateData.discount_type = String(body.discountType).toLowerCase() === 'fixed' ? 'fixed' : 'percentage';
    if (body.discountValue !== undefined) updateData.discount_value = Number(body.discountValue);
    if (body.minOrderAmount !== undefined) updateData.min_order_amount = Number(body.minOrderAmount);
    if (body.maxDiscountAmount !== undefined) {
      const cap = body.maxDiscountAmount ? Number(body.maxDiscountAmount) : null;
      updateData.max_discount_amount = cap;
      updateData.max_discount = cap;
    }
    if (body.usageLimit !== undefined || body.maxUses !== undefined) {
      const limitVal = body.usageLimit ?? body.maxUses;
      updateData.max_uses = limitVal ? Number(limitVal) : null;
    }
    if (body.validFrom !== undefined) updateData.valid_from = body.validFrom ? new Date(body.validFrom).toISOString() : null;
    if (body.validUntil !== undefined) updateData.valid_until = body.validUntil ? new Date(body.validUntil).toISOString() : null;
    if (body.isActive !== undefined) updateData.is_active = Boolean(body.isActive);
    if (body.is_active !== undefined) updateData.is_active = Boolean(body.is_active);

    const { data: updated, error } = await supabase
      .from('coupons')
      .update(updateData)
      .eq('code', existing.code)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await logAdminAction({
      admin: auth.admin,
      action: 'coupons.update',
      resourceType: 'coupon',
      resourceId: existing.code,
      changes: updateData,
    });

    revalidatePath('/');
    revalidatePath('/checkout');
    revalidatePath('/admin/coupons');

    return NextResponse.json({ success: true, coupon: updated });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminPermission(request, 'coupons.manage');
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await params;
    const supabase = createServerClient();

    const existing = await findCouponByIdentifier(supabase, id);
    if (!existing) {
      return NextResponse.json({ error: 'Coupon not found' }, { status: 404 });
    }

    const { data: deleted, error } = await supabase
      .from('coupons')
      .delete()
      .eq('code', existing.code)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await logAdminAction({
      admin: auth.admin,
      action: 'coupons.delete',
      resourceType: 'coupon',
      resourceId: existing.code,
      changes: { deletedCoupon: deleted },
    });

    revalidatePath('/');
    revalidatePath('/checkout');
    revalidatePath('/admin/coupons');

    return NextResponse.json({ success: true, deletedCoupon: deleted });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
