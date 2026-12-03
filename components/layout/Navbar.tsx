'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { Menu, X, ShoppingBag, ChevronDown, Search, Heart } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { useCartStore } from '@/store/cartStore';
import { useWishlistStore } from '@/store/wishlistStore';
import { useAdminStore } from '@/store/adminStore';
import { products as defaultProducts } from '@/data/products';
import { createClient } from '@/lib/supabase/client';
import BulkInquiryModal from '@/components/modals/BulkInquiryModal';

function cleanAnnouncement(text?: string): string {
  if (!text) return 'Free shipping on orders above ₹499 across India';
  return text
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/!+/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export default function Navbar() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isCollectionsOpen, setIsCollectionsOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    setMounted(true);

    useAdminStore.getState().fetchSiteSettings();
    useAdminStore.getState().fetchCoupons();

    const supabase = createClient();

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        useAuthStore.getState().setUser({
          id: session.user.id,
          email: session.user.email || '',
          fullName: session.user.user_metadata?.full_name || session.user.email?.split('@')[0] || 'User',
          role: session.user.app_metadata?.role === 'admin' ? 'admin' : 'customer',
        });
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        useAuthStore.getState().setUser({
          id: session.user.id,
          email: session.user.email || '',
          fullName: session.user.user_metadata?.full_name || session.user.email?.split('@')[0] || 'User',
          role: session.user.app_metadata?.role === 'admin' ? 'admin' : 'customer',
        });
      } else {
        useAuthStore.getState().setUser(null);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!isSearchOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsSearchOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isSearchOpen]);

  const user = useAuthStore((state) => state.user);
  const openAuthModal = useAuthStore((state) => state.openAuthModal);
  const signOut = useAuthStore((state: any) => state.signOut || state.logout);

  const items = useCartStore((state) => state.items) || [];
  const openCart = useCartStore((state) => state.openCart);
  const wishlistItems = useWishlistStore((state) => state.items) || [];
  const siteSettings = useAdminStore((state) => state.siteSettings);
  const adminProducts = useAdminStore((state) => state.products);

  // Admin portal owns its own full-viewport application shell
  if (pathname?.startsWith('/admin')) {
    return null;
  }

  const cartItemCount = items.reduce((acc: number, item: any) => acc + (item.quantity || 1), 0);
  const wishlistCount = wishlistItems.length;
  const allProducts = adminProducts && adminProducts.length > 0 ? adminProducts : defaultProducts;

  const searchResults =
    searchQuery.trim().length > 0
      ? allProducts
          .filter(
            (p) =>
              p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
              p.description.toLowerCase().includes(searchQuery.toLowerCase())
          )
          .slice(0, 5)
      : [];

  const navLinks = [
    { name: 'Shop', path: '/shop' },
    { name: 'Track order', path: '/track' },
    { name: 'About', path: '/about' },
    { name: 'Contact', path: '/contact' },
  ];

  const announcement = cleanAnnouncement(siteSettings?.announcementText);

  return (
    <>
      {/* Quiet Announcement Strip */}
      {announcement && (
        <div className="bg-[#1F1B16] text-[#F7F4EE] text-center py-2 px-4 text-xs font-normal tracking-normal">
          <span>{announcement}</span>
        </div>
      )}

      {/* Main Navigation — Quiet Chrome, 64px Height */}
      <nav className="sticky top-0 z-30 h-16 bg-[#F7F4EE]/95 backdrop-blur-sm border-b border-[#1F1B16]/8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto h-full flex items-center justify-between gap-6">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <Image
              src="/logo.png"
              alt="Rangaroo"
              width={28}
              height={28}
              className="w-7 h-7 object-contain"
            />
            <span className="font-heading font-medium text-[18px] leading-none text-[#1F1B16] tracking-[-0.01em]">
              Rangaroo
            </span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-6 text-[14px] font-normal">
            {navLinks.map((link) => {
              const isActive = pathname === link.path;
              return (
                <Link
                  key={link.name}
                  href={link.path}
                  className={`py-1 transition-colors duration-150 ${
                    isActive
                      ? 'text-[#1F1B16] font-medium'
                      : 'text-[#5E554A] hover:text-[#1F1B16]'
                  }`}
                >
                  {link.name}
                </Link>
              );
            })}

            {/* Collections Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => setIsCollectionsOpen(true)}
              onMouseLeave={() => setIsCollectionsOpen(false)}
            >
              <button
                type="button"
                onClick={() => setIsCollectionsOpen((prev) => !prev)}
                className="flex items-center gap-1 py-1 text-[#5E554A] hover:text-[#1F1B16] transition-colors duration-150 cursor-pointer"
                aria-expanded={isCollectionsOpen}
              >
                <span>Collections</span>
                <ChevronDown className="w-4 h-4 text-[#7B7266]" strokeWidth={1.5} />
              </button>
              <AnimatePresence>
                {isCollectionsOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute top-full left-0 mt-2 w-48 dropdown-panel py-1.5 z-50"
                  >
                    <Link href="/collections/animal-collection" className="block px-3.5 py-2 text-sm text-[#1F1B16] hover:bg-[#EFE9DF] transition-colors duration-150">
                      Animals
                    </Link>
                    <Link href="/collections/space-collection" className="block px-3.5 py-2 text-sm text-[#1F1B16] hover:bg-[#EFE9DF] transition-colors duration-150">
                      Space
                    </Link>
                    <Link href="/collections/dinosaur-collection" className="block px-3.5 py-2 text-sm text-[#1F1B16] hover:bg-[#EFE9DF] transition-colors duration-150">
                      Dinosaurs
                    </Link>
                    <div className="my-1 border-t border-[#1F1B16]/8" />
                    <Link href="/collections" className="block px-3.5 py-2 text-sm font-medium text-[#C2410C] hover:bg-[#EFE9DF] transition-colors duration-150">
                      All collections
                    </Link>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <button
              type="button"
              onClick={() => setIsBulkModalOpen(true)}
              className="py-1 text-[#5E554A] hover:text-[#1F1B16] transition-colors duration-150 cursor-pointer"
            >
              Bulk gifts
            </button>
          </div>

          {/* Right Controls — Quiet Icons & Single Text Login */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              aria-label="Search products"
              className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-[#5E554A] hover:text-[#1F1B16] hover:bg-[#EFE9DF] transition-colors duration-150 cursor-pointer"
            >
              <Search className="w-[18px] h-[18px]" strokeWidth={1.5} />
            </button>

            {mounted && user ? (
              <Link
                href="/profile?tab=wishlist"
                aria-label="Wishlist"
                className="relative min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-[#5E554A] hover:text-[#1F1B16] hover:bg-[#EFE9DF] transition-colors duration-150"
              >
                <Heart className="w-[18px] h-[18px]" strokeWidth={1.5} />
                {wishlistCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 text-[10px] font-mono tabular-nums font-medium text-[#C2410C] leading-none">
                    {wishlistCount}
                  </span>
                )}
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                aria-label="Login to view wishlist"
                className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-[#5E554A] hover:text-[#1F1B16] hover:bg-[#EFE9DF] transition-colors duration-150 cursor-pointer"
              >
                <Heart className="w-[18px] h-[18px]" strokeWidth={1.5} />
              </button>
            )}

            <button
              type="button"
              onClick={openCart}
              aria-label="Shopping Cart"
              className="relative min-w-[44px] min-h-[44px] px-2.5 rounded-lg flex items-center justify-center gap-1.5 text-[#1F1B16] hover:bg-[#EFE9DF] transition-colors duration-150 cursor-pointer"
            >
              <ShoppingBag className="w-[18px] h-[18px] text-[#5E554A]" strokeWidth={1.5} />
              {mounted && cartItemCount > 0 && (
                <span className="text-xs font-mono tabular-nums font-medium text-[#C2410C]">
                  {cartItemCount}
                </span>
              )}
            </button>

            {mounted && user ? (
              <div className="group relative">
                <button
                  type="button"
                  className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-[#EFE9DF] transition-colors duration-150 cursor-pointer"
                >
                  <span className="w-7 h-7 rounded-md bg-[#1F1B16] text-[#F7F4EE] flex items-center justify-center text-xs font-medium">
                    {user.fullName ? user.fullName.charAt(0).toUpperCase() : 'U'}
                  </span>
                  <span className="hidden sm:block text-sm text-[#1F1B16] font-normal">
                    {user.fullName?.split(' ')[0]}
                  </span>
                </button>
                <div className="absolute right-0 mt-2 w-48 dropdown-panel py-1.5 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-opacity duration-150 z-50">
                  <Link href="/profile" className="block px-3.5 py-2 text-sm text-[#1F1B16] hover:bg-[#EFE9DF] transition-colors duration-150">
                    Profile
                  </Link>
                  <Link href="/profile?tab=wishlist" className="flex items-center justify-between px-3.5 py-2 text-sm text-[#1F1B16] hover:bg-[#EFE9DF] transition-colors duration-150">
                    <span>Wishlist</span>
                    {wishlistCount > 0 && (
                      <span className="text-xs font-mono tabular-nums text-[#7B7266]">{wishlistCount}</span>
                    )}
                  </Link>
                  <Link href="/orders" className="block px-3.5 py-2 text-sm text-[#1F1B16] hover:bg-[#EFE9DF] transition-colors duration-150">
                    Orders
                  </Link>
                  {user.role === 'admin' && (
                    <Link href="/admin" className="block px-3.5 py-2 text-sm font-medium text-[#C2410C] hover:bg-[#EFE9DF] transition-colors duration-150">
                      Admin portal
                    </Link>
                  )}
                  <div className="my-1 border-t border-[#1F1B16]/8" />
                  <button
                    type="button"
                    onClick={signOut}
                    className="w-full text-left px-3.5 py-2 text-sm text-[#DC2626] hover:bg-[#EFE9DF] transition-colors duration-150 cursor-pointer"
                  >
                    Sign out
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="hidden sm:inline-flex items-center h-9 px-3 text-sm font-normal text-[#5E554A] hover:text-[#1F1B16] rounded-lg hover:bg-[#EFE9DF] transition-colors duration-150 cursor-pointer"
              >
                Log in
              </button>
            )}

            <button
              type="button"
              className="md:hidden min-w-[44px] min-h-[44px] rounded-lg hover:bg-[#EFE9DF] transition-colors duration-150 flex items-center justify-center text-[#1F1B16]"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={isMobileMenuOpen}
            >
              {isMobileMenuOpen ? (
                <X className="w-5 h-5" strokeWidth={1.5} />
              ) : (
                <Menu className="w-5 h-5" strokeWidth={1.5} />
              )}
            </button>
          </div>
        </div>
      </nav>

      {/* Mobile Drawer Navigation */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 top-16 bg-[#F7F4EE] z-20 md:hidden overflow-y-auto border-t border-[#1F1B16]/8"
          >
            <div className="flex flex-col p-6 gap-2 text-base font-normal text-[#1F1B16]">
              {navLinks.map((link) => (
                <Link
                  key={link.name}
                  href={link.path}
                  className="py-3 border-b border-[#1F1B16]/8 hover:text-[#C2410C] transition-colors duration-150"
                >
                  {link.name}
                </Link>
              ))}
              <Link
                href="/collections"
                className="py-3 border-b border-[#1F1B16]/8 hover:text-[#C2410C] transition-colors duration-150"
              >
                Collections
              </Link>
              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  setIsBulkModalOpen(true);
                }}
                className="py-3 text-left border-b border-[#1F1B16]/8 hover:text-[#C2410C] transition-colors duration-150"
              >
                Bulk gifts
              </button>
              {!user && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    openAuthModal('login');
                  }}
                  className="mt-4 w-full btn-primary"
                >
                  Log in
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Instant Search Modal */}
      <AnimatePresence>
        {isSearchOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            onClick={() => setIsSearchOpen(false)}
            className="fixed inset-0 z-50 bg-[#1F1B16]/40 flex items-start justify-center pt-20 px-4"
          >
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[#FDFBF7] rounded-2xl p-5 max-w-xl w-full shadow-[0_8px_24px_rgba(31,27,22,0.12)] border border-[#1F1B16]/10"
            >
              <div className="flex items-center gap-3 pb-3 border-b border-[#1F1B16]/8">
                <Search className="w-[18px] h-[18px] text-[#7B7266] shrink-0" strokeWidth={1.5} />
                <input
                  type="text"
                  autoFocus
                  placeholder="Search kits"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && searchQuery.trim()) {
                      setIsSearchOpen(false);
                      window.location.href = `/search?q=${encodeURIComponent(searchQuery.trim())}`;
                    }
                  }}
                  className="bg-transparent border-none outline-none text-sm w-full text-[#1F1B16] placeholder-[#7B7266]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="text-xs text-[#7B7266] hover:text-[#1F1B16] cursor-pointer"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsSearchOpen(false)}
                  aria-label="Close search"
                  className="p-1.5 rounded-lg hover:bg-[#EFE9DF] text-[#7B7266] hover:text-[#1F1B16] transition-colors duration-150 cursor-pointer"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>

              <div className="mt-3 max-h-[60vh] overflow-y-auto space-y-1">
                {searchQuery.trim().length === 0 ? (
                  <p className="py-8 text-center text-[#7B7266] text-xs">
                    Search by figurine theme, kit tier, or age group
                  </p>
                ) : searchResults.length > 0 ? (
                  searchResults.map((product) => (
                    <Link
                      key={product.id}
                      href={`/products/${product.slug}`}
                      onClick={() => setIsSearchOpen(false)}
                      className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-[#EFE9DF] transition-colors duration-150"
                    >
                      <div className="w-10 h-10 rounded-md bg-[#EFE9DF] relative overflow-hidden shrink-0">
                        <Image
                          src={product.images?.[0] || '/logo.png'}
                          alt={product.name}
                          fill
                          unoptimized
                          className="object-cover"
                        />
                      </div>
                      <div className="flex-grow min-w-0">
                        <div className="text-sm font-medium text-[#1F1B16] truncate">{product.name}</div>
                        <div className="text-xs text-[#7B7266] truncate">{product.shortDescription || product.description}</div>
                      </div>
                      <span className="font-mono tabular-nums text-sm font-medium text-[#1F1B16] shrink-0">
                        ₹{product.price}
                      </span>
                    </Link>
                  ))
                ) : (
                  <p className="py-8 text-center text-[#7B7266] text-xs">
                    No kits found matching &quot;{searchQuery}&quot;
                  </p>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <BulkInquiryModal
        isOpen={isBulkModalOpen}
        onClose={() => setIsBulkModalOpen(false)}
      />
    </>
  );
}
