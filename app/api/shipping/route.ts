import { NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import {
  DEFAULT_SHIPPING_POLICY,
  DEFAULT_WEIGHT_SLABS,
  deriveSummaryFromWeightConfig,
  extractShippingPolicy,
  extractWeightSlabs,
} from '@/lib/shipping/shippingRules';
import { defaultSettings } from '@/app/api/settings/route';

export const dynamic = 'force-dynamic';

export async function GET() {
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

    const slabs = extractWeightSlabs(shippingRaw);
    const policy = extractShippingPolicy(shippingRaw);
    const summary = deriveSummaryFromWeightConfig(slabs, policy);
    const mergedGlobal = { ...defaultSettings, ...(globalRaw || {}) };

    return NextResponse.json(
      {
        slabs,
        policy,
        summary,
        contact: {
          phone: mergedGlobal.contactPhone,
          whatsappNumber: mergedGlobal.whatsappNumber,
          email: mergedGlobal.contactEmail,
          storeName: mergedGlobal.storeName,
        },
        source: shippingRaw ? 'supabase' : 'default_weight_slabs',
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
          Pragma: 'no-cache',
          Expires: '0',
        },
      }
    );
  } catch (error: any) {
    console.error('[Public Shipping GET Error]', error);
    const summary = deriveSummaryFromWeightConfig(DEFAULT_WEIGHT_SLABS, DEFAULT_SHIPPING_POLICY);
    return NextResponse.json(
      {
        slabs: DEFAULT_WEIGHT_SLABS,
        policy: DEFAULT_SHIPPING_POLICY,
        summary,
        contact: {
          phone: defaultSettings.contactPhone,
          whatsappNumber: defaultSettings.whatsappNumber,
          email: defaultSettings.contactEmail,
          storeName: defaultSettings.storeName,
        },
        source: 'fallback',
      },
      {
        headers: {
          'Cache-Control': 'no-store',
        },
      }
    );
  }
}
