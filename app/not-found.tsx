'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Home } from 'lucide-react';
import RangooRive from '@/components/mascot/RangooRive';

const LOST_TIPS = [
  'Oops! I wandered off the canvas! 🎨',
  'Let’s hop back to the paint kits!',
  'Tap me or pick a button below!',
];

export default function NotFound() {
  const [tipIdx, setTipIdx] = useState(0);

  return (
    <div className="min-h-[80vh] bg-[#FFFDF9] pt-28 pb-20 px-4 flex items-center justify-center">
      <div className="max-w-lg w-full bg-white rounded-3xl p-8 sm:p-10 border border-[#EFE8DE] shadow-xs text-center flex flex-col items-center">
        <div className="pt-8 mb-2">
          <RangooRive
            size="lg"
            trackCursor
            isCartEmpty
            message={LOST_TIPS[tipIdx]}
            onTap={() => setTipIdx((prev) => (prev + 1) % LOST_TIPS.length)}
            ariaLabel="Rangoo looking curious on the 404 page"
          />
        </div>

        <span className="text-xs font-extrabold uppercase tracking-wider text-[#FF5722] bg-[#FF5722]/10 px-3.5 py-1 rounded-full mb-3">
          Error 404
        </span>
        <h1 className="text-3xl sm:text-4xl font-heading font-extrabold text-gray-900 mb-3">
          Page Not Found
        </h1>
        <p className="text-sm sm:text-base text-gray-600 mb-8 max-w-sm">
          We couldn&apos;t find the page you&apos;re looking for, but Rangoo has plenty of non-toxic DIY craft kits waiting for you.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 w-full">
          <Link
            href="/shop"
            className="min-h-[44px] px-6 py-3 bg-[#FF5722] hover:bg-[#E64A19] text-white rounded-full font-heading font-bold text-sm shadow-sm transition-all inline-flex items-center gap-2"
          >
            Shop All Kits <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/"
            className="min-h-[44px] px-6 py-3 bg-white hover:bg-[#FFFDF9] text-gray-900 border-2 border-[#EFE8DE] rounded-full font-heading font-bold text-sm transition-all inline-flex items-center gap-2"
          >
            <Home className="w-4 h-4" /> Back Home
          </Link>
        </div>
      </div>
    </div>
  );
}
