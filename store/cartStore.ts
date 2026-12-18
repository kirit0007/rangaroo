'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { CartItem, Product } from '@/types';
import { products as defaultProducts } from '@/data/products';

export interface CartStore {
  items: CartItem[];
  isOpen: boolean;
  appliedCoupon: {
    code: string;
    discountType: 'percentage' | 'fixed';
    discountValue: number;
    maxDiscountAmount?: number;
    minOrderAmount?: number;
  } | null;
  setAppliedCoupon: (
    coupon: {
      code: string;
      discountType: 'percentage' | 'fixed';
      discountValue: number;
      maxDiscountAmount?: number;
      minOrderAmount?: number;
    } | null
  ) => void;
  isGiftWrapped: boolean;
  giftMessage: string;
  setGiftWrap: (isGiftWrapped: boolean) => void;
  setGiftMessage: (message: string) => void;
  addItem: (product: Product, quantity?: number) => void;
  reconcileProducts: (dbProducts: Product[]) => void;
  removeItem: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  toggleCart: () => void;
  openCart: () => void;
  closeCart: () => void;
  getTotal: (threshold?: number) => number;
  getSubtotal: () => number;
  getShippingFee: (threshold?: number) => number;
  getGiftWrapFee: () => number;
  getTaxAmount: () => number;
  getItemCount: () => number;
}

const FLAT_SHIPPING_FEE = 60;
const GIFT_WRAP_FEE = 30;

export const useCartStore = create<CartStore>()(
  persist(
    (set, get) => ({
      items: [],
      isOpen: false,
      appliedCoupon: null,
      setAppliedCoupon: (coupon) => set({ appliedCoupon: coupon }),
      isGiftWrapped: false,
      giftMessage: '',

      setGiftWrap: (isGiftWrapped: boolean) => set({ isGiftWrapped }),
      setGiftMessage: (giftMessage: string) => set({ giftMessage }),

      addItem: (product: Product, qtyToAdd: number = 1) => {
        const canonicalSlug = product.slug || product.id;
        set((state) => {
          const existingItem = state.items.find(
            (item) =>
              item.productId === product.id ||
              (canonicalSlug && item.slug === canonicalSlug)
          );
          if (existingItem) {
            return {
              items: state.items.map((item) =>
                item.productId === existingItem.productId
                  ? {
                      ...item,
                      productId: product.id,
                      slug: canonicalSlug,
                      name: product.name,
                      price: product.price,
                      image: product.images?.[0] || item.image || '/logo.png',
                      weightGrams: product.weightGrams || item.weightGrams || 250,
                      quantity: item.quantity + qtyToAdd,
                    }
                  : item
              ),
              isOpen: true,
            };
          }
          return {
            items: [
              ...state.items,
              {
                productId: product.id,
                name: product.name,
                slug: canonicalSlug,
                price: product.price,
                image: product.images?.[0] || '/logo.png',
                weightGrams: product.weightGrams || 250,
                quantity: qtyToAdd,
              },
            ],
            isOpen: true,
          };
        });
      },

      reconcileProducts: (dbProducts: Product[]) => {
        if (!Array.isArray(dbProducts) || dbProducts.length === 0) return;
        const byId = new Map(dbProducts.map((p) => [p.id, p]));
        const bySlug = new Map(dbProducts.filter((p) => p.slug).map((p) => [p.slug, p]));
        const staticById = new Map(defaultProducts.map((p) => [p.id, p]));

        set((state) => {
          if (!state.items || state.items.length === 0) return state;
          let changed = false;
          const mergedMap = new Map<string, CartItem>();

          for (const item of state.items) {
            const staticMatch = staticById.get(item.productId);
            const authoritative =
              byId.get(item.productId) ||
              (item.slug ? bySlug.get(item.slug) : undefined) ||
              bySlug.get(item.productId) ||
              (staticMatch?.slug ? bySlug.get(staticMatch.slug) : undefined);

            const resolvedId = authoritative?.id || item.productId;
            const resolvedSlug = authoritative?.slug || item.slug || staticMatch?.slug || resolvedId;
            const nextItem: CartItem = authoritative
              ? {
                  ...item,
                  productId: authoritative.id,
                  slug: resolvedSlug,
                  name: authoritative.name || item.name,
                  price: authoritative.price,
                  image: authoritative.images?.[0] || item.image || '/logo.png',
                  weightGrams: authoritative.weightGrams || item.weightGrams || staticMatch?.weightGrams || 250,
                }
              : item.slug && item.weightGrams
                ? item
                : {
                    ...item,
                    slug: resolvedSlug,
                    weightGrams: item.weightGrams || staticMatch?.weightGrams || 250,
                  };

            if (
              nextItem.productId !== item.productId ||
              nextItem.slug !== item.slug ||
              nextItem.price !== item.price ||
              nextItem.name !== item.name ||
              nextItem.image !== item.image ||
              nextItem.weightGrams !== item.weightGrams
            ) {
              changed = true;
            }

            const prev = mergedMap.get(resolvedId);
            if (prev) {
              changed = true;
              mergedMap.set(resolvedId, {
                ...nextItem,
                quantity: Math.min(10, prev.quantity + nextItem.quantity),
              });
            } else {
              mergedMap.set(resolvedId, nextItem);
            }
          }

          return changed ? { items: Array.from(mergedMap.values()) } : state;
        });
      },

      removeItem: (productId: string) => {
        set((state) => ({
          items: state.items.filter(item => item.productId !== productId),
        }));
      },

      updateQuantity: (productId: string, quantity: number) => {
        if (quantity < 1) {
          get().removeItem(productId);
          return;
        }
        set((state) => ({
          items: state.items.map(item =>
            item.productId === productId
              ? { ...item, quantity: Math.min(quantity, 10) }
              : item
          ),
        }));
      },

      clearCart: () => set({ items: [], appliedCoupon: null }),
      toggleCart: () => set((state) => ({ isOpen: !state.isOpen })),
      openCart: () => set({ isOpen: true }),
      closeCart: () => set({ isOpen: false }),

      getSubtotal: () => {
        return get().items.reduce((total, item) => total + item.price * item.quantity, 0);
      },

      getShippingFee: (threshold: number = 499) => {
        const subtotal = get().getSubtotal();
        if (subtotal === 0 || subtotal >= threshold) return 0;
        return FLAT_SHIPPING_FEE;
      },

      getGiftWrapFee: () => {
        return get().isGiftWrapped ? GIFT_WRAP_FEE : 0;
      },

      getTaxAmount: () => {
        return 0;
      },

      getTotal: (threshold: number = 499) => {
        return get().getSubtotal() + get().getShippingFee(threshold) + get().getGiftWrapFee() + get().getTaxAmount();
      },

      getItemCount: () => {
        return get().items.reduce((count, item) => count + item.quantity, 0);
      },
    }),
    {
      name: 'rangaroo-cart',
      partialize: (state) => ({
        items: state.items,
        appliedCoupon: state.appliedCoupon,
        isGiftWrapped: state.isGiftWrapped,
        giftMessage: state.giftMessage,
      }),
    }
  )
);
