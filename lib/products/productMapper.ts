import { Product } from '@/types';
import { products as defaultProducts } from '@/data/products';
import { createServerClient } from '@/lib/supabase/server';
import { validateIdentifier } from '@/lib/security/validators';

function parseStringArray(val: unknown, fallback: string[]): string[] {
  if (Array.isArray(val)) {
    return val.filter((v): v is string => typeof v === 'string' && v.trim() !== '');
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return fallback;
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.filter((v): v is string => typeof v === 'string' && v.trim() !== '');
      }
    } catch {
      return fallback;
    }
  }
  return fallback;
}

/**
 * Formats a row from public.products into the storefront/admin Product shape.
 */
export function formatDbProduct(row: Record<string, any>): Product & {
  physicalStock: number;
  reservedStock: number;
  availableStock: number;
  createdAt?: string;
  updatedAt?: string;
} {
  const physicalStock = Number(row.stock ?? row.stock_quantity ?? 0);
  const reservedStock = Number(row.reserved_quantity ?? 0);
  const availableStock = Math.max(0, physicalStock - reservedStock);
  const slug =
    row.slug ||
    String(row.name || row.id || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');

  const staticFallback = defaultProducts.find((p) => p.id === row.id || p.slug === slug);

  return {
    id: String(row.id),
    name: String(row.name || ''),
    slug,
    shortDescription: row.short_description || staticFallback?.shortDescription || '',
    description: row.description || staticFallback?.description || '',
    price: Number(row.price || 0),
    compareAtPrice: row.compare_at_price ? Number(row.compare_at_price) : undefined,
    categoryId: row.category_id || staticFallback?.categoryId || 'fun-paint-kit',
    collectionId: row.collection_id || staticFallback?.collectionId || 'dinosaur',
    images: parseStringArray(row.images, ['/logo.png']),
    kitContents: parseStringArray(row.kit_contents, staticFallback?.kitContents || []),
    ageGroup: row.age_group || staticFallback?.ageGroup || '5+',
    difficulty: row.difficulty || staticFallback?.difficulty || 'beginner',
    paintType: row.paint_type || staticFallback?.paintType || 'Tempera (Washable)',
    figureCount: Number(row.figure_count ?? staticFallback?.figureCount ?? 1),
    figureSize: row.figure_size || staticFallback?.figureSize || 'medium',
    weightGrams: Number(row.weight_grams ?? staticFallback?.weightGrams ?? 250),
    stockQuantity: availableStock,
    physicalStock,
    reservedStock,
    availableStock,
    isActive: row.is_active !== false,
    isFeatured: row.is_featured === true,
    tags: parseStringArray(row.tags, staticFallback?.tags || []),
    metaTitle: row.meta_title || staticFallback?.metaTitle,
    metaDescription: row.meta_description || staticFallback?.metaDescription,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Builds an update/upsert payload containing ONLY columns present in the live public.products schema,
 * passing native JS string[] arrays for Postgres text[] columns (never JSON.stringify).
 */
export function buildProductDbUpdate(input: Record<string, any>, isCreate = false): Record<string, any> {
  const payload: Record<string, any> = {
    updated_at: new Date().toISOString(),
  };

  if (input.name !== undefined) payload.name = String(input.name).trim();
  if (input.slug !== undefined) {
    payload.slug = String(input.slug)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }
  if (input.shortDescription !== undefined) payload.short_description = String(input.shortDescription || '');
  if (input.description !== undefined) payload.description = String(input.description || '');
  if (input.price !== undefined && !Number.isNaN(Number(input.price))) payload.price = Number(input.price);
  if (input.compareAtPrice !== undefined) {
    payload.compare_at_price = input.compareAtPrice ? Number(input.compareAtPrice) : null;
  }
  if (input.categoryId !== undefined) payload.category_id = input.categoryId;
  if (input.collectionId !== undefined) payload.collection_id = input.collectionId;
  if (input.images !== undefined) {
    const imgs = parseStringArray(input.images, ['/logo.png']);
    payload.images = imgs.length > 0 ? imgs : ['/logo.png'];
  }
  if (input.kitContents !== undefined) {
    payload.kit_contents = parseStringArray(input.kitContents, []);
  }
  if (input.paintType !== undefined) payload.paint_type = String(input.paintType || 'Tempera (Washable)');
  if (input.figureCount !== undefined && !Number.isNaN(Number(input.figureCount))) {
    payload.figure_count = Number(input.figureCount);
  }
  if (input.weightGrams !== undefined && !Number.isNaN(Number(input.weightGrams))) {
    payload.weight_grams = Math.max(1, Math.round(Number(input.weightGrams)));
  }
  if (input.stockQuantity !== undefined || input.stock !== undefined) {
    const rawStock = input.stockQuantity ?? input.stock;
    if (!Number.isNaN(Number(rawStock))) {
      payload.stock = Math.max(0, Number(rawStock));
    }
  }
  if (input.isActive !== undefined) payload.is_active = Boolean(input.isActive);
  if (input.isFeatured !== undefined) payload.is_featured = Boolean(input.isFeatured);
  if (input.isNewLaunch !== undefined) payload.is_new_launch = Boolean(input.isNewLaunch);

  if (isCreate) {
    payload.created_at = input.createdAt || new Date().toISOString();
    payload.short_description = payload.short_description ?? '';
    payload.description = payload.description ?? (payload.short_description || String(input.name || 'DIY Paint Kit'));
    payload.paint_type = payload.paint_type ?? 'Tempera (Washable)';
    payload.figure_count = payload.figure_count ?? 1;
    payload.weight_grams = payload.weight_grams ?? 250;
    payload.category_id = payload.category_id || 'fun-paint-kit';
    payload.collection_id = payload.collection_id || 'dinosaur';
    payload.images = payload.images || ['/logo.png'];
    payload.kit_contents = payload.kit_contents || [];
    payload.stock = payload.stock ?? 50;
    payload.is_active = payload.is_active ?? true;
    payload.is_featured = payload.is_featured ?? false;
  }

  return payload;
}

/**
 * Finds a single product row by ID or slug without SQL/PostgREST string interpolation.
 */
export async function findProductRowByIdentifier(
  supabase: ReturnType<typeof createServerClient>,
  identifier: string
) {
  const clean = identifier.trim();
  const parsed = validateIdentifier(clean);

  // Try direct id match (safe when id is text/slug-style or valid UUID)
  const { data: byId } = await supabase
    .from('products')
    .select('*')
    .eq('id', parsed.isUuid ? parsed.value : clean)
    .maybeSingle();

  if (byId) return byId;

  const { data: bySlug } = await supabase
    .from('products')
    .select('*')
    .eq('slug', clean)
    .maybeSingle();

  return bySlug || null;
}

/**
 * Deletes a product safely by verifying no active checkout reservations exist and
 * clearing historical FK-constrained inventory_reservations / inventory_movements rows first.
 */
export async function deleteProductSafely(
  supabase: ReturnType<typeof createServerClient>,
  productId: string
): Promise<{ deleted?: any; error?: string; status?: number }> {
  // 1. Protect active in-flight checkouts
  const nowIso = new Date().toISOString();
  const { data: activeHolds } = await supabase
    .from('inventory_reservations')
    .select('id')
    .eq('product_id', productId)
    .eq('status', 'PENDING')
    .gt('expires_at', nowIso)
    .limit(1);

  if (activeHolds && activeHolds.length > 0) {
    return {
      error:
        'Cannot delete this product while a customer checkout is actively reserving stock. Wait a few minutes or hide the product instead.',
      status: 409,
    };
  }

  // 2. Clear historical FK references (orders store JSON line-item snapshots so order history stays intact)
  const { error: resDelErr } = await supabase
    .from('inventory_reservations')
    .delete()
    .eq('product_id', productId);
  if (resDelErr && resDelErr.code !== '42P01') {
    return { error: resDelErr.message, status: 400 };
  }

  const { error: movDelErr } = await supabase
    .from('inventory_movements')
    .delete()
    .eq('product_id', productId);
  if (movDelErr && movDelErr.code !== '42P01') {
    return { error: movDelErr.message, status: 400 };
  }

  // 3. Delete product row
  const { data: deleted, error: prodDelErr } = await supabase
    .from('products')
    .delete()
    .eq('id', productId)
    .select()
    .single();

  if (prodDelErr) {
    return { error: prodDelErr.message, status: 400 };
  }

  return { deleted };
}

/**
 * Fetches live active products from Supabase for Server Components with static fallback on DB failure.
 */
export async function fetchStorefrontProductsServer(): Promise<Product[]> {
  try {
    const supabase = createServerClient();
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .eq('is_active', true)
      .order('created_at', { ascending: false });

    if (!error && Array.isArray(data)) {
      return data.map((row) => formatDbProduct(row));
    }
  } catch (err) {
    console.warn('[fetchStorefrontProductsServer] Falling back to static catalog:', err);
  }
  return defaultProducts.filter((p) => p.isActive !== false);
}
