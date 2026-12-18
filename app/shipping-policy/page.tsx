import { Metadata } from 'next';
import Link from 'next/link';
import { getCachedShippingConfig } from '@/lib/cache/cachedData';
import PolicyContent from '@/components/policies/PolicyContent';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Shipping Policy | Rangaroo',
  description:
    'Weight-based Surface Shipping and Fast Air Express rates, processing timelines, and special handling for Rangaroo DIY paint kits across India.',
  alternates: {
    canonical: '/shipping-policy',
  },
  openGraph: {
    title: 'Shipping Policy | Rangaroo',
    description:
      'Weight-based Surface Shipping and Fast Air Express rates, processing timelines, and special handling for Rangaroo DIY paint kits across India.',
    url: '/shipping-policy',
  },
};

export default async function ShippingPolicyPage() {
  const { slabs, policy, contact } = await getCachedShippingConfig();

  return (
    <div className="min-h-screen bg-[#FFFDF9] pt-28 pb-20">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white rounded-3xl p-6 sm:p-10 lg:p-12 shadow-xs border border-[#EFE8DE]">
          <h1 className="text-3xl font-heading font-extrabold text-gray-900 mb-6">
            Shipping Policy
          </h1>

          <PolicyContent
            policyType="shipping"
            slabs={slabs}
            policy={policy}
            contact={contact}
          />

          <p className="mt-8 pt-6 border-t border-gray-100 text-sm text-gray-600">
            Have more questions about delivery or bulk orders?{' '}
            <Link href="/contact" className="text-[#FF5722] font-semibold hover:underline">
              Contact us
            </Link>
            .
          </p>
        </div>
      </div>
    </div>
  );
}
