import type {
  CourierConfig,
  ShippingMethodId,
  ShippingPolicyConfig,
  ShippingRule,
  WeightShippingSlab,
} from '@/lib/admin/adminTypes';

export const DEFAULT_WEIGHT_SLABS: WeightShippingSlab[] = [
  // Surface Shipping (Standard Delivery)
  {
    id: 'surface-1kg',
    method: 'surface',
    label: 'Up to 1,000 g',
    minWeightGrams: 0,
    maxWeightGrams: 1000,
    rate: 70,
    isActive: true,
  },
  {
    id: 'surface-2kg',
    method: 'surface',
    label: '1–2 kg',
    minWeightGrams: 1001,
    maxWeightGrams: 2000,
    rate: 140,
    isActive: true,
  },
  {
    id: 'surface-5kg',
    method: 'surface',
    label: '2–5 kg',
    minWeightGrams: 2001,
    maxWeightGrams: 5000,
    rate: 350,
    isActive: true,
  },
  {
    id: 'surface-10kg',
    method: 'surface',
    label: '5–10 kg',
    minWeightGrams: 5001,
    maxWeightGrams: 10000,
    rate: 600,
    isActive: true,
  },
  {
    id: 'surface-14kg',
    method: 'surface',
    label: '10–14 kg',
    minWeightGrams: 10001,
    maxWeightGrams: 14000,
    rate: 840,
    isActive: true,
  },
  {
    id: 'surface-20kg',
    method: 'surface',
    label: '14–20 kg',
    minWeightGrams: 14001,
    maxWeightGrams: 20000,
    rate: 1200,
    isActive: true,
  },

  // Fast Air Delivery (Express)
  {
    id: 'air-1kg',
    method: 'express_air',
    label: 'Up to 1,000 g',
    minWeightGrams: 0,
    maxWeightGrams: 1000,
    rate: 200,
    isActive: true,
  },
  {
    id: 'air-2kg',
    method: 'express_air',
    label: '1–2 kg',
    minWeightGrams: 1001,
    maxWeightGrams: 2000,
    rate: 400,
    isActive: true,
  },
  {
    id: 'air-3kg',
    method: 'express_air',
    label: '2–3 kg',
    minWeightGrams: 2001,
    maxWeightGrams: 3000,
    rate: 600,
    isActive: true,
  },
  {
    id: 'air-4kg',
    method: 'express_air',
    label: '3–4 kg',
    minWeightGrams: 3001,
    maxWeightGrams: 4000,
    rate: 800,
    isActive: true,
  },
  {
    id: 'air-5kg',
    method: 'express_air',
    label: '4–5 kg',
    minWeightGrams: 4001,
    maxWeightGrams: 5000,
    rate: 1000,
    isActive: true,
  },
];

export const DEFAULT_SHIPPING_POLICY: ShippingPolicyConfig = {
  originCity: 'Pune',
  processingTime: '1–5 business days (Monday–Saturday, excluding public holidays)',
  coverageArea: 'We currently ship across India only. We do not offer international shipping at this time.',
  surfaceEstimate: '2–12 business days',
  surfaceExample:
    'For example, deliveries from Pune to Mumbai generally take around 1–2 business days, while deliveries from Pune to Kolkata may take approximately 6–7 business days.',
  airEstimate: '2–4 business days',
  damageClaimHours: 48,
  lastUpdatedLabel: 'December 2026',
  enableFreeSurfaceShipping: false,
  freeSurfaceThreshold: 499,
};

export const DEFAULT_SHIPPING_RULES: ShippingRule[] = [
  {
    id: 'rule-standard',
    name: 'Standard Surface Shipping',
    minOrderAmount: 0,
    maxOrderAmount: 498,
    rate: 70,
    isFree: false,
    estimatedDays: '2–12 Business Days',
    isActive: true,
  },
  {
    id: 'rule-express',
    name: 'Fast Air Delivery (Express)',
    minOrderAmount: 0,
    rate: 200,
    isFree: false,
    estimatedDays: '2–4 Business Days',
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

export interface ShippingQuoteResult {
  method: ShippingMethodId;
  available: boolean;
  fee: number;
  isFreeByThreshold: boolean;
  totalWeightGrams: number;
  matchedSlab: WeightShippingSlab | null;
  estimatedDays: string;
  reasonIfUnavailable?: string;
}

export function formatWeightLabel(grams: number): string {
  const safeGrams = Math.max(0, Math.round(Number(grams) || 0));
  if (safeGrams < 1000) {
    return `${safeGrams.toLocaleString('en-IN')} g`;
  }
  const kg = safeGrams / 1000;
  return `${Number.isInteger(kg) ? kg : kg.toFixed(2).replace(/\.?0+$/, '')} kg`;
}

export function extractWeightSlabs(rawSettings: any): WeightShippingSlab[] {
  if (rawSettings && Array.isArray(rawSettings.slabs) && rawSettings.slabs.length > 0) {
    return rawSettings.slabs;
  }
  return DEFAULT_WEIGHT_SLABS;
}

export function extractShippingPolicy(rawSettings: any): ShippingPolicyConfig {
  if (rawSettings && rawSettings.policy && typeof rawSettings.policy === 'object') {
    return {
      ...DEFAULT_SHIPPING_POLICY,
      ...rawSettings.policy,
      enableFreeSurfaceShipping: Boolean(rawSettings.policy.enableFreeSurfaceShipping),
      freeSurfaceThreshold: Math.max(0, Number(rawSettings.policy.freeSurfaceThreshold ?? 499)),
      damageClaimHours: Math.max(1, Number(rawSettings.policy.damageClaimHours ?? 48)),
    };
  }
  return DEFAULT_SHIPPING_POLICY;
}

export function extractShippingTiers(rawSettings: any): ShippingRule[] {
  if (rawSettings && Array.isArray(rawSettings.tiers)) {
    return rawSettings.tiers;
  }
  if (Array.isArray(rawSettings)) {
    return rawSettings;
  }
  return DEFAULT_SHIPPING_RULES;
}

export function deriveSummaryFromWeightConfig(
  slabs: WeightShippingSlab[],
  policy: ShippingPolicyConfig
): { freeShippingThreshold: number; standardShippingRate: number } {
  const activeSurface = slabs
    .filter((s) => s.method === 'surface' && s.isActive !== false)
    .sort((a, b) => Number(a.minWeightGrams) - Number(b.minWeightGrams));

  const standardShippingRate = activeSurface.length > 0 ? Number(activeSurface[0].rate) : 70;
  const freeShippingThreshold =
    policy.enableFreeSurfaceShipping && Number(policy.freeSurfaceThreshold) > 0
      ? Number(policy.freeSurfaceThreshold)
      : 0;

  return { freeShippingThreshold, standardShippingRate };
}

export function deriveSummaryFromTiers(
  tiers: ShippingRule[],
  fallbackStandardRate = 70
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

export function calculateWeightShippingQuote(params: {
  totalWeightGrams: number;
  subtotal: number;
  method: ShippingMethodId;
  slabs?: WeightShippingSlab[];
  policy?: ShippingPolicyConfig;
}): ShippingQuoteResult {
  const {
    totalWeightGrams,
    subtotal,
    method,
    slabs = DEFAULT_WEIGHT_SLABS,
    policy = DEFAULT_SHIPPING_POLICY,
  } = params;

  const safeWeight = Math.max(0, Math.round(Number(totalWeightGrams) || 0));
  const estimatedDays = method === 'express_air' ? policy.airEstimate : policy.surfaceEstimate;

  if (subtotal <= 0) {
    return {
      method,
      available: true,
      fee: 0,
      isFreeByThreshold: false,
      totalWeightGrams: safeWeight,
      matchedSlab: null,
      estimatedDays,
    };
  }

  const activeSlabs = slabs
    .filter((s) => s.method === method && s.isActive !== false)
    .sort((a, b) => Number(a.minWeightGrams) - Number(b.minWeightGrams));

  if (activeSlabs.length === 0) {
    return {
      method,
      available: false,
      fee: 0,
      isFreeByThreshold: false,
      totalWeightGrams: safeWeight,
      matchedSlab: null,
      estimatedDays,
      reasonIfUnavailable:
        method === 'express_air'
          ? 'Fast Air Delivery is currently paused.'
          : 'Surface Shipping is currently paused.',
    };
  }

  // Optional Free Surface Shipping threshold override (disabled by default)
  if (
    method === 'surface' &&
    policy.enableFreeSurfaceShipping &&
    Number(policy.freeSurfaceThreshold) > 0 &&
    subtotal >= Number(policy.freeSurfaceThreshold)
  ) {
    return {
      method,
      available: true,
      fee: 0,
      isFreeByThreshold: true,
      totalWeightGrams: safeWeight,
      matchedSlab: null,
      estimatedDays,
    };
  }

  // Find matching slab by weight
  const matched =
    activeSlabs.find(
      (s) => safeWeight >= Number(s.minWeightGrams) && safeWeight <= Number(s.maxWeightGrams)
    ) ||
    activeSlabs.find((s) => safeWeight <= Number(s.maxWeightGrams)) ||
    null;

  if (matched) {
    return {
      method,
      available: true,
      fee: Math.max(0, Number(matched.rate) || 0),
      isFreeByThreshold: false,
      totalWeightGrams: safeWeight,
      matchedSlab: matched,
      estimatedDays,
    };
  }

  // Parcel exceeds the highest configured slab for this method
  const highestSlab = activeSlabs[activeSlabs.length - 1];
  const maxAllowedLabel = formatWeightLabel(highestSlab.maxWeightGrams);

  if (method === 'express_air') {
    return {
      method,
      available: false,
      fee: 0,
      isFreeByThreshold: false,
      totalWeightGrams: safeWeight,
      matchedSlab: null,
      estimatedDays,
      reasonIfUnavailable: `Fast Air Delivery is available up to ${maxAllowedLabel}. Select Surface Shipping for heavier parcels.`,
    };
  }

  // For Surface Shipping above the max slab (e.g., > 20 kg bulk order), extrapolate proportionally per kg from the highest slab
  const maxKg = Math.max(1, highestSlab.maxWeightGrams / 1000);
  const perKgRate = Number(highestSlab.rate) / maxKg;
  const billableKg = Math.ceil(safeWeight / 1000);
  const extrapolatedFee = Math.max(Number(highestSlab.rate), Math.round(billableKg * perKgRate));

  return {
    method,
    available: true,
    fee: extrapolatedFee,
    isFreeByThreshold: false,
    totalWeightGrams: safeWeight,
    matchedSlab: {
      ...highestSlab,
      label: `Above ${maxAllowedLabel} (${billableKg} kg)`,
      rate: extrapolatedFee,
    },
    estimatedDays,
  };
}

export function computeCheckoutShippingFee(
  subtotal: number,
  rawShippingSettings: any,
  globalSettings: any,
  totalWeightGrams = 250,
  method: ShippingMethodId = 'surface'
): number {
  const slabs = extractWeightSlabs(rawShippingSettings);
  const policy = extractShippingPolicy(rawShippingSettings);
  const quote = calculateWeightShippingQuote({
    totalWeightGrams,
    subtotal,
    method,
    slabs,
    policy,
  });

  if (quote.available) {
    return quote.fee;
  }

  // Fallback to surface if requested method unavailable
  const fallbackQuote = calculateWeightShippingQuote({
    totalWeightGrams,
    subtotal,
    method: 'surface',
    slabs,
    policy,
  });
  return fallbackQuote.fee;
}
