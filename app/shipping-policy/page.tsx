import { Metadata } from 'next';
import Link from 'next/link';
import { createServerClient } from '@/lib/supabase/server';
import {
  DEFAULT_SHIPPING_POLICY,
  DEFAULT_WEIGHT_SLABS,
  extractShippingPolicy,
  extractWeightSlabs,
} from '@/lib/shipping/shippingRules';
import { defaultSettings } from '@/app/api/settings/route';
import PolicyContent from '@/components/policies/PolicyContent';

export const dynamic = 'force-dynamic';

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

async function getLiveShippingPolicyData() {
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
}

export default async function ShippingPolicyPage() {
  const { slabs, policy, contact } = await getLiveShippingPolicyData();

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
