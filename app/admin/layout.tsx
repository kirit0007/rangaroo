'use client';

import { useState, useEffect } from 'react';
import { Lock, ShieldAlert, LogIn, Copy, RefreshCw, LogOut } from 'lucide-react';
import { useAdminSession } from '@/lib/admin/useAdminSession';
import { useAuthStore } from '@/store/authStore';
import { useAdminStore } from '@/store/adminStore';
import { createClient } from '@/lib/supabase/client';
import AdminSidebar from '@/components/admin/AdminSidebar';
import AdminHeader from '@/components/admin/AdminHeader';
import AdminCommandMenu from '@/components/admin/AdminCommandMenu';
import toast from 'react-hot-toast';

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const {
    user,
    isLoading,
    serverAuthError,
    unverifiedAuthUser,
    fetchAdminSession,
    setUser,
  } = useAdminSession();
  const authStoreUser = useAuthStore((state) => state.user);
  const openAuthModal = useAuthStore((state) => state.openAuthModal);

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isCommandMenuOpen, setIsCommandMenuOpen] = useState(false);

  // Validate session on mount and whenever Supabase auth user changes
  useEffect(() => {
    useAdminSession.getState().fetchAdminSession();
  }, [authStoreUser?.id]);

  // Re-validate immediately when Supabase auth state changes (Google OAuth / email sign-in / sign-out)
  useEffect(() => {
    let subscription: { unsubscribe: () => void } | null = null;
    try {
      const supabase = createClient();
      const { data } = supabase.auth.onAuthStateChange((event) => {
        if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
          useAdminSession.getState().fetchAdminSession();
        } else if (event === 'SIGNED_OUT') {
          useAdminSession.getState().fetchAdminSession();
        }
      });
      subscription = data.subscription;
    } catch {
      // Ignore client initialization errors
    }
    return () => {
      subscription?.unsubscribe();
    };
  }, []);

  // Fetch public catalog/settings once
  useEffect(() => {
    useAdminStore.getState().fetchSiteSettings();
    useAdminStore.getState().fetchCoupons();

    fetch('/api/products')
      .then((res) => res.json())
      .then((data) => {
        if (data.products && Array.isArray(data.products) && data.products.length > 0) {
          useAdminStore.setState({ products: data.products });
        }
      })
      .catch((err) => console.error('Error fetching initial products:', err));
  }, []);

  // Fetch protected admin orders once an active admin user is confirmed
  useEffect(() => {
    if (user && user.isActive) {
      useAdminStore.getState().fetchOrders();
    }
  }, [user]);

  // Global Cmd+K / Ctrl+K listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandMenuOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // If user is actively deactivated
  if (user && !user.isActive) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF5EE] p-4 font-body">
        <div className="max-w-md w-full bg-white p-8 rounded-3xl border border-red-200 shadow-xl text-center">
          <div className="flex justify-center mb-4">
            <div className="h-16 w-16 bg-red-100 rounded-full flex items-center justify-center text-red-500">
              <ShieldAlert className="w-8 h-8" />
            </div>
          </div>
          <h1 className="text-2xl font-bold text-stone-900 mb-2 font-outfit">Account Deactivated</h1>
          <p className="text-stone-600 text-sm mb-4">
            Your administrator account ({user.email}) has been deactivated in <code className="text-xs bg-stone-100 px-1.5 py-0.5 rounded text-stone-800">public.admin_users</code>.
          </p>
          <p className="text-xs text-red-600 font-medium mb-6">
            Immediate revocation enforced by authoritative database policies. Please contact the Super Admin.
          </p>
          <button
            onClick={async () => {
              await useAdminSession.getState().signOut();
              await useAuthStore.getState().signOut();
            }}
            className="w-full py-3 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-sm font-semibold transition-colors cursor-pointer"
          >
            Sign Out & Return
          </button>
        </div>
      </div>
    );
  }

  // Signed-in Supabase user is NOT authorized in public.admin_users / ADMIN_EMAILS / app_metadata
  if (!user && unverifiedAuthUser) {
    const safeId = unverifiedAuthUser.id.replace(/'/g, "''");
    const safeEmail = (unverifiedAuthUser.email || '').replace(/'/g, "''");
    const sqlSnippet = `INSERT INTO public.admin_users (id, email, full_name, role, is_active)
VALUES ('${safeId}', '${safeEmail}', 'Admin User', 'SUPER_ADMIN', true)
ON CONFLICT (id) DO UPDATE SET is_active = true, role = 'SUPER_ADMIN';`;

    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF5EE] p-4 font-body">
        <div className="max-w-xl w-full bg-white p-8 rounded-3xl border border-amber-200 shadow-xl">
          <div className="flex items-start gap-4 mb-4">
            <div className="h-12 w-12 bg-amber-100 rounded-2xl flex items-center justify-center text-amber-700 shrink-0">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-stone-900 font-outfit">Admin Authorization Required</h1>
              <p className="text-stone-600 text-xs sm:text-sm mt-1">
                {serverAuthError || 'Your signed-in Supabase account does not have active admin privileges.'}
              </p>
            </div>
          </div>

          <div className="bg-[#FAF5EE] rounded-2xl border border-stone-200 p-4 text-xs space-y-2 mb-4">
            <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
              <span className="text-stone-500 font-semibold">Supabase User UUID:</span>
              <code className="font-mono text-stone-900 break-all">{unverifiedAuthUser.id}</code>
            </div>
            <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
              <span className="text-stone-500 font-semibold">Email:</span>
              <code className="font-mono text-stone-900 break-all">{unverifiedAuthUser.email || '—'}</code>
            </div>
          </div>

          <div className="mb-5">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-stone-700">
                Run this SQL in Supabase SQL Editor to grant admin access:
              </span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(sqlSnippet);
                  toast.success('SQL snippet copied to clipboard');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                <span>Copy SQL</span>
              </button>
            </div>
            <pre className="p-3 bg-stone-900 text-stone-100 rounded-xl text-[11px] font-mono overflow-x-auto whitespace-pre-wrap break-all">
              {sqlSnippet}
            </pre>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={() => fetchAdminSession()}
              disabled={isLoading}
              className="flex-1 py-2.5 bg-[#C85A32] hover:bg-[#B84B24] text-white rounded-xl font-bold text-xs sm:text-sm transition-colors cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Re-check Admin Access</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                await useAdminSession.getState().signOut();
                await useAuthStore.getState().signOut();
              }}
              className="py-2.5 px-4 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Waiting for session verification before showing lock screen
  if (!user && isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF5EE] p-4 font-body">
        <div className="bg-white px-8 py-6 rounded-3xl border border-stone-200/80 shadow-lg flex items-center gap-3 text-sm text-stone-700 font-medium">
          <RefreshCw className="w-4 h-4 animate-spin text-[#C85A32]" />
          <span>Verifying administrator privileges...</span>
        </div>
      </div>
    );
  }

  // If unauthenticated
  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF5EE] p-4 font-body">
        <div className="max-w-md w-full bg-white p-8 rounded-3xl border border-stone-200/80 shadow-xl text-center">
          <div className="flex justify-center mb-4">
            <div className="h-16 w-16 bg-[#FFF9F2] border border-[#C85A32]/20 rounded-2xl flex items-center justify-center text-[#C85A32]">
              <Lock className="w-8 h-8" />
            </div>
          </div>
          <h1 className="text-2xl font-bold text-stone-900 mb-2 font-outfit">Rangaroo Admin Portal</h1>
          <p className="text-stone-600 text-sm mb-6">
            Access to this portal requires an authenticated administrative account validated against <code className="text-xs bg-stone-100 px-1.5 py-0.5 rounded text-stone-800">public.admin_users</code>.
          </p>
          <div className="space-y-3">
            <button
              onClick={() => openAuthModal('login')}
              className="w-full py-3.5 bg-[#C85A32] hover:bg-[#B84B24] text-white rounded-xl font-bold text-sm transition-all shadow-sm hover:shadow cursor-pointer flex items-center justify-center gap-2"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In with Supabase</span>
            </button>
            {process.env.NODE_ENV !== 'production' && (
              <button
                type="button"
                onClick={() => {
                  setUser({
                    id: '00000000-0000-0000-0000-000000000001',
                    email: 'admin@rangaroo.store',
                    fullName: 'Rangaroo Lead Admin',
                    role: 'SUPER_ADMIN',
                    isActive: true,
                  });
                }}
                className="w-full py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
              >
                Enter Dev/Test Session (Super Admin)
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF5EE] flex flex-col md:flex-row font-body text-stone-800 antialiased selection:bg-[#C85A32]/20 selection:text-[#C85A32]">
      {/* Sidebar with responsive mobile drawer support */}
      <AdminSidebar
        isMobileOpen={isMobileMenuOpen}
        onMobileClose={() => setIsMobileMenuOpen(false)}
      />

      {/* Main Admin Content Container */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        {/* Global Header */}
        <AdminHeader
          onOpenCommandMenu={() => setIsCommandMenuOpen(true)}
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
        />

        {/* Global Keyboard Command Palette */}
        <AdminCommandMenu
          isOpen={isCommandMenuOpen}
          onClose={() => setIsCommandMenuOpen(false)}
        />

        {/* Page Content Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 bg-[#FAF5EE]/70 overflow-x-hidden">
          <div className="max-w-7xl mx-auto">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
