'use client';

import { useState, useEffect } from 'react';
import { Lock, ShieldAlert, LogIn, Copy, RefreshCw, LogOut } from 'lucide-react';
import { useAdminSession } from '@/lib/admin/useAdminSession';
import { useAuthStore } from '@/store/authStore';
import { useAdminStore } from '@/store/adminStore';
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

  useEffect(() => {
    useAdminSession.getState().fetchAdminSession();
  }, [authStoreUser?.id]);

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

  useEffect(() => {
    if (user && user.isActive) {
      useAdminStore.getState().fetchOrders();
    }
  }, [user]);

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

  if (user && !user.isActive) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFAFA] p-6 font-body">
        <div className="max-w-md w-full bg-white p-8 rounded-2xl border border-[#171717]/10 shadow-[0_8px_24px_rgba(0,0,0,0.06)] text-center">
          <div className="flex justify-center mb-4">
            <div className="h-12 w-12 bg-[#FEF2F2] rounded-xl flex items-center justify-center text-[#DC2626]">
              <ShieldAlert className="w-6 h-6" strokeWidth={1.5} />
            </div>
          </div>
          <h1 className="text-xl font-medium text-[#171717] mb-2 font-heading">Account deactivated</h1>
          <p className="text-[#525252] text-sm mb-4">
            Your administrator account ({user.email}) has been deactivated in <code className="text-xs bg-[#F4F4F5] px-1.5 py-0.5 rounded text-[#171717]">public.admin_users</code>.
          </p>
          <p className="text-xs text-[#DC2626] font-medium mb-6">
            Immediate revocation is enforced by database policies. Contact a Super Admin.
          </p>
          <button
            type="button"
            onClick={async () => {
              await useAdminSession.getState().signOut();
              await useAuthStore.getState().signOut();
            }}
            className="w-full h-10 bg-[#F4F4F5] hover:bg-[#E4E4E7] text-[#171717] rounded-lg text-sm font-medium transition-colors duration-150 cursor-pointer"
          >
            Sign out
          </button>
        </div>
      </div>
    );
  }

  if (!user && unverifiedAuthUser) {
    const safeId = unverifiedAuthUser.id.replace(/'/g, "''");
    const safeEmail = (unverifiedAuthUser.email || '').replace(/'/g, "''");
    const sqlSnippet = `INSERT INTO public.admin_users (id, email, full_name, role, is_active)
VALUES ('${safeId}', '${safeEmail}', 'Admin User', 'SUPER_ADMIN', true)
ON CONFLICT (id) DO UPDATE SET is_active = true, role = 'SUPER_ADMIN';`;

    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFAFA] p-6 font-body">
        <div className="max-w-xl w-full bg-white p-8 rounded-2xl border border-[#171717]/10 shadow-[0_8px_24px_rgba(0,0,0,0.06)]">
          <div className="flex items-start gap-4 mb-5">
            <div className="h-10 w-10 bg-[#FEF2F2] rounded-lg flex items-center justify-center text-[#DC2626] shrink-0">
              <ShieldAlert className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <div>
              <h1 className="text-lg font-medium text-[#171717] font-heading">Admin authorization required</h1>
              <p className="text-[#525252] text-sm mt-1">
                {serverAuthError || 'Your signed-in Supabase account does not have active admin privileges.'}
              </p>
            </div>
          </div>

          <div className="bg-[#FAFAFA] rounded-xl border border-[#171717]/8 p-4 text-xs space-y-2 mb-5">
            <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
              <span className="text-[#737373]">Supabase User UUID</span>
              <code className="font-mono text-[#171717] break-all">{unverifiedAuthUser.id}</code>
            </div>
            <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
              <span className="text-[#737373]">Email</span>
              <code className="font-mono text-[#171717] break-all">{unverifiedAuthUser.email || '—'}</code>
            </div>
          </div>

          <div className="mb-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-[#525252]">
                Run this SQL in Supabase SQL Editor to grant admin access
              </span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(sqlSnippet);
                  toast.success('SQL snippet copied');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-[#F4F4F5] hover:bg-[#E4E4E7] text-[#171717] rounded-md cursor-pointer transition-colors duration-150"
              >
                <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span>Copy SQL</span>
              </button>
            </div>
            <pre className="p-3.5 bg-[#0F0F10] text-[#EDEDED] rounded-xl text-[11px] font-mono overflow-x-auto whitespace-pre-wrap break-all">
              {sqlSnippet}
            </pre>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={() => fetchAdminSession()}
              disabled={isLoading}
              className="flex-1 h-10 bg-[#C85A32] hover:bg-[#B84B24] text-white rounded-lg font-medium text-sm transition-colors duration-150 cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} strokeWidth={1.5} />
              <span>Re-check admin access</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                await useAdminSession.getState().signOut();
                await useAuthStore.getState().signOut();
              }}
              className="h-10 px-4 bg-[#F4F4F5] hover:bg-[#E4E4E7] text-[#171717] rounded-lg text-sm font-medium transition-colors duration-150 cursor-pointer flex items-center justify-center gap-2"
            >
              <LogOut className="w-4 h-4" strokeWidth={1.5} />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!user && isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFAFA] p-6 font-body">
        <div className="bg-white px-6 py-4 rounded-xl border border-[#171717]/8 shadow-[0_1px_2px_rgba(0,0,0,0.05)] flex items-center gap-3 text-sm text-[#525252]">
          <RefreshCw className="w-4 h-4 animate-spin text-[#C85A32]" strokeWidth={1.5} />
          <span>Verifying administrator session</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFAFA] p-6 font-body">
        <div className="max-w-md w-full bg-white p-8 rounded-2xl border border-[#171717]/10 shadow-[0_8px_24px_rgba(0,0,0,0.06)] text-center">
          <div className="flex justify-center mb-4">
            <div className="h-12 w-12 bg-[#F4F4F5] border border-[#171717]/8 rounded-xl flex items-center justify-center text-[#525252]">
              <Lock className="w-5 h-5" strokeWidth={1.5} />
            </div>
          </div>
          <h1 className="text-xl font-medium text-[#171717] mb-2 font-heading">Rangaroo Admin Portal</h1>
          <p className="text-[#525252] text-sm mb-6 leading-relaxed">
            Access to this portal requires an authenticated administrative account validated against <code className="text-xs bg-[#F4F4F5] px-1.5 py-0.5 rounded text-[#171717]">public.admin_users</code>.
          </p>
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="w-full h-11 bg-[#C85A32] hover:bg-[#B84B24] text-white rounded-lg font-medium text-sm transition-colors duration-150 cursor-pointer flex items-center justify-center gap-2"
            >
              <LogIn className="w-4 h-4" strokeWidth={1.5} />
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
                className="w-full h-10 bg-[#F4F4F5] hover:bg-[#E4E4E7] text-[#171717] rounded-lg text-xs font-medium transition-colors duration-150 cursor-pointer"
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
    <div className="min-h-screen bg-[#FAFAFA] flex flex-col md:flex-row font-body text-[#171717] antialiased selection:bg-[#C85A32]/15 selection:text-[#171717]">
      <AdminSidebar
        isMobileOpen={isMobileMenuOpen}
        onMobileClose={() => setIsMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        <AdminHeader
          onOpenCommandMenu={() => setIsCommandMenuOpen(true)}
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
        />

        <AdminCommandMenu
          isOpen={isCommandMenuOpen}
          onClose={() => setIsCommandMenuOpen(false)}
        />

        <main className="flex-1 p-6 lg:p-8 bg-[#FAFAFA] overflow-x-hidden">
          <div className="max-w-[1440px] mx-auto">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
