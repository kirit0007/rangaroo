'use client';

import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { X, Sparkles } from 'lucide-react';
import RangooRive, { type RangooTriggerEvent } from '@/components/mascot/RangooRive';
import { useCartStore } from '@/store/cartStore';
import { useAdminStore } from '@/store/adminStore';

const DISMISS_STORAGE_KEY = 'rangaroo-mascot-helper-dismissed';
const HIDDEN_PREFIXES = ['/admin', '/checkout', '/order-confirmation'];

const emptySubscribe = () => () => {};
function useIsClient() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

function subscribeSessionDismiss(callback: () => void) {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('rangaroo-mascot-dismiss-change', callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener('rangaroo-mascot-dismiss-change', callback);
    window.removeEventListener('storage', callback);
  };
}

function getSessionDismissSnapshot() {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(DISMISS_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export default function RangooFloatingHelper() {
  const isClient = useIsClient();
  const pathname = usePathname() || '';
  const isDismissed = useSyncExternalStore(
    subscribeSessionDismiss,
    getSessionDismissSnapshot,
    () => true
  );

  const items = useCartStore((state) => state.items) || [];
  const isCartOpen = useCartStore((state: any) => state.isOpen ?? state.isCartOpen ?? false);
  const coupons = useAdminStore((state) => state.coupons) || [];
  const rawFreeShippingThreshold = useAdminStore(
    (state) => state.siteSettings?.freeShippingThreshold
  );
  const freeShippingThreshold =
    rawFreeShippingThreshold !== undefined && rawFreeShippingThreshold !== null
      ? Number(rawFreeShippingThreshold)
      : 0;
  const isFreeShippingEnabled = freeShippingThreshold > 0;

  const cartSubtotal = items.reduce(
    (sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 1),
    0
  );
  const isCartEmpty = items.length === 0;
  const hasFreeShipping =
    isFreeShippingEnabled && !isCartEmpty && cartSubtotal >= freeShippingThreshold;
  const remainingForFreeShipping = isFreeShippingEnabled
    ? Math.max(0, freeShippingThreshold - cartSubtotal)
    : 0;

  const [tipIndex, setTipIndex] = useState(0);
  const [triggerEvent, setTriggerEvent] = useState<RangooTriggerEvent>(null);
  const [triggerKey, setTriggerKey] = useState(0);

  useEffect(() => {
    const unsubscribe = useCartStore.subscribe((state, prevState) => {
      const nextItems = state.items || [];
      const prevItems = prevState.items || [];

      const nextCount = nextItems.reduce((sum, it) => sum + (Number(it.quantity) || 1), 0);
      const prevCount = prevItems.reduce((sum, it) => sum + (Number(it.quantity) || 1), 0);

      const nextSubtotal = nextItems.reduce(
        (sum, it) => sum + (Number(it.price) || 0) * (Number(it.quantity) || 1),
        0
      );
      const prevSubtotal = prevItems.reduce(
        (sum, it) => sum + (Number(it.price) || 0) * (Number(it.quantity) || 1),
        0
      );

      if (
        isFreeShippingEnabled &&
        prevSubtotal < freeShippingThreshold &&
        nextSubtotal >= freeShippingThreshold
      ) {
        setTriggerEvent('celebrate');
        setTriggerKey((k) => k + 1);
      } else if (nextCount > prevCount) {
        setTriggerEvent('add');
        setTriggerKey((k) => k + 1);
      }
    });

    return unsubscribe;
  }, [isFreeShippingEnabled, freeShippingThreshold]);

  const tips = useMemo(() => {
    const couponTip =
      coupons.length > 0
        ? `Use code ${coupons[0].code} for ${
            coupons[0].discountType === 'fixed'
              ? `₹${coupons[0].discountValue} off`
              : `${coupons[0].discountValue}% off`
          }! 🎁`
        : null;

    if (isCartEmpty) {
      return [
        'Hi! Tap me for craft tips! 🎨',
        ...(couponTip ? [couponTip] : []),
        ...(isFreeShippingEnabled
          ? [`Free shipping on orders ₹${freeShippingThreshold.toLocaleString('en-IN')}+ 🚚`]
          : ['Surface & Fast Air delivery across India! 🚚']),
        '100% non-toxic, washable colors ✨',
      ];
    }
    if (hasFreeShipping) {
      return [
        'Woohoo! Free Express Shipping unlocked! 🎉',
        'Tap me! Your kits are ready for checkout 🦘',
        ...(couponTip ? [couponTip] : []),
      ];
    }
    return [
      ...(isFreeShippingEnabled
        ? [`Add ₹${remainingForFreeShipping.toLocaleString('en-IN')} more for FREE shipping! 🚚`]
        : []),
      'Add gift wrap + card in your Craft Box 🎁',
      ...(couponTip ? [couponTip] : []),
      'Tap me for another tip! 🎨',
    ];
  }, [
    coupons,
    isCartEmpty,
    isFreeShippingEnabled,
    hasFreeShipping,
    freeShippingThreshold,
    remainingForFreeShipping,
  ]);

  const activeTip = tips[tipIndex % tips.length];

  const isHiddenRoute = HIDDEN_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  if (!isClient || isDismissed || isHiddenRoute || isCartOpen) {
    return null;
  }

  const handleDismiss = () => {
    try {
      window.sessionStorage.setItem(DISMISS_STORAGE_KEY, '1');
      window.dispatchEvent(new Event('rangaroo-mascot-dismiss-change'));
    } catch {
      // Ignore sessionStorage errors in restricted environments
    }
  };

  const handleCycleTip = () => {
    setTipIndex((idx) => (idx + 1) % tips.length);
  };

  return (
    <aside
      aria-label="Rangoo Shopping Helper"
      className="fixed bottom-5 left-4 sm:bottom-6 sm:left-6 z-40 flex items-end gap-2 max-w-[calc(100vw-6rem)]"
    >
      <div className="relative flex items-center bg-white/95 backdrop-blur-md border-2 border-[#EFE8DE] rounded-3xl shadow-lg px-2.5 py-2 pr-3 gap-2">
        <RangooRive
          size="xs"
          isCartEmpty={isCartEmpty}
          hasFreeShipping={hasFreeShipping}
          triggerEvent={triggerEvent}
          triggerKey={triggerKey}
          interactive
          onTap={handleCycleTip}
          ariaLabel="Rangoo Corner Buddy — tap to cycle craft tips"
        />

        <button
          type="button"
          onClick={handleCycleTip}
          className="text-left max-w-[175px] sm:max-w-[205px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5722] rounded-xl px-1 py-0.5 cursor-pointer"
          aria-label="Cycle Rangoo helper tip"
        >
          <span className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[#FF5722]">
            <Sparkles className="w-3 h-3 text-[#FFA000]" /> Rangoo Tip
          </span>
          <p className="text-xs font-semibold text-gray-800 leading-snug mb-0 line-clamp-2">
            {activeTip}
          </p>
        </button>

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss Rangoo helper for this session"
          title="Hide for this session"
          className="min-w-[32px] min-h-[32px] w-8 h-8 -mr-1 -mt-5 rounded-full bg-[#FFFDF9] border border-[#EFE8DE] text-gray-500 hover:text-gray-900 hover:bg-gray-100 flex items-center justify-center transition-colors shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </aside>
  );
}
