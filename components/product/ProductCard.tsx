'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ShoppingBag, Heart } from 'lucide-react';
import { Product } from '@/types';
import { useCartStore } from '@/store/cartStore';
import { useWishlistStore } from '@/store/wishlistStore';
import { categories, formatPrice, calculateDiscount } from '@/data/products';
import toast from 'react-hot-toast';

interface ProductCardProps {
  product: Product;
}

export default function ProductCard({ product }: ProductCardProps) {
  const addItem = useCartStore((state) => state.addItem);
  const toggleWishlist = useWishlistStore((state) => state.toggleWishlist);
  const isInWishlist = useWishlistStore((state) => state.isInWishlist(product.id));

  const [imgError, setImgError] = useState(false);

  const discount = product.compareAtPrice
    ? calculateDiscount(product.price, product.compareAtPrice)
    : 0;

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    addItem(product, 1);
    toast.success(`${product.name} added to cart`);
  };

  const handleToggleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleWishlist(product);
    if (!isInWishlist) {
      toast.success('Saved to wishlist');
    } else {
      toast.success('Removed from wishlist');
    }
  };

  const imgSrc = !imgError && product.images?.[0] ? product.images[0] : '/logo.png';
  const categoryName = categories.find((c) => c.id === product.categoryId)?.name || 'Paint kit';

  return (
    <article className="group relative flex flex-col h-full bg-[#FDFBF7] border border-[#1F1B16]/8 rounded-2xl overflow-hidden hover:border-[#1F1B16]/18 transition-colors duration-150">
      {/* Image Frame */}
      <div className="relative h-[220px] w-full bg-[#EFE9DF]/60 overflow-hidden">
        <Link href={`/products/${product.slug}`} className="block w-full h-full relative">
          <Image
            src={imgSrc}
            alt={`${product.name} plaster craft kit`}
            fill
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 25vw"
            onError={() => setImgError(true)}
            className="object-cover"
            unoptimized
          />
        </Link>

        {/* Quiet Wishlist Toggle */}
        <button
          type="button"
          onClick={handleToggleWishlist}
          aria-label={isInWishlist ? 'Remove from wishlist' : 'Add to wishlist'}
          className={`absolute top-3 right-3 z-10 min-w-[40px] min-h-[40px] w-10 h-10 rounded-lg flex items-center justify-center border transition-colors duration-150 cursor-pointer ${
            isInWishlist
              ? 'bg-[#C2410C] text-[#FDFBF7] border-[#C2410C]'
              : 'bg-[#FDFBF7]/95 text-[#5E554A] hover:text-[#1F1B16] border-[#1F1B16]/10'
          }`}
        >
          <Heart className={`w-4 h-4 ${isInWishlist ? 'fill-current' : ''}`} strokeWidth={1.5} />
        </button>

        {discount > 0 && (
          <span className="absolute top-3 left-3 z-10 px-2 py-1 text-[11px] font-mono tabular-nums font-medium bg-[#FDFBF7]/95 text-[#C2410C] rounded-md border border-[#1F1B16]/10">
            -{discount}%
          </span>
        )}
      </div>

      {/* Content */}
      <div className="flex flex-col flex-grow p-5 gap-3">
        {/* Signature Detail: Ruled Studio Spec Stamp */}
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#C2410C]/25 text-[11px] font-mono tabular-nums text-[#7B7266]">
          <span className="truncate">{categoryName}</span>
          <span className="shrink-0">
            {product.figureCount ? `${product.figureCount} fig` : 'Kit'}
            {product.ageGroup ? ` · Age ${product.ageGroup}` : ''}
          </span>
        </div>

        <div className="flex-grow space-y-1.5">
          <Link href={`/products/${product.slug}`}>
            <h3 className="font-heading text-base font-medium text-[#1F1B16] line-clamp-1 group-hover:text-[#C2410C] transition-colors duration-150">
              {product.name}
            </h3>
          </Link>
          <p className="text-xs text-[#5E554A] line-clamp-2 leading-relaxed">
            {product.shortDescription || product.description}
          </p>
        </div>

        {/* Price & Single Action */}
        <div className="pt-3 mt-auto border-t border-[#1F1B16]/8 flex items-center justify-between gap-3">
          <div className="flex items-baseline gap-2 font-mono tabular-nums">
            <span className="text-lg font-medium text-[#1F1B16]">
              {formatPrice(product.price)}
            </span>
            {product.compareAtPrice && product.compareAtPrice > product.price && (
              <span className="text-xs text-[#7B7266] line-through">
                {formatPrice(product.compareAtPrice)}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={handleAddToCart}
            className="min-h-[40px] px-3.5 rounded-lg bg-[#1F1B16] hover:bg-[#C2410C] text-[#FDFBF7] text-xs font-medium inline-flex items-center gap-1.5 transition-colors duration-150 active:scale-[0.98] cursor-pointer shrink-0"
          >
            <ShoppingBag className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>Add to Box</span>
          </button>
        </div>
      </div>
    </article>
  );
}
