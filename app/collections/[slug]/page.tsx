import { Metadata } from 'next';
import { collections, getCollectionBySlug } from '@/data/products';
import { getCachedStorefrontProducts } from '@/lib/cache/cachedData';
import CollectionClient from './CollectionClient';
import { notFound } from 'next/navigation';

export const revalidate = 300;
export const dynamicParams = true;

export async function generateStaticParams() {
  return collections.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const collection = getCollectionBySlug(slug);

  if (!collection) {
    return {
      title: 'Collection Not Found | Rangaroo',
    };
  }

  const displayName = collection.name.endsWith('Collection')
    ? collection.name
    : `${collection.name} Collection`;

  return {
    title: `${displayName} | Rangaroo DIY Paint Kits`,
    description: collection.description || `Explore our hand-picked selection of ${displayName.toLowerCase()} themed painting kits.`,
    alternates: { canonical: `/collections/${collection.slug}` },
    openGraph: {
      title: `${displayName} | Rangaroo`,
      description: collection.description || `Explore our hand-picked selection of ${displayName.toLowerCase()} themed painting kits.`,
      url: `/collections/${collection.slug}`,
    },
  };
}

export default async function CollectionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const collection = getCollectionBySlug(slug);

  if (!collection) {
    notFound();
  }

  const displayName = collection.name.endsWith('Collection')
    ? collection.name
    : `${collection.name} Collection`;
  const catalog = await getCachedStorefrontProducts();
  const products = catalog.filter(
    (p) => p.collectionId === collection.id && p.isActive !== false
  );

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://www.rangaroo.store' },
      { '@type': 'ListItem', position: 2, name: 'Collections', item: 'https://www.rangaroo.store/collections' },
      { '@type': 'ListItem', position: 3, name: displayName, item: `https://www.rangaroo.store/collections/${collection.slug}` },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <CollectionClient initialCollection={collection} initialProducts={products} />
    </>
  );
}
