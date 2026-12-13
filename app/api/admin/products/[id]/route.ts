import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { requireAdminPermission, logAdminAction } from '@/lib/admin/adminAuth';
import { revalidatePath } from 'next/cache';
import {
  buildProductDbUpdate,
  findProductRowByIdentifier,
  formatDbProduct,
} from '@/lib/products/productMapper';

export const dynamic = 'force-dynamic';

function revalidateStorefrontProductPaths(slug?: string | null) {
  revalidatePath('/');
  revalidatePath('/shop');
  revalidatePath('/products');
  revalidatePath('/collections');
  revalidatePath('/admin/products');
  if (slug) {
    revalidatePath(`/products/${slug}`);
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminPermission(request, 'products.read');
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await params;
    const supabase = createServerClient();

    const p = await findProductRowByIdentifier(supabase, id);
    if (!p) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    return NextResponse.json({ product: formatDbProduct(p) });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminPermission(request, 'products.manage');
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await params;
    const body = await request.json();
    const supabase = createServerClient();

    const existing = await findProductRowByIdentifier(supabase, id);
    if (!existing) {
      return NextResponse.json({ error: 'Product not found in database' }, { status: 404 });
    }

    const updateData = buildProductDbUpdate(body, false);

    const { data: updated, error } = await supabase
      .from('products')
      .update(updateData)
      .eq('id', existing.id)
      .select()
      .single();

    if (error) {
      console.error('[Admin Products PATCH DB Error]', error);
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await logAdminAction({
      admin: auth.admin,
      action: 'products.update',
      resourceType: 'product',
      resourceId: existing.id,
      changes: updateData,
    });

    revalidateStorefrontProductPaths(updated.slug || existing.slug);

    return NextResponse.json({ success: true, product: formatDbProduct(updated) });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminPermission(request, 'products.manage');
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await params;
    const supabase = createServerClient();

    const existing = await findProductRowByIdentifier(supabase, id);
    if (!existing) {
      return NextResponse.json({ error: 'Product not found in database' }, { status: 404 });
    }

    const { data: deleted, error } = await supabase
      .from('products')
      .delete()
      .eq('id', existing.id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await logAdminAction({
      admin: auth.admin,
      action: 'products.delete',
      resourceType: 'product',
      resourceId: existing.id,
      changes: { deletedProduct: deleted },
    });

    revalidateStorefrontProductPaths(deleted?.slug || existing.slug);

    return NextResponse.json({ success: true, message: `Product ${existing.id} deleted` });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
