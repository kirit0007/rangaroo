import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { requireAdminPermission } from '@/lib/admin/adminAuth';
import { Product } from '@/types';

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
      const parseArray = (val: unknown, fallback: string[]) => {
        if (Array.isArray(val)) return val;
        if (typeof val === 'string') {
          try {
            const parsed = JSON.parse(val);
            return Array.isArray(parsed) ? parsed : fallback;
          } catch {
            return fallback;
          }
        }
        return fallback;
      };

      const formattedProducts: Product[] = dbProducts.map((row: any) => ({
        id: row.id,
        name: row.name,
        slug: row.slug || row.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        shortDescription: row.short_description || '',
        description: row.description || '',
        price: Number(row.price),
        compareAtPrice: row.compare_at_price ? Number(row.compare_at_price) : undefined,
        categoryId: row.category_id || 'fun-paint-kit',
        collectionId: row.collection_id || 'dinosaur',
        images: parseArray(row.images, ['/logo.webp']),
        kitContents: parseArray(row.kit_contents, []),
        ageGroup: row.age_group || '5+',
        difficulty: row.difficulty || 'beginner',
        paintType: row.paint_type || 'Tempera (Washable)',
        figureCount: Number(row.figure_count || 1),
        figureSize: row.figure_size || 'medium',
        weightGrams: Number(row.weight_grams || 250),
        stockQuantity: Math.max(0, Number(row.stock ?? row.stock_quantity ?? 0) - Number(row.reserved_quantity ?? 0)),
        isActive: row.is_active !== false,
        isFeatured: row.is_featured === true,
        tags: parseArray(row.tags, []),
      }));

      return NextResponse.json({ products: formattedProducts, source: 'supabase' });
    }

    return NextResponse.json({ products: [], source: 'empty' });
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
    const { error: upsertError } = await supabase.from('products').upsert({
      id: product.id,
      name: product.name,
      slug: product.slug,
      short_description: product.shortDescription,
      description: product.description,
      price: product.price,
      compare_at_price: product.compareAtPrice,
      category_id: product.categoryId,
      collection_id: product.collectionId,
      images: JSON.stringify(product.images),
      kit_contents: JSON.stringify(product.kitContents),
      age_group: product.ageGroup,
      difficulty: product.difficulty,
      paint_type: product.paintType,
      figure_count: product.figureCount,
      figure_size: product.figureSize,
      weight_grams: product.weightGrams,
      stock: Math.max(0, Number(product.stockQuantity ?? 0)),
      is_active: product.isActive,
      is_featured: product.isFeatured,
      tags: JSON.stringify(product.tags),
    });

    if (upsertError) {
      console.error('[Supabase Product Upsert Error]', upsertError);
      return NextResponse.json({ error: upsertError.message || 'Database product upsert failed' }, { status: 500 });
    }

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
    const { error: deleteError } = await supabase.from('products').delete().eq('id', productId);

    if (deleteError) {
      console.error('[Supabase Product Delete Error]', deleteError);
      return NextResponse.json({ error: deleteError.message || 'Database product deletion failed' }, { status: 500 });
    }

    return NextResponse.json({ success: true, productId });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
