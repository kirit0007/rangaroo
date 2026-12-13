'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Image from 'next/image';
import useEmblaCarousel from 'embla-carousel-react';
import { ZoomIn, ChevronLeft, ChevronRight, X } from 'lucide-react';

interface ImageGalleryProps {
  images: string[];
  productName: string;
  discountPercent?: number;
  className?: string;
}

export default function ImageGallery({
  images = [],
  productName,
  discountPercent = 0,
  className = '',
}: ImageGalleryProps) {
  const displayImages = images.length > 0 ? images : ['/logo.png'];
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [failedSrcs, setFailedSrcs] = useState<Record<string, boolean>>({});
  const [isZoomOpen, setIsZoomOpen] = useState(false);

  const [emblaMainRef, emblaMainApi] = useEmblaCarousel({
    loop: displayImages.length > 1,
    align: 'start',
    dragFree: false,
  });

  const [emblaThumbsRef, emblaThumbsApi] = useEmblaCarousel({
    containScroll: 'keepSnaps',
    dragFree: true,
  });

  const onThumbClick = useCallback(
    (index: number) => {
      if (!emblaMainApi) return;
      emblaMainApi.scrollTo(index);
    },
    [emblaMainApi]
  );

  const onSelect = useCallback(() => {
    if (!emblaMainApi) return;
    const idx = emblaMainApi.selectedScrollSnap();
    setSelectedIndex(idx);
    emblaThumbsApi?.scrollTo(idx);
  }, [emblaMainApi, emblaThumbsApi]);

  useEffect(() => {
    if (!emblaMainApi) return;
    onSelect();
    emblaMainApi.on('select', onSelect).on('reInit', onSelect);
    return () => {
      emblaMainApi.off('select', onSelect).off('reInit', onSelect);
    };
  }, [emblaMainApi, onSelect]);

  useEffect(() => {
    if (!isZoomOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsZoomOpen(false);
      if (e.key === 'ArrowLeft') emblaMainApi?.scrollPrev();
      if (e.key === 'ArrowRight') emblaMainApi?.scrollNext();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isZoomOpen, emblaMainApi]);

  const getSrc = (idx: number) => {
    const raw = displayImages[idx];
    return raw && !failedSrcs[raw] ? raw : '/logo.png';
  };
  const markFailed = (idx: number) => {
    const raw = displayImages[idx];
    if (raw) setFailedSrcs((prev) => ({ ...prev, [raw]: true }));
  };

  return (
    <div className={`space-y-3.5 ${className}`} aria-label="Product Image Gallery">
      {/* Main Swipeable Embla Viewport */}
      <div className="relative rounded-3xl overflow-hidden border border-border bg-card shadow-xs group">
        <div className="overflow-hidden touch-pan-y" ref={emblaMainRef}>
          <div className="flex">
            {displayImages.map((_, idx) => (
              <div
                key={idx}
                className="relative flex-[0_0_100%] min-w-0 aspect-square cursor-zoom-in"
                onClick={() => setIsZoomOpen(true)}
              >
                <Image
                  src={getSrc(idx)}
                  alt={`${productName} - View ${idx + 1}`}
                  fill
                  priority={idx === 0}
                  sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 45vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  onError={() => markFailed(idx)}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Discount Badge */}
        {discountPercent > 0 && (
          <div className="absolute top-4 right-4 z-10 pointer-events-none">
            <span className="px-3.5 py-1.5 text-xs sm:text-sm font-extrabold bg-primary text-primary-foreground rounded-full shadow-md tracking-wide">
              Save {discountPercent}%
            </span>
          </div>
        )}

        {/* Zoom Button */}
        <button
          type="button"
          onClick={() => setIsZoomOpen(true)}
          aria-label="Zoom product image"
          className="absolute bottom-4 right-4 z-10 min-w-[44px] min-h-[44px] bg-white/90 backdrop-blur-md text-foreground px-3 py-2 rounded-full shadow-sm flex items-center gap-1.5 text-xs font-semibold hover:bg-white transition-colors cursor-pointer"
        >
          <ZoomIn className="w-4 h-4 text-primary" />
          <span className="hidden sm:inline">Zoom</span>
        </button>

        {/* Prev / Next Controls */}
        {displayImages.length > 1 && (
          <>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); emblaMainApi?.scrollPrev(); }}
              aria-label="Previous product image"
              className="absolute left-3 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] rounded-full bg-white/90 text-foreground shadow-md flex items-center justify-center hover:bg-white active:scale-95 transition-all z-20 cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); emblaMainApi?.scrollNext(); }}
              aria-label="Next product image"
              className="absolute right-3 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] rounded-full bg-white/90 text-foreground shadow-md flex items-center justify-center hover:bg-white active:scale-95 transition-all z-20 cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            {/* Mobile Swipe Dot Indicators */}
            <div className="absolute bottom-4 left-4 z-10 flex items-center gap-1.5 bg-white/85 backdrop-blur-sm px-2.5 py-1.5 rounded-full sm:hidden">
              {displayImages.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onThumbClick(idx)}
                  aria-label={`View image ${idx + 1}`}
                  className={`h-2 rounded-full transition-all ${
                    idx === selectedIndex ? 'w-5 bg-primary' : 'w-2 bg-foreground/25'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* Synchronized Embla Thumbnail Strip */}
      {displayImages.length > 1 && (
        <div className="overflow-hidden" ref={emblaThumbsRef}>
          <div className="flex gap-2.5">
            {displayImages.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onThumbClick(idx)}
                aria-label={`Select thumbnail ${idx + 1}`}
                aria-current={idx === selectedIndex ? 'true' : undefined}
                className={`relative flex-[0_0_72px] h-[72px] rounded-2xl overflow-hidden border-2 transition-all cursor-pointer ${
                  idx === selectedIndex
                    ? 'border-primary ring-2 ring-primary/20 scale-[1.02]'
                    : 'border-border opacity-75 hover:opacity-100'
                }`}
              >
                <Image
                  src={getSrc(idx)}
                  alt={`${productName} thumbnail ${idx + 1}`}
                  fill
                  sizes="72px"
                  className="object-cover"
                  onError={() => markFailed(idx)}
                />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Accessible Lightbox Modal */}
      {isZoomOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${productName} enlarged image`}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setIsZoomOpen(false)}
        >
          <button
            type="button"
            onClick={() => setIsZoomOpen(false)}
            aria-label="Close zoom view"
            className="absolute top-5 right-5 min-w-[44px] min-h-[44px] rounded-full bg-white/15 text-white hover:bg-white/25 flex items-center justify-center cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
          <div
            className="relative w-full max-w-2xl aspect-square rounded-2xl overflow-hidden bg-white"
            onClick={(e) => e.stopPropagation()}
          >
            <Image
              src={getSrc(selectedIndex)}
              alt={`${productName} zoomed view`}
              fill
              sizes="(max-width: 768px) 100vw, 672px"
              className="object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
