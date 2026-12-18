import { Metadata } from 'next';
import ProductsClient from '@/app/products/ProductsClient';
import { getCachedStorefrontProducts } from '@/lib/cache/cachedData';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Shop All DIY Craft Paint Kits | Rangaroo',
  description:
    'Discover our handcrafted, non-toxic plaster paint kits for kids. Mini kits, fun return gifts, and deluxe signature sets delivered safely across India.',
  alternates: {
    canonical: '/shop',
  },
  openGraph: {
    title: 'Shop All DIY Craft Paint Kits | Rangaroo',
    description:
      'Discover our handcrafted, non-toxic plaster paint kits for kids. Mini kits, fun return gifts, and deluxe signature sets delivered safely across India.',
    url: '/shop',
  },
};

export default async function ShopPage() {
  const initialProducts = await getCachedStorefrontProducts();
  return <ProductsClient initialProducts={initialProducts} />;
}
