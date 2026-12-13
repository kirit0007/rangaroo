import type { Metadata } from 'next';
import CollectionsClient from './CollectionsClient';

export const metadata: Metadata = {
  title: 'DIY Craft Paint Kit Collections | Rangaroo',
  description:
    'Browse themed DIY plaster paint kit collections for kids — Dinosaur, Space, Vehicle, Animal, Food, Cartoon, Princess, and Wizarding Magic.',
  alternates: {
    canonical: '/collections',
  },
  openGraph: {
    title: 'DIY Craft Paint Kit Collections | Rangaroo',
    description:
      'Browse themed DIY plaster paint kit collections for kids — Dinosaur, Space, Vehicle, Animal, Food, Cartoon, Princess, and Wizarding Magic.',
    url: '/collections',
  },
};

export default function CollectionsPage() {
  return <CollectionsClient />;
}
