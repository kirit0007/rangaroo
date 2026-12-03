'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { Star, ArrowRight, Check, Palette } from 'lucide-react';
import { getFeaturedProducts } from '@/data/products';
import ProductCard from '@/components/product/ProductCard';
import ReviewSkeleton from '@/components/reviews/ReviewSkeleton';
import TrustPillars from '@/components/storefront/TrustPillars';

export default function HomePage() {
  const featuredProducts = getFeaturedProducts().slice(0, 4);

  const kitTiers = [
    {
      name: 'Mini kit',
      price: 149,
      slug: 'mini-paint-kit',
      desc: 'Quick afternoon painting for younger beginners ages 3 to 5',
      figures: '2 figurines',
    },
    {
      name: 'Fun kit',
      price: 199,
      slug: 'fun-paint-kit',
      desc: 'Our most ordered size for birthdays and return gifts',
      figures: '3–4 figurines',
    },
    {
      name: 'Creative kit',
      price: 299,
      slug: 'creative-paint-kit',
      desc: 'Weekend studio sessions with acrylic colors and extra brushes',
      figures: '4–6 figurines',
    },
    {
      name: 'Signature box',
      price: 499,
      slug: 'signature-collection',
      desc: 'Full celebration box with keepsake packaging and color guide',
      figures: 'Complete set',
    },
  ];

  return (
    <div className="min-h-screen bg-[#F7F4EE]">
      {/* Scene Hero — Full-bleed Studio Photography on Warm Paper */}
      <section className="relative overflow-hidden border-b border-[#1F1B16]/8 bg-[#F7F4EE]">
        {/* Full-bleed Studio Scene Background */}
        <div className="absolute inset-0 pointer-events-none select-none">
          <Image
            src="/images/hero-studio-craft.jpg"
            alt="Hand-poured matte white plaster dinosaur figurines, open terracotta, ochre, and sage tempera paint pots, and natural wooden brushes on a sunlit linen table"
            fill
            priority
            sizes="100vw"
            className="object-cover object-[72%_58%] sm:object-[68%_55%]"
          />
          {/* Soft edge blend into #F7F4EE on left and bottom so text sits on calm space */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#F7F4EE] via-[#F7F4EE]/90 md:via-[#F7F4EE]/75 to-transparent"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#F7F4EE] to-transparent"
          />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-20 sm:pt-24 sm:pb-28 lg:pt-28 lg:pb-32 min-h-[540px] lg:min-h-[620px] flex items-center">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-xl space-y-6 text-left"
          >
            <h1 className="text-4xl sm:text-5xl lg:text-[60px] font-heading font-medium text-[#1F1B16] leading-[1.06] tracking-[-0.03em]">
              Hand-poured plaster paint kits for kids
            </h1>

            <p className="text-base sm:text-[18px] text-[#5E554A] max-w-[34rem] leading-[1.55] font-normal">
              Matte plaster figurines, washable non-toxic colors, and fine brushes packed in gift-ready boxes across India.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/shop"
                className="h-12 px-6 bg-[#C2410C] hover:bg-[#9A3412] text-[#FDFBF7] rounded-lg font-medium text-[15px] inline-flex items-center gap-2 transition-colors duration-150 active:scale-[0.98]"
              >
                <span>Shop kits</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
              </Link>
              <Link
                href="/collections"
                className="h-12 px-6 bg-[#FDFBF7]/95 hover:bg-[#EFE9DF] text-[#1F1B16] border border-[#1F1B16]/14 rounded-lg font-medium text-[15px] inline-flex items-center transition-colors duration-150 active:scale-[0.98]"
              >
                Explore collections
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Kit Tiers Showcase */}
      <section className="py-16 sm:py-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-xl mb-10">
          <p className="text-xs font-mono text-[#7B7266] mb-2">Kit sizes</p>
          <h2 className="text-2xl sm:text-4xl font-heading font-medium text-[#1F1B16] tracking-[-0.02em]">
            Choose a studio box
          </h2>
          <p className="text-sm sm:text-base text-[#5E554A] mt-2 leading-relaxed">
            Every tier comes with cured plaster figurines, sealed paint pots, brushes, and step-by-step guides.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {kitTiers.map((tier) => (
            <div
              key={tier.slug}
              className="bg-[#FDFBF7] rounded-2xl p-6 border border-[#1F1B16]/8 hover:border-[#1F1B16]/18 transition-colors duration-150 flex flex-col justify-between gap-6"
            >
              <div>
                {/* Signature Ruled Spec Header */}
                <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#C2410C]/25 text-xs font-mono tabular-nums">
                  <span className="font-medium text-[#1F1B16]">{tier.name}</span>
                  <span className="text-[#7B7266]">{tier.figures}</span>
                </div>

                <div className="flex items-baseline gap-1.5 font-mono tabular-nums mb-2">
                  <span className="text-xs text-[#7B7266]">From</span>
                  <span className="text-[28px] leading-none font-medium text-[#1F1B16]">
                    ₹{tier.price}
                  </span>
                </div>

                <p className="text-sm text-[#5E554A] leading-relaxed mt-3">
                  {tier.desc}
                </p>
              </div>

              <Link
                href={`/shop?category=${tier.slug}`}
                className="w-full h-10 flex items-center justify-center rounded-lg bg-[#EFE9DF] hover:bg-[#1F1B16] text-[#1F1B16] hover:text-[#FDFBF7] font-medium text-sm transition-colors duration-150"
              >
                View kits
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Bestseller Kits Grid */}
      <section className="py-16 sm:py-24 bg-[#FDFBF7] border-y border-[#1F1B16]/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-10 gap-4">
            <div>
              <p className="text-xs font-mono text-[#7B7266] mb-2">Most ordered</p>
              <h2 className="text-2xl sm:text-4xl font-heading font-medium text-[#1F1B16] tracking-[-0.02em]">
                Bestseller paint kits
              </h2>
            </div>
            <Link
              href="/shop"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#C2410C] hover:text-[#9A3412] transition-colors duration-150"
            >
              <span>View full catalog</span>
              <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {featuredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </section>

      {/* Studio Craft Materials */}
      <TrustPillars />

      {/* Customer Reviews Section */}
      <HomepageReviewsSection />

      {/* Closing Storefront CTA */}
      <section className="py-16 sm:py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="bg-[#FDFBF7] border border-[#1F1B16]/10 rounded-2xl p-8 sm:p-12 flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="max-w-xl space-y-2">
            <p className="text-xs font-mono text-[#7B7266]">Free delivery on orders above ₹499</p>
            <h2 className="text-2xl sm:text-4xl font-heading font-medium text-[#1F1B16] tracking-[-0.02em]">
              Ready for a screen-free afternoon
            </h2>
            <p className="text-sm sm:text-base text-[#5E554A] leading-relaxed">
              Order single kits for home play or gift-wrapped sets for birthday return favors.
            </p>
          </div>
          <div className="shrink-0">
            <Link
              href="/shop"
              className="h-12 px-6 bg-[#C2410C] hover:bg-[#9A3412] text-[#FDFBF7] rounded-lg font-medium text-[15px] inline-flex items-center gap-2 transition-colors duration-150 active:scale-[0.98]"
            >
              <span>Shop all kits</span>
              <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

function HomepageReviewsSection() {
  const [fiveStarReviews, setFiveStarReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/reviews?featured=true&minRating=5')
      .then((res) => res.json())
      .then((data) => {
        if (data.reviews) {
          setFiveStarReviews(data.reviews);
        }
      })
      .catch((err) => console.error('Error fetching homepage reviews:', err))
      .finally(() => setLoading(false));
  }, []);

  return (
    <section className="py-16 sm:py-20 border-t border-[#1F1B16]/8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-xl mb-10">
          <p className="text-xs font-mono text-[#7B7266] mb-2">Customer reviews</p>
          <h2 className="text-2xl sm:text-4xl font-heading font-medium text-[#1F1B16] tracking-[-0.02em]">
            Notes from families across India
          </h2>
        </div>

        {loading ? (
          <ReviewSkeleton />
        ) : fiveStarReviews.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {fiveStarReviews.map((rev) => (
              <div
                key={rev.id}
                className="bg-[#FDFBF7] border border-[#1F1B16]/8 rounded-2xl p-6 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-0.5 text-[#B45309]">
                      {[...Array(rev.rating || 5)].map((_, i) => (
                        <Star key={i} className="w-3.5 h-3.5 fill-current" strokeWidth={1.5} />
                      ))}
                    </div>
                    {rev.isVerified && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#16A34A]">
                        <Check className="w-3 h-3" strokeWidth={1.75} />
                        <span>Verified buyer</span>
                      </span>
                    )}
                  </div>
                  {rev.title && (
                    <h3 className="font-heading font-medium text-[#1F1B16] text-base mb-1.5">
                      {rev.title}
                    </h3>
                  )}
                  <p className="text-[#5E554A] text-sm leading-relaxed">
                    &ldquo;{rev.comment}&rdquo;
                  </p>
                </div>
                <div className="pt-3 border-t border-[#1F1B16]/8 flex items-center justify-between text-xs text-[#7B7266] font-mono tabular-nums">
                  <span className="font-sans font-medium text-[#1F1B16]">{rev.customerName}</span>
                  <span>
                    {new Date(rev.createdAt).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-[#FDFBF7] rounded-2xl border border-[#1F1B16]/10 p-8 max-w-lg flex flex-col items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#EFE9DF] flex items-center justify-center text-[#5E554A]">
              <Palette className="w-[18px] h-[18px]" strokeWidth={1.5} />
            </div>
            <h3 className="text-lg font-medium font-heading text-[#1F1B16]">
              Share a painted creation
            </h3>
            <p className="text-[#5E554A] text-sm leading-relaxed">
              Order any plaster paint kit and leave a note on the product page after painting.
            </p>
            <Link
              href="/shop"
              className="mt-1 h-10 px-4 bg-[#1F1B16] hover:bg-[#C2410C] text-[#FDFBF7] rounded-lg font-medium text-xs inline-flex items-center gap-1.5 transition-colors duration-150"
            >
              <span>Browse kits</span>
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
