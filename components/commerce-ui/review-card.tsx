'use client';

import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { StarRatingBasic } from './star-rating-basic';

export interface CommerceReviewItem {
  id: string;
  customerName: string;
  rating: number;
  comment: string;
  createdAt?: string;
  isVerified?: boolean;
  productName?: string;
}

export function ReviewCard({ review }: { review: CommerceReviewItem }) {
  const initials = (review.customerName || 'R')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase())
    .join('');

  return (
    <article className="rounded-2xl border border-border bg-card p-5 shadow-2xs flex flex-col justify-between gap-3">
      <div>
        <div className="flex items-start justify-between gap-3 mb-2.5">
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-full bg-primary/10 text-primary font-bold text-xs flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              {initials}
            </div>
            <div>
              <p className="text-sm font-bold text-foreground leading-tight">{review.customerName}</p>
              {review.createdAt && (
                <p className="text-xs text-muted-foreground mt-0.5">
                  {new Date(review.createdAt).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </p>
              )}
            </div>
          </div>
          {review.isVerified && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 shrink-0">
              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
              Verified Buyer
            </span>
          )}
        </div>
        <StarRatingBasic value={review.rating} size="sm" className="mb-2" />
        <p className="text-sm text-foreground/85 leading-relaxed">{review.comment}</p>
      </div>
      {review.productName && (
        <p className="text-xs font-medium text-muted-foreground pt-2 border-t border-border/60">
          Kit: {review.productName}
        </p>
      )}
    </article>
  );
}
