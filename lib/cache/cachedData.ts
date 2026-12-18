import { cache } from 'react';
import { unstable_cache, revalidatePath, revalidateTag } from 'next/cache';
import type { Product } from '@/types';
import { products as defaultProducts } from '@/data/products';
import { createServerClient } from '@/lib/supabase/server';
import { formatDbProduct } from '@/lib/products/productMapper';
import {
  DEFAULT_SHIPPING_POLICY,
  DEFAULT_WEIGHT_SLABS,
  extractShippingPolicy,
  extractWeightSlabs,
} from '@/lib/shipping/shippingRules';
import { defaultSettings } from '@/app/api/settings/route';
import type { ShippingPolicyConfig, WeightShippingSlab } from '@/lib/admin/adminTypes';
import type { PolicyContactInfo } from '@/components/policies/PolicyContent';

export interface CachedShippingConfig {
  slabs: WeightShippingSlab[];
  policy: ShippingPolicyConfig;
  contact: PolicyContactInfo;
}

const fetchProductsCached = unstable_cache(
  async (): Promise<Product[]> => {
    try {
      const supabase = createServerClient();
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (!error && Array.isArray(data) && data.length > 0) {
        return data.map((row) => formatDbProduct(row));
      }
    } catch (err) {
      console.warn('[getCachedStorefrontProducts] Falling back to static catalog:', err);
    }
    return defaultProducts.filter((p) => p.isActive !== false);
  },
  ['storefront-products-v1'],
  { revalidate: 300, tags: ['products'] }
);

/**
 * Request-deduplicated + cross-request cached active storefront catalog.
 */
export const getCachedStorefrontProducts = cache(async (): Promise<Product[]> => {
  return fetchProductsCached();
});

/**
 * Single cached lookup for a product by slug or id (deduplicated between generateMetadata and Page).
 */
export const getCachedProductBySlug = cache(async (slug: string): Promise<Product | null> => {
  const catalog = await getCachedStorefrontProducts();
  const match = catalog.find((p) => p.slug === slug || p.id === slug);
  if (match) return match;
  return defaultProducts.find((p) => p.slug === slug || p.id === slug) || null;
});

const fetchShippingConfigCached = unstable_cache(
  async (): Promise<CachedShippingConfig> => {
    try {
      const supabase = createServerClient();
      const { data: rows } = await supabase
        .from('site_settings')
        .select('id, settings')
        .in('id', ['shipping_rules', 'global']);

      let shippingRaw: any = null;
      let globalRaw: any = null;
      for (const row of rows || []) {
        if (row.id === 'shipping_rules') shippingRaw = row.settings;
        if (row.id === 'global') globalRaw = row.settings;
      }

      const mergedGlobal = { ...defaultSettings, ...(globalRaw || {}) };
      return {
        slabs: extractWeightSlabs(shippingRaw),
        policy: extractShippingPolicy(shippingRaw),
        contact: {
          phone: mergedGlobal.contactPhone,
          whatsappNumber: mergedGlobal.whatsappNumber,
          email: mergedGlobal.contactEmail,
          storeName: mergedGlobal.storeName,
        },
      };
    } catch {
      return {
        slabs: DEFAULT_WEIGHT_SLABS,
        policy: DEFAULT_SHIPPING_POLICY,
        contact: {
          phone: defaultSettings.contactPhone,
          whatsappNumber: defaultSettings.whatsappNumber,
          email: defaultSettings.contactEmail,
          storeName: defaultSettings.storeName,
        },
      };
    }
  },
  ['storefront-shipping-config-v1'],
  { revalidate: 300, tags: ['shipping', 'settings'] }
);

export const getCachedShippingConfig = cache(async (): Promise<CachedShippingConfig> => {
  return fetchShippingConfigCached();
});

export function revalidateCatalogCache(slug?: string | null) {
  try {
    revalidateTag('products', { expire: 0 });
  } catch {}
  revalidatePath('/');
  revalidatePath('/shop');
  revalidatePath('/products');
  revalidatePath('/collections', 'layout');
  revalidatePath('/admin/products');
  if (slug) {
    revalidatePath(`/products/${slug}`);
  }
}

export function revalidateShippingCache() {
  try {
    revalidateTag('shipping', { expire: 0 });
    revalidateTag('settings', { expire: 0 });
  } catch {}
  revalidatePath('/');
  revalidatePath('/checkout');
  revalidatePath('/shipping-policy');
  revalidatePath('/products', 'layout');
  revalidatePath('/admin/shipping');
}
