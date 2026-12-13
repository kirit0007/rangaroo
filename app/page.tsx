import type { Metadata } from 'next';
import HomeClient from '@/components/storefront/HomeClient';
import { fetchStorefrontProductsServer } from '@/lib/products/productMapper';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Rangaroo | DIY Paint Kits for Kids - Non-Toxic & Screen-Free Fun',
  description:
    'Premium DIY Paint Kits for Kids. Where Little Hands Create Big Smiles. Safe, non-toxic, and endlessly fun plaster figurines delivered across India.',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: 'Rangaroo | DIY Paint Kits for Kids - Non-Toxic & Screen-Free Fun',
    description:
      'Premium DIY Paint Kits for Kids. Safe, non-toxic plaster figurines and washable colors delivered across India.',
    url: '/',
    images: [{ url: '/og-image.jpg', width: 1200, height: 630, alt: 'Rangaroo DIY Paint Kits for Kids' }],
  },
};

export default async function HomePage() {
  const initialProducts = await fetchStorefrontProductsServer();
  return <HomeClient initialProducts={initialProducts} />;
}
