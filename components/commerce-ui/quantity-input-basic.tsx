'use client';

import React from 'react';
import { Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

interface QuantityInputBasicProps {
  quantity: number;
  min?: number;
  max?: number;
  disabled?: boolean;
  onChange: (value: number) => void;
  className?: string;
}

export function QuantityInputBasic({
  quantity,
  min = 1,
  max = 99,
  disabled = false,
  onChange,
  className,
}: QuantityInputBasicProps) {
  const safeMax = Math.max(min, max);
  const clamp = (val: number) => Math.min(safeMax, Math.max(min, Math.floor(val)));

  const handleDecrement = () => {
    if (disabled || quantity <= min) return;
    onChange(clamp(quantity - 1));
  };

  const handleIncrement = () => {
    if (disabled || quantity >= safeMax) return;
    onChange(clamp(quantity + 1));
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const parsed = parseInt(e.target.value, 10);
    if (Number.isNaN(parsed)) return;
    onChange(clamp(parsed));
  };

  return (
    <div
      className={cn(
        'inline-flex items-center rounded-xl border border-border bg-card shadow-2xs overflow-hidden',
        disabled && 'opacity-50 pointer-events-none',
        className
      )}
      role="group"
      aria-label="Quantity selector"
    >
      <button
        type="button"
        onClick={handleDecrement}
        disabled={disabled || quantity <= min}
        aria-label="Decrease quantity"
        className="min-w-[44px] min-h-[44px] flex items-center justify-center text-foreground hover:bg-muted disabled:opacity-40 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <Minus className="w-4 h-4" />
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={safeMax}
        value={quantity}
        disabled={disabled}
        onChange={handleInputChange}
        aria-label="Item quantity"
        className="w-12 text-center font-bold text-sm text-foreground bg-transparent tabular-nums focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
      />
      <button
        type="button"
        onClick={handleIncrement}
        disabled={disabled || quantity >= safeMax}
        aria-label="Increase quantity"
        className="min-w-[44px] min-h-[44px] flex items-center justify-center text-foreground hover:bg-muted disabled:opacity-40 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <Plus className="w-4 h-4" />
      </button>
    </div>
  );
}
