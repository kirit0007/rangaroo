'use client';

import React, { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Sparkles, Truck } from 'lucide-react';

interface FreeShippingBarProps {
  currentSubtotal: number;
  threshold?: number;
  className?: string;
}

export default function FreeShippingBar({
  currentSubtotal,
  threshold = 499,
  className = '',
}: FreeShippingBarProps) {
  const isDisabled = !threshold || threshold <= 0;
  const isUnlocked = !isDisabled && currentSubtotal >= threshold;
  const remaining = isDisabled ? 0 : Math.max(0, threshold - currentSubtotal);
  const progressPercent = isDisabled ? 0 : Math.min(100, Math.round((currentSubtotal / threshold) * 100));
  const prevUnlockedRef = useRef<boolean>(isUnlocked);

  useEffect(() => {
    const wasUnlocked = prevUnlockedRef.current;
    prevUnlockedRef.current = isUnlocked;

    if (!isDisabled && !wasUnlocked && isUnlocked) {
      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!prefersReducedMotion) {
        confetti({
          particleCount: 38,
          spread: 58,
          startVelocity: 28,
          scalar: 0.85,
          origin: { y: 0.65 },
          colors: ['#FF5722', '#FFA000', '#10B981', '#FDE68A'],
        });
      }
    }
  }, [isUnlocked, isDisabled]);

  if (isDisabled) return null;

  return (
    <div
      className={`rounded-2xl p-4 bg-card border border-border shadow-2xs ${className}`}
      role="region"
      aria-label="Free shipping status"
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0">
            {isUnlocked ? <Sparkles className="w-4 h-4 text-amber-500" /> : <Truck className="w-4 h-4" />}
          </span>
          <span className="text-xs sm:text-sm font-bold text-foreground">
            {isUnlocked ? (
              <span className="text-emerald-700">
                Congratulations! You unlocked <strong>FREE Express Shipping</strong>!
              </span>
            ) : (
              <span>
                Add <strong className="text-primary">₹{remaining.toLocaleString('en-IN')}</strong> more for <strong>FREE Delivery</strong>
              </span>
            )}
          </span>
        </div>
        <span className="text-xs font-semibold text-muted-foreground shrink-0 font-mono tabular-nums">
          {progressPercent}%
        </span>
      </div>

      <div
        className="w-full bg-muted rounded-full h-2.5 overflow-hidden shadow-inner"
        role="progressbar"
        aria-valuenow={progressPercent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Free shipping progress"
      >
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${progressPercent}%` }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
          className={`h-full rounded-full transition-colors duration-300 ${
            isUnlocked
              ? 'bg-gradient-to-r from-emerald-500 to-teal-500'
              : 'bg-gradient-to-r from-primary to-amber-500'
          }`}
        />
      </div>

      <div className="flex justify-between items-center mt-1.5 text-[11px] text-muted-foreground tabular-nums">
        <span>₹0</span>
        <span className="font-semibold text-foreground/80">₹{threshold.toLocaleString('en-IN')} Free Shipping Goal</span>
      </div>
    </div>
  );
}
