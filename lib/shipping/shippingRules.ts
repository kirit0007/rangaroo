import type { CourierConfig, ShippingRule } from '@/lib/admin/adminTypes';

export const DEFAULT_SHIPPING_RULES: ShippingRule[] = [
  {
    id: 'rule-standard',
    name: 'Standard Surface Shipping',
    minOrderAmount: 0,
    maxOrderAmount: 498,
    rate: 60,
    isFree: false,
    estimatedDays: '3-5 Business Days',
    isActive: true,
  },
  {
    id: 'rule-free',
    name: 'Free Express Tier (₹499+)',
    minOrderAmount: 499,
    rate: 0,
    isFree: true,
    estimatedDays: '2-4 Business Days',
    isActive: true,
  },
  {
    id: 'rule-express',
    name: 'Priority Air Express',
    minOrderAmount: 0,
    rate: 120,
    isFree: false,
    estimatedDays: '1-2 Business Days',
    isActive: true,
  },
];

export const DEFAULT_ADMIN_COURIERS: CourierConfig[] = [
  {
    id: 'cour-delhivery',
    name: 'Delhivery Surface & Express',
    code: 'DELHIVERY',
    isActive: true,
    trackingUrlTemplate: 'https://www.delhivery.com/track/package/{awb}',
    apiConnected: true,
    serviceablePincodesCount: 19200,
  },
  {
    id: 'cour-shiprocket',
    name: 'Shiprocket Multi-Carrier Hub',
    code: 'SHIPROCKET',
    isActive: true,
    trackingUrlTemplate: 'https://shiprocket.co/tracking/{awb}',
    apiConnected: true,
    serviceablePincodesCount: 24000,
  },
  {
    id: 'cour-bluedart',
    name: 'BlueDart Aviation Express',
    code: 'BLUEDART',
    isActive: true,
    trackingUrlTemplate: 'https://www.bluedart.com/tracking?awb={awb}',
    apiConnected: true,
    serviceablePincodesCount: 14500,
  },
  {
    id: 'cour-dtdc',
    name: 'DTDC Courier Service',
    code: 'DTDC',
    isActive: false,
    trackingUrlTemplate: 'https://www.dtdc.in/tracking/{awb}',
    apiConnected: false,
    serviceablePincodesCount: 11000,
  },
];

export function extractShippingTiers(rawSettings: any): ShippingRule[] {
  if (rawSettings && Array.isArray(rawSettings.tiers)) {
    return rawSettings.tiers;
  }
  if (Array.isArray(rawSettings)) {
    return rawSettings;
  }
  return DEFAULT_SHIPPING_RULES;
}

export function deriveSummaryFromTiers(
  tiers: ShippingRule[],
  fallbackStandardRate = 60
): { freeShippingThreshold: number; standardShippingRate: number } {
  const activeTiers = tiers.filter((t) => t.isActive !== false);
  const freeTiers = activeTiers
    .filter((t) => t.isFree || Number(t.rate) === 0)
    .sort((a, b) => Number(a.minOrderAmount || 0) - Number(b.minOrderAmount || 0));

  const paidTiers = activeTiers
    .filter((t) => !t.isFree && Number(t.rate) > 0)
    .sort((a, b) => Number(a.rate) - Number(b.rate));

  const freeShippingThreshold = freeTiers.length > 0 ? Number(freeTiers[0].minOrderAmount || 0) : 0;
  const standardShippingRate =
    paidTiers.length > 0 ? Number(paidTiers[0].rate) : activeTiers.length === 0 ? 0 : fallbackStandardRate;

  return { freeShippingThreshold, standardShippingRate };
}

export function computeCheckoutShippingFee(
  subtotal: number,
  rawShippingSettings: any,
  globalSettings: any
): number {
  if (subtotal <= 0) return 0;

  if (rawShippingSettings && Array.isArray(rawShippingSettings.tiers)) {
    const activeTiers = (rawShippingSettings.tiers as ShippingRule[]).filter((t) => t.isActive !== false);
    if (activeTiers.length === 0) {
      return 0;
    }

    const matching = activeTiers.filter((t) => {
      const min = Number(t.minOrderAmount || 0);
      const max = t.maxOrderAmount !== undefined && t.maxOrderAmount !== null ? Number(t.maxOrderAmount) : Infinity;
      return subtotal >= min && subtotal <= max;
    });

    if (matching.length > 0) {
      // If a free tier matches this subtotal, grant free shipping; otherwise use the lowest matching standard rate
      const freeMatch = matching.find((t) => t.isFree || Number(t.rate) === 0);
      if (freeMatch) return 0;
      const sortedPaid = [...matching].sort((a, b) => Number(a.rate) - Number(b.rate));
      return Math.max(0, Number(sortedPaid[0].rate || 0));
    }

    const summary = deriveSummaryFromTiers(activeTiers, Number(globalSettings?.standardShippingRate ?? 60));
    if (summary.freeShippingThreshold > 0 && subtotal >= summary.freeShippingThreshold) {
      return 0;
    }
    return Math.max(0, summary.standardShippingRate);
  }

  // Fallback to global settings if custom tiers haven't been saved yet
  const threshold =
    globalSettings?.freeShippingThreshold !== undefined && globalSettings?.freeShippingThreshold !== null
      ? Number(globalSettings.freeShippingThreshold)
      : 499;
  const standardRate =
    globalSettings?.standardShippingRate !== undefined && globalSettings?.standardShippingRate !== null
      ? Number(globalSettings.standardShippingRate)
      : 60;

  if (threshold > 0 && subtotal >= threshold) return 0;
  return Math.max(0, standardRate);
}
