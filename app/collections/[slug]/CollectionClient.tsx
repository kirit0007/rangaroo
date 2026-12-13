'use client';

import React, { useMemo, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ChevronLeft, PackageX } from 'lucide-react';
import { getCollectionBySlug, getProductsByCollection } from '@/data/products';
import { useAdminStore } from '@/store/adminStore';
import ProductCard from '@/components/product/ProductCard';
import { Collection, Product } from '@/types';
import { motion } from 'framer-motion';

export default function CollectionClient({ initialCollection, initialProducts }: { initialCollection: Collection | null, initialProducts: Product[] }) {
  const { slug } = useParams();
  const storeProducts = useAdminStore((state) => state.products);
  const productsLoadedFromDb = useAdminStore((state) => state.productsLoadedFromDb);

  useEffect(() => {
    useAdminStore.getState().fetchProducts(true);
  }, []);
  
  const collection = useMemo(() => {
    if (initialCollection) return initialCollection;
    if (typeof slug === 'string') {
      return getCollectionBySlug(slug) || null;
    }
    return null;
  }, [initialCollection, slug]);

  const products = useMemo(() => {
    if (productsLoadedFromDb && collection) {
      return storeProducts.filter(
        (p) => p.collectionId === collection.id && p.isActive !== false
      );
    }
    if (initialProducts && initialProducts.length > 0) return initialProducts;
    if (collection) {
      return getProductsByCollection(collection.id);
    }
    return [];
  }, [productsLoadedFromDb, storeProducts, initialProducts, collection]);

  if (!collection) {
    return (
      <div className="min-h-screen bg-[#FFF9F2] pt-32 pb-20 px-4 flex flex-col items-center text-center">
        <div className="w-24 h-24 bg-orange-100 text-orange-500 rounded-full flex items-center justify-center mb-6">
          <PackageX className="w-12 h-12" />
        </div>
        <h1 className="text-4xl font-outfit font-bold text-gray-900 mb-4">Collection Not Found</h1>
        <p className="text-gray-600 mb-8 max-w-md">We couldn&apos;t find the collection you&apos;re looking for. It might have been moved or deleted.</p>
        <Link href="/products" className="px-8 py-3 bg-orange-500 text-white rounded-full font-bold hover:bg-orange-600 transition-colors shadow-md">
          Shop All Kits
        </Link>
      </div>
    );
  }

  // Assign emojis based on slug or use default
  const getEmoji = (slug: string) => {
    const emojis: Record<string, string> = {
      dinosaur: '🦖',
      space: '🚀',
      vehicle: '🚗',
      animal: '🐘',
      food: '🍩',
      magic: '🦄',
      'under-the-sea': '🐠',
      'superhero': '🦸‍♂️',
      'nature': '🌿',
    };
    return emojis[slug] || '🎨';
  };

  const displayName = collection.name.endsWith('Collection')
    ? collection.name
    : `${collection.name} Collection`;

  return (
    <div className="min-h-screen bg-[#FFFDF9] pt-28 pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Back Link */}
        <Link href="/collections" className="inline-flex items-center min-h-[44px] text-xs sm:text-sm font-bold text-[#FF5722] hover:text-[#E64A19] mb-6 transition-colors">
          <ChevronLeft className="w-4 h-4 mr-1" />
          Back to Collections
        </Link>

        {/* Collection Header */}
        <div className="bg-white rounded-3xl p-8 md:p-12 shadow-xs border border-[#EFE8DE] mb-12 relative overflow-hidden flex flex-col items-center text-center">
          <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-orange-50/40 via-transparent to-amber-50/30 z-0"></div>
          
          <motion.div 
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", bounce: 0.5 }}
            className="text-6xl md:text-8xl mb-4 relative z-10"
          >
            {getEmoji(collection.slug)}
          </motion.div>
          
          <motion.h1 
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.1 }}
            className="text-3xl md:text-5xl font-heading font-extrabold text-gray-900 mb-3 relative z-10"
          >
            {displayName}
          </motion.h1>
          
          <motion.p 
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="text-sm sm:text-base text-gray-600 max-w-2xl relative z-10 leading-relaxed font-medium"
          >
            {collection.description} Explore our hand-picked selection of {displayName.toLowerCase()} themed painting kits. Safe, non-toxic, and ready to paint straight out of the box!
          </motion.p>
        </div>

        {/* Product Grid */}
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900 font-heading">
            {products.length} {products.length === 1 ? 'Kit' : 'Kits'} Available
          </h2>
        </div>

        {products.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="text-center py-16 bg-white rounded-3xl border border-[#EFE8DE] shadow-xs p-8">
            <p className="text-lg text-gray-600 mb-4 font-heading font-bold">No kits currently available in this collection.</p>
            <Link href="/shop" className="min-h-[44px] inline-flex items-center justify-center px-6 py-2.5 bg-[#FF5722] text-white rounded-xl font-bold text-sm hover:bg-[#E64A19] transition-colors">
              Browse All Paint Kits
            </Link>
          </div>
        )}

      </div>
    </div>
  );
}
