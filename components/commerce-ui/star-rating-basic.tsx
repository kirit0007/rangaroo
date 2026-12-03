'use client';

import React, { useState } from 'react';
import { Star } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StarRatingBasicProps {
  value: number;
  maxStars?: number;
  readOnly?: boolean;
  size?: 'sm' | 'md' | 'lg';
  onChange?: (value: number) => void;
  className?: string;
}

const SIZE_MAP = {
  sm: 'w-3.5 h-3.5',
  md: 'w-4 h-4',
  lg: 'w-5 h-5',
};

export function StarRatingBasic({
  value,
  maxStars = 5,
  readOnly = true,
  size = 'md',
  onChange,
  className,
}: StarRatingBasicProps) {
  const [hoverValue, setHoverValue] = useState<number | null>(null);
  const displayValue = hoverValue ?? value;

  return (
    <div
      className={cn('inline-flex items-center gap-0.5', className)}
      role={readOnly ? 'img' : 'radiogroup'}
      aria-label={`Rating: ${value.toFixed(1)} out of ${maxStars} stars`}
    >
      {Array.from({ length: maxStars }, (_, i) => {
        const starNum = i + 1;
        const filled = starNum <= Math.round(displayValue);
        if (readOnly) {
          return (
            <Star
              key={starNum}
              className={cn(
                SIZE_MAP[size],
                filled ? 'fill-amber-400 text-amber-400' : 'fill-muted text-muted-foreground/30'
              )}
              aria-hidden="true"
            />
          );
        }
        return (
          <button
            key={starNum}
            type="button"
            role="radio"
            aria-checked={starNum === value}
            aria-label={`Rate ${starNum} out of ${maxStars} stars`}
            onMouseEnter={() => setHoverValue(starNum)}
            onMouseLeave={() => setHoverValue(null)}
            onClick={() => onChange?.(starNum)}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-md hover:scale-110 transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Star
              className={cn(
                SIZE_MAP[size],
                filled ? 'fill-amber-400 text-amber-400' : 'fill-transparent text-muted-foreground/40'
              )}
            />
          </button>
        );
      })}
    </div>
  );
}
