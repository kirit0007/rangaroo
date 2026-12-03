'use client';

import React from 'react';
import { ShieldCheck, Palette, Hand, Truck } from 'lucide-react';

interface TrustPillarsProps {
  variant?: 'compact' | 'full' | 'banner';
  className?: string;
}

export default function TrustPillars({ variant = 'full', className = '' }: TrustPillarsProps) {
  const pillars = [
    {
      icon: ShieldCheck,
      title: 'Non-toxic washable paints',
      description: 'Water-based tempera and acrylic paints that wash off skin and clothes with mild soap.',
    },
    {
      icon: Hand,
      title: 'Hand-poured plaster',
      description: 'Smooth matte plaster figurines cast and cured in small studio batches in India.',
    },
    {
      icon: Palette,
      title: 'Complete table-ready box',
      description: 'Every kit includes figurines, sealed paint pots, fine brushes, and a mixing guide.',
    },
    {
      icon: Truck,
      title: 'Free shipping above ₹499',
      description: 'Cushioned gift-ready packaging dispatched across India via tracked courier.',
    },
  ];

  if (variant === 'compact') {
    return (
      <div className={`grid grid-cols-2 gap-3 ${className}`}>
        {pillars.map((p, idx) => {
          const Icon = p.icon;
          return (
            <div
              key={idx}
              className="flex items-center gap-2.5 p-3 rounded-xl bg-[#FDFBF7] border border-[#1F1B16]/8"
            >
              <Icon className="w-4 h-4 text-[#7B7266] shrink-0" strokeWidth={1.5} />
              <span className="text-xs font-medium text-[#1F1B16] leading-tight">{p.title}</span>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <section className={`py-16 sm:py-20 ${className}`} aria-label="Why Choose Rangaroo">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-xl mb-10">
          <p className="text-xs font-mono text-[#7B7266] mb-2">Inside every studio box</p>
          <h2 className="text-2xl sm:text-3xl font-heading font-medium text-[#1F1B16] tracking-[-0.02em]">
            Safe materials, ready to paint
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {pillars.map((pillar, idx) => {
            const Icon = pillar.icon;
            return (
              <div
                key={idx}
                className="bg-[#FDFBF7] border border-[#1F1B16]/8 rounded-2xl p-6 flex flex-col gap-3"
              >
                <div className="w-9 h-9 rounded-lg bg-[#EFE9DF] flex items-center justify-center text-[#5E554A]">
                  <Icon className="w-[18px] h-[18px]" strokeWidth={1.5} />
                </div>
                <h3 className="font-heading font-medium text-base text-[#1F1B16]">
                  {pillar.title}
                </h3>
                <p className="text-sm text-[#5E554A] leading-relaxed">
                  {pillar.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
