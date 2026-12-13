import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { requireAdminPermission } from '@/lib/admin/adminAuth';
import { revalidatePath } from 'next/cache';
import {
  buildProductDbUpdate,
  deleteProductSafely,
  formatDbProduct,
} from '@/lib/products/productMapper';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const supabase = createServerClient();
    const { data: dbProducts, error } = await supabase
      .from('products')
      .select('*')
      .eq('is_active', true)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('[GET /api/products] Supabase query error:', error.message);
      return NextResponse.json({ products: [], source: 'error_fallback' }, { status: 500 });
    }

    if (dbProducts && dbProducts.length > 0) {
      const formattedProducts = dbProducts.map((row: any) => formatDbProduct(row));
      return NextResponse.json(
        { products: formattedProducts, source: 'supabase' },
        {
          headers: {
            'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
          },
        }
      );
    }

    return NextResponse.json({ products: [], source: 'supabase' });
  } catch (err: unknown) {
    console.error('[GET /api/products] Unexpected error:', err);
    return NextResponse.json({ products: [], source: 'error_fallback' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdminPermission(request, 'products.manage');
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json();
    const { product } = body;

    if (!product) {
      return NextResponse.json({ error: 'Product payload required' }, { status: 400 });
    }

    // Upsert into Supabase DB
    const supabase = createServerClient();
    const dbPayload: Record<string, any> = {
      id: product.id,
      ...buildProductDbUpdate(product, true),
    };
    const { error: upsertError } = await supabase.from('products').upsert(dbPayload);

    if (upsertError) {
      console.error('[Supabase Product Upsert Error]', upsertError);
      return NextResponse.json({ error: upsertError.message || 'Database product upsert failed' }, { status: 500 });
    }

    revalidatePath('/');
    revalidatePath('/shop');
    revalidatePath('/products');
    revalidatePath(`/products/${dbPayload.slug || product.slug}`);
    revalidatePath('/collections');
    revalidatePath('/admin/products');

    return NextResponse.json({ success: true, product });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await requireAdminPermission(request, 'products.manage');
    if (auth.errorResponse) return auth.errorResponse;

    const { searchParams } = new URL(request.url);
    const productId = searchParams.get('id');

    if (!productId) {
      return NextResponse.json({ error: 'Product ID required' }, { status: 400 });
    }

    const supabase = createServerClient();
    const result = await deleteProductSafely(supabase, productId);

    if (result.error) {
      console.error('[Supabase Product Delete Error]', result.error);
      return NextResponse.json({ error: result.error || 'Database product deletion failed' }, { status: result.status || 500 });
    }

    revalidatePath('/');
    revalidatePath('/shop');
    revalidatePath('/products');
    revalidatePath('/collections');
    revalidatePath('/admin/products');

    return NextResponse.json({ success: true, productId });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
