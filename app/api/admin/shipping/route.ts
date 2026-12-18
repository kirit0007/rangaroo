const FULFILLMENT_STATUSES = new Set(['pending', 'confirmed', 'processing', 'shipped', 'in_transit', 'out_for_delivery', 'delivered']);
import { validateIdentifier } from '@/lib/security/validators';
import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { requireAdminPermission, logAdminAction } from '@/lib/admin/adminAuth';
import { revalidatePath } from 'next/cache';
import {
  DEFAULT_ADMIN_COURIERS,
  DEFAULT_SHIPPING_POLICY,
  DEFAULT_SHIPPING_RULES,
  DEFAULT_WEIGHT_SLABS,
  deriveSummaryFromWeightConfig,
  extractShippingPolicy,
  extractShippingTiers,
  extractWeightSlabs,
} from '@/lib/shipping/shippingRules';
import { defaultSettings } from '@/app/api/settings/route';

export const dynamic = 'force-dynamic';

export interface CourierPartner {
  id: string;
  name: string;
  code: string;
  serviceType: 'express' | 'surface' | 'standard';
  trackingUrlTemplate: string;
  isActive: boolean;
  rating: number;
}

const defaultCouriers: CourierPartner[] = [
  {
    id: 'delhivery',
    name: 'Delhivery Surface & Express',
    code: 'DELHIVERY',
    serviceType: 'express',
    trackingUrlTemplate: 'https://www.delhivery.com/track/package/{awb}',
    isActive: true,
    rating: 4.8,
  },
  {
    id: 'bluedart',
    name: 'Blue Dart Air Express',
    code: 'BLUEDART',
    serviceType: 'express',
    trackingUrlTemplate: 'https://www.bluedart.com/tracking?awb={awb}',
    isActive: true,
    rating: 4.9,
  },
  {
    id: 'xpressbees',
    name: 'XpressBees Logistics',
    code: 'XPRESSBEES',
    serviceType: 'surface',
    trackingUrlTemplate: 'https://www.xpressbees.com/track?awb={awb}',
    isActive: true,
    rating: 4.6,
  },
  {
    id: 'dtdc',
    name: 'DTDC Courier & Cargo',
    code: 'DTDC',
    serviceType: 'standard',
    trackingUrlTemplate: 'https://www.dtdc.in/tracking/tracking_results.asp?trkid={awb}',
    isActive: true,
    rating: 4.5,
  },
];

// Sample pin code registry for Indian postal serviceability
const PINCODE_METRO_PREFIXES = ['11', '12', '40', '41', '56', '50', '60', '70'];

function lookupPincode(pincode: string) {
  const clean = pincode.trim().replace(/[^0-9]/g, '');
  if (clean.length !== 6) {
    return { serviceable: false, error: 'Pincode must be exactly 6 numeric digits' };
  }

  const prefix = clean.substring(0, 2);
  const isMetro = PINCODE_METRO_PREFIXES.includes(prefix);

  let state = 'Karnataka';
  let city = 'Bengaluru';
  let zone: 'Metro' | 'Tier 1' | 'Tier 2' | 'Special' = 'Tier 2';
  let estimatedDays = 4;

  if (prefix === '11') {
    state = 'Delhi';
    city = 'New Delhi';
    zone = 'Metro';
    estimatedDays = 2;
  } else if (prefix === '40') {
    state = 'Maharashtra';
    city = 'Mumbai';
    zone = 'Metro';
    estimatedDays = 2;
  } else if (prefix === '56') {
    state = 'Karnataka';
    city = 'Bengaluru';
    zone = 'Metro';
    estimatedDays = 2;
  } else if (prefix === '50') {
    state = 'Telangana';
    city = 'Hyderabad';
    zone = 'Metro';
    estimatedDays = 3;
  } else if (prefix === '60') {
    state = 'Tamil Nadu';
    city = 'Chennai';
    zone = 'Metro';
    estimatedDays = 3;
  } else if (prefix === '70') {
    state = 'West Bengal';
    city = 'Kolkata';
    zone = 'Metro';
    estimatedDays = 3;
  } else if (isMetro) {
    zone = 'Tier 1';
    estimatedDays = 3;
  }

  return {
    serviceable: true,
    pincode: clean,
    city,
    state,
    zone,
    estimatedDays,
    codAvailable: true,
    prepaidAvailable: true,
    supportedCouriers: ['Delhivery', 'BlueDart', 'DTDC', 'XpressBees'],
  };
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdminPermission(request, 'shipping.manage');
    if (auth.errorResponse) return auth.errorResponse;

    const { searchParams } = new URL(request.url);
    const pincode = searchParams.get('pincode');

    // 1. Pincode lookup if provided
    if (pincode) {
      const result = lookupPincode(pincode);
      return NextResponse.json(result);
    }

    // 2. Otherwise return shipping configs, weight slabs, policy, and courier partners
    const supabase = createServerClient();
    let slabs = DEFAULT_WEIGHT_SLABS;
    let policy = DEFAULT_SHIPPING_POLICY;
    let tiers = DEFAULT_SHIPPING_RULES;
    let couriers = DEFAULT_ADMIN_COURIERS;

    try {
      const { data: row } = await supabase
        .from('site_settings')
        .select('settings')
        .eq('id', 'shipping_rules')
        .maybeSingle();

      if (row?.settings) {
        slabs = extractWeightSlabs(row.settings);
        policy = extractShippingPolicy(row.settings);
        if (Array.isArray(row.settings.tiers)) {
          tiers = extractShippingTiers(row.settings);
        }
        if (Array.isArray(row.settings.couriers)) {
          couriers = row.settings.couriers;
        }
      }
    } catch {}

    const summary = deriveSummaryFromWeightConfig(slabs, policy);

    return NextResponse.json({
      couriers,
      slabs,
      policy,
      tiers,
      rules: {
        standardShippingRate: summary.standardShippingRate,
        freeShippingThreshold: summary.freeShippingThreshold,
        expressShippingFee:
          slabs.find((s) => s.method === 'express_air' && s.isActive !== false)?.rate ?? 200,
        cashOnDeliveryFee: 40,
        estimatedDeliveryDaysMin: 2,
        estimatedDeliveryDaysMax: 12,
      },
      trackingStages: [
        'Order Confirmed',
        'Packed & Ready to Dispatch',
        'Handed Over to Courier',
        'In Transit',
        'Out for Delivery',
        'Delivered',
      ],
    });
  } catch (error: any) {
    console.error('[Admin Shipping GET Error]', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdminPermission(request, 'shipping.manage');
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json();
    const { action, orderId, courierName, trackingAwb, status, reason, rules } = body;
    const supabase = createServerClient();

    // Action A: Generate AWB for an order
    if (action === 'generate_awb') {
      if (!orderId) {
        return NextResponse.json({ error: 'orderId is required to generate AWB' }, { status: 400 });
      }

      const assignedCourier = courierName || 'Delhivery Surface & Express';
      const awb = trackingAwb || `RNG-${Date.now().toString().slice(-8)}-${Math.floor(Math.random() * 900 + 100)}`;

      const { data: updatedOrder, error: updateErr } = await supabase
        .from('orders')
        .update({
          tracking_awb: awb,
          courier_name: assignedCourier,
          order_status: 'PROCESSING',
          status: 'processing',
          updated_at: new Date().toISOString(),
        })
        .eq(validateIdentifier(orderId).isUuid ? 'id' : 'order_number', validateIdentifier(orderId).value)
        .select()
        .single();

      if (updateErr) {
        return NextResponse.json({ error: updateErr.message }, { status: 400 });
      }

      await logAdminAction({
        admin: auth.admin,
        action: 'shipping.awb_generated',
        resourceType: 'order',
        resourceId: orderId,
        changes: { courierName: assignedCourier, trackingAwb: awb },
        ipAddress: request.headers.get('x-forwarded-for') || undefined,
        userAgent: request.headers.get('user-agent') || undefined,
      });

      revalidatePath('/admin/orders');
      revalidatePath('/admin/shipping');

      return NextResponse.json({
        success: true,
        orderId,
        courierName: assignedCourier,
        trackingAwb: awb,
        status: 'processing',
        message: `AWB ${awb} generated and linked to order`,
      });
    }

    // Action B: Update tracking status (Dispatched, In Transit, Delivered)
    if (action === 'update_tracking') {
      if (!orderId || !status) {
        return NextResponse.json({ error: 'orderId and status are required' }, { status: 400 });
      }

      const normStatus = status.toLowerCase();
      const dbStatus = normStatus.toUpperCase();

      const updateData: any = {
        status: normStatus,
        order_status: dbStatus,
        updated_at: new Date().toISOString(),
      };
      if (trackingAwb) updateData.tracking_awb = trackingAwb;
      if (courierName) updateData.courier_name = courierName;

      const { error: updErr } = await supabase
        .from('orders')
        .update(updateData)
        .eq(validateIdentifier(orderId).isUuid ? 'id' : 'order_number', validateIdentifier(orderId).value);

      if (updErr) {
        return NextResponse.json({ error: updErr.message }, { status: 400 });
      }

      await logAdminAction({
        admin: auth.admin,
        action: 'shipping.tracking_updated',
        resourceType: 'order',
        resourceId: orderId,
        changes: { status: normStatus, trackingAwb, courierName, reason },
        ipAddress: request.headers.get('x-forwarded-for') || undefined,
        userAgent: request.headers.get('user-agent') || undefined,
      });

      revalidatePath('/admin/orders');
      revalidatePath('/admin/shipping');

      return NextResponse.json({
        success: true,
        orderId,
        status: normStatus,
        trackingAwb,
        courierName,
      });
    }

    // Action C: Update Shipping Slabs / Policy / Couriers
    if (action === 'update_rules') {
      const { slabs: updatedSlabs, policy: updatedPolicy, tiers, couriers: updatedCouriers } = body;
      if (
        !rules &&
        !Array.isArray(updatedSlabs) &&
        !updatedPolicy &&
        !Array.isArray(tiers) &&
        !Array.isArray(updatedCouriers)
      ) {
        return NextResponse.json({ error: 'slabs, policy, tiers, or couriers payload required' }, { status: 400 });
      }

      const { data: existingRow } = await supabase
        .from('site_settings')
        .select('settings')
        .eq('id', 'shipping_rules')
        .maybeSingle();

      const prevSettings = existingRow?.settings && typeof existingRow.settings === 'object' ? existingRow.settings : {};
      const nextSlabs = Array.isArray(updatedSlabs) ? updatedSlabs : extractWeightSlabs(prevSettings);
      const nextPolicy =
        updatedPolicy && typeof updatedPolicy === 'object'
          ? {
              ...extractShippingPolicy(prevSettings),
              ...updatedPolicy,
              enableFreeSurfaceShipping: Boolean(updatedPolicy.enableFreeSurfaceShipping),
              freeSurfaceThreshold: Math.max(0, Number(updatedPolicy.freeSurfaceThreshold ?? 499)),
              damageClaimHours: Math.max(1, Number(updatedPolicy.damageClaimHours ?? 48)),
            }
          : extractShippingPolicy(prevSettings);
      const nextTiers = Array.isArray(tiers) ? tiers : extractShippingTiers(prevSettings);
      const nextCouriers = Array.isArray(updatedCouriers)
        ? updatedCouriers
        : Array.isArray(prevSettings.couriers)
          ? prevSettings.couriers
          : DEFAULT_ADMIN_COURIERS;

      const derived = deriveSummaryFromWeightConfig(nextSlabs, nextPolicy);
      const mergedShippingSettings = {
        ...prevSettings,
        ...(rules && typeof rules === 'object' ? rules : {}),
        slabs: nextSlabs,
        policy: nextPolicy,
        tiers: nextTiers,
        couriers: nextCouriers,
        freeShippingThreshold: derived.freeShippingThreshold,
        standardShippingRate: derived.standardShippingRate,
      };

      const { error: upsertErr } = await supabase.from('site_settings').upsert({
        id: 'shipping_rules',
        settings: mergedShippingSettings,
        updated_at: new Date().toISOString(),
      });

      if (upsertErr) {
        return NextResponse.json({ error: upsertErr.message }, { status: 400 });
      }

      // Sync freeShippingThreshold & standardShippingRate into global storefront settings
      if (Array.isArray(updatedSlabs) || updatedPolicy) {
        const { data: globalRow } = await supabase
          .from('site_settings')
          .select('settings')
          .eq('id', 'global')
          .maybeSingle();

        const currentGlobal = { ...defaultSettings, ...(globalRow?.settings || {}) };
        await supabase.from('site_settings').upsert({
          id: 'global',
          settings: {
            ...currentGlobal,
            freeShippingThreshold: derived.freeShippingThreshold,
            standardShippingRate: derived.standardShippingRate,
          },
          updated_at: new Date().toISOString(),
        });
      }

      await logAdminAction({
        admin: auth.admin,
        action: 'shipping.rules_updated',
        resourceType: 'shipping_rules',
        resourceId: 'shipping_rules',
        changes: {
          slabsCount: nextSlabs.length,
          enableFreeSurfaceShipping: nextPolicy.enableFreeSurfaceShipping,
          freeSurfaceThreshold: nextPolicy.freeSurfaceThreshold,
          originCity: nextPolicy.originCity,
          couriersCount: nextCouriers.length,
          summary: derived,
        },
        ipAddress: request.headers.get('x-forwarded-for') || undefined,
        userAgent: request.headers.get('user-agent') || undefined,
      });

      revalidatePath('/');
      revalidatePath('/admin/shipping');
      revalidatePath('/checkout');
      revalidatePath('/shipping-policy');

      return NextResponse.json({
        success: true,
        slabs: nextSlabs,
        policy: nextPolicy,
        tiers: nextTiers,
        couriers: nextCouriers,
        rules: mergedShippingSettings,
      });
    }

    return NextResponse.json({ error: 'Invalid or missing action in request body' }, { status: 400 });
  } catch (error: any) {
    console.error('[Admin Shipping POST Error]', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
