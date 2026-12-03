'use client';

import React from 'react';
import { cn } from '@/lib/utils';

interface PriceFormatSaleProps {
  originalPrice?: number;
  salePrice: number;
  currencySymbol?: string;
  showSaveBadge?: boolean;
  className?: string;
  salePriceClassName?: string;
  originalPriceClassName?: string;
}

export function PriceFormatSale({
  originalPrice,
  salePrice,
  currencySymbol = '₹',
  showSaveBadge = true,
  className,
  salePriceClassName,
  originalPriceClassName,
}: PriceFormatSaleProps) {
  const hasDiscount = typeof originalPrice === 'number' && originalPrice > salePrice;
  const savePercent = hasDiscount
    ? Math.round(((originalPrice! - salePrice) / originalPrice!) * 100)
    : 0;
  const saveAmount = hasDiscount ? originalPrice! - salePrice : 0;

  return (
    <div className={cn('inline-flex flex-wrap items-baseline gap-2.5 tabular-nums', className)}>
      <span className={cn('text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground', salePriceClassName)}>
        {currencySymbol}{salePrice.toLocaleString('en-IN')}
      </span>
      {hasDiscount && (
        <>
          <span className={cn('text-base font-medium text-muted-foreground line-through', originalPriceClassName)}>
            {currencySymbol}{originalPrice!.toLocaleString('en-IN')}
          </span>
          {showSaveBadge && savePercent > 0 && (
            <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 border border-emerald-200">
              Save {savePercent}% ({currencySymbol}{saveAmount.toLocaleString('en-IN')})
            </span>
          )}
        </>
      )}
    </div>
  );
}
