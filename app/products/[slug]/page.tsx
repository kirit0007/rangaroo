import { Metadata } from 'next';
import { getProductBySlug, products as defaultProducts } from '@/data/products';
import { createServerClient } from '@/lib/supabase/server';
import {
  fetchStorefrontProductsServer,
  findProductRowByIdentifier,
  formatDbProduct,
} from '@/lib/products/productMapper';
import ProductClient from './ProductClient';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

async function resolveProductBySlugServer(slug: string) {
  try {
    const supabase = createServerClient();
    const row = await findProductRowByIdentifier(supabase, slug);
    if (row && row.is_active !== false) {
      return formatDbProduct(row);
    }
  } catch (err) {
    console.warn('[ProductDetailPage] DB lookup failed, falling back to static catalog:', err);
  }
  return defaultProducts.find((p) => p.slug === slug || p.id === slug) || getProductBySlug(slug) || null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = await resolveProductBySlugServer(slug);

  if (!product) {
    return { title: 'Product Not Found | Rangaroo' };
  }

  const imageUrl = product.images?.[0] || '/logo.png';

  return {
    title: `${product.name} | Rangaroo DIY Paint Kits`,
    description: product.description,
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: {
      title: `${product.name} | Rangaroo`,
      description: product.description,
      url: `/products/${product.slug}`,
      images: [{ url: imageUrl }],
    },
  };
}

export default async function ProductDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await resolveProductBySlugServer(slug);

  if (!product) {
    notFound();
  }

  const catalog = await fetchStorefrontProductsServer();
  const relatedProducts = catalog
    .filter((p) => p.collectionId === product.collectionId && p.id !== product.id && p.isActive !== false)
    .slice(0, 4);

  const productJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    image: product.images?.map((img) => (img.startsWith('http') ? img : `https://www.rangaroo.store${img}`)) || [],
    brand: {
      '@type': 'Brand',
      name: 'Rangaroo',
    },
    offers: {
      '@type': 'Offer',
      url: `https://www.rangaroo.store/products/${product.slug}`,
      priceCurrency: 'INR',
      price: product.price,
      availability: product.stockQuantity > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      seller: {
        '@type': 'Organization',
        name: 'Rangaroo',
      },
    },
  };

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://www.rangaroo.store' },
      { '@type': 'ListItem', position: 2, name: 'Shop', item: 'https://www.rangaroo.store/products' },
      { '@type': 'ListItem', position: 3, name: product.name, item: `https://www.rangaroo.store/products/${product.slug}` },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <ProductClient initialProduct={product} initialRelatedProducts={relatedProducts} />
    </>
  );
}
