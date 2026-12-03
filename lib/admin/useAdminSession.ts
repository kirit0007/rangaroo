'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { AdminRole, AdminPermission, checkRolePermission } from './adminAuth';
import { createClient } from '@/lib/supabase/client';

export interface AdminSessionUser {
  id: string;
  email: string;
  fullName: string;
  role: AdminRole;
  isActive: boolean;
}

export interface UnverifiedAuthUser {
  id: string;
  email: string;
}

interface AdminSessionStore {
  user: AdminSessionUser | null;
  isLoading: boolean;
  activeRoleOverride: AdminRole | null;
  serverAuthError: string | null;
  unverifiedAuthUser: UnverifiedAuthUser | null;
  setUser: (user: AdminSessionUser | null) => void;
  setRoleOverride: (role: AdminRole | null) => void;
  fetchAdminSession: () => Promise<void>;
  hasPermission: (permission: AdminPermission) => boolean;
  effectiveRole: () => AdminRole;
  signOut: () => Promise<void>;
}

const DEFAULT_SUPER_ADMIN: AdminSessionUser = {
  id: '00000000-0000-0000-0000-000000000001',
  email: 'admin@rangaroo.store',
  fullName: 'Rangaroo Lead Admin',
  role: 'SUPER_ADMIN',
  isActive: true,
};

function syncAdminRoleCookie(role: AdminRole | null) {
  if (typeof window === 'undefined') return;
  try {
    if (role) {
      document.cookie = `rangaroo_admin_role=${role}; path=/; SameSite=Lax`;
    } else {
      document.cookie = 'rangaroo_admin_role=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
      if (window.location?.hostname) {
        document.cookie = `rangaroo_admin_role=; domain=${window.location.hostname}; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
      }
    }
  } catch {
    // Ignore cookie errors in restricted environments
  }
}

let sessionEpoch = 0;

/**
 * Returns authoritative auth headers for admin API calls.
 * Attaches Supabase Bearer token when a browser session exists, plus x-admin-role
 * when an RBAC role simulation override is active.
 */
export async function getAdminAuthHeaders(isJson: boolean = true): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  if (isJson) {
    headers['Content-Type'] = 'application/json';
  }

  try {
    const supabase = createClient();
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.access_token) {
      headers['Authorization'] = `Bearer ${session.access_token}`;
    }
  } catch {
    // Ignore client session errors
  }

  const activeRoleOverride = useAdminSession.getState().activeRoleOverride;
  if (activeRoleOverride) {
    headers['x-admin-role'] = activeRoleOverride;
  }

  return headers;
}

export const useAdminSession = create<AdminSessionStore>()(
  persist(
    (set, get) => ({
      user: null,
      isLoading: true,
      activeRoleOverride: null,
      serverAuthError: null,
      unverifiedAuthUser: null,

      setUser: (user) => {
        sessionEpoch += 1;
        if (process.env.NODE_ENV !== 'production' && user) {
          syncAdminRoleCookie(get().activeRoleOverride || user.role);
        } else {
          syncAdminRoleCookie(null);
        }
        set({
          user,
          serverAuthError: null,
          unverifiedAuthUser: null,
        });
      },

      setRoleOverride: (role) => {
        const current = get().user;
        if (!current || current.role !== 'SUPER_ADMIN') {
          set({ activeRoleOverride: null });
          return;
        }
        set({ activeRoleOverride: role });
      },

      effectiveRole: () => {
        const { user, activeRoleOverride } = get();
        if (!user || !user.isActive) return 'SUPPORT_AGENT';
        return user.role === 'SUPER_ADMIN' && activeRoleOverride ? activeRoleOverride : user.role;
      },

      hasPermission: (permission: AdminPermission) => {
        const { user } = get();
        if (!user || !user.isActive) return false;
        const role = get().effectiveRole();
        return checkRolePermission(role, permission);
      },

      fetchAdminSession: async () => {
        const startEpoch = sessionEpoch;
        set({ isLoading: true });
        try {
          let hasSupabaseSession = false;
          try {
            const supabase = createClient();
            const { data: { session } } = await supabase.auth.getSession();
            hasSupabaseSession = Boolean(session?.access_token);
          } catch {
            hasSupabaseSession = false;
          }

          const currentUser = get().user;
          const currentOverride = get().activeRoleOverride;

          // If explicitly signed out (user === null) with no Supabase session, do not resurrect via dev_test_fallback
          if (!hasSupabaseSession && !currentUser) {
            syncAdminRoleCookie(null);
            if (startEpoch === sessionEpoch) {
              set({
                user: null,
                activeRoleOverride: null,
                serverAuthError: null,
                unverifiedAuthUser: null,
                isLoading: false,
              });
            }
            return;
          }

          // Never auto-set privileged cookies in production
          if (process.env.NODE_ENV !== 'production' && !hasSupabaseSession && currentUser?.id === DEFAULT_SUPER_ADMIN.id) {
            syncAdminRoleCookie(currentOverride || currentUser.role);
          }

          const headers = await getAdminAuthHeaders(false);
          const res = await fetch('/api/admin/session', {
            headers,
            cache: 'no-store',
          });

          if (startEpoch !== sessionEpoch) {
            return;
          }

          if (!res.ok) {
            set({ isLoading: false });
            return;
          }

          const data = await res.json();
          if (startEpoch !== sessionEpoch) {
            return;
          }

          if (data.authorized && data.admin) {
            if (data.reason === 'dev_test_fallback' && !get().user) {
              syncAdminRoleCookie(null);
              set({
                user: null,
                activeRoleOverride: null,
                serverAuthError: null,
                unverifiedAuthUser: null,
                isLoading: false,
              });
              return;
            }

            const resolvedAdmin: AdminSessionUser = {
              id: data.admin.id,
              email: data.admin.email,
              fullName: data.admin.fullName || data.admin.full_name || 'Admin User',
              role: data.admin.role as AdminRole,
              isActive: data.admin.isActive ?? data.admin.is_active ?? true,
            };

            if (!hasSupabaseSession) {
              syncAdminRoleCookie(currentOverride || resolvedAdmin.role);
            }

            set({
              user: resolvedAdmin,
              serverAuthError: null,
              unverifiedAuthUser: null,
              isLoading: false,
            });
            return;
          }

          // Server rejected authorization
          syncAdminRoleCookie(null);

          if (data.reason === 'deactivated' && data.authUser) {
            set({
              user: {
                id: data.authUser.id,
                email: data.authUser.email || '',
                fullName: data.authUser.email || 'Admin User',
                role: 'SUPPORT_AGENT',
                isActive: false,
              },
              activeRoleOverride: null,
              serverAuthError: 'Your administrator account has been deactivated in public.admin_users.',
              unverifiedAuthUser: data.authUser,
              isLoading: false,
            });
            return;
          }

          if (data.authUser) {
            set({
              user: null,
              activeRoleOverride: null,
              serverAuthError: `Signed in as ${data.authUser.email || data.authUser.id}, but this account is not registered as an active administrator in public.admin_users.`,
              unverifiedAuthUser: data.authUser,
              isLoading: false,
            });
            return;
          }

          set({
            user: null,
            activeRoleOverride: null,
            serverAuthError: null,
            unverifiedAuthUser: null,
            isLoading: false,
          });
        } catch {
          if (startEpoch === sessionEpoch) {
            set({ isLoading: false });
          }
        }
      },

      signOut: async () => {
        sessionEpoch += 1;
        syncAdminRoleCookie(null);
        if (typeof window !== 'undefined') {
          document.cookie = 'rangaroo_user=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
          if (window.location?.hostname) {
            document.cookie = `rangaroo_user=; domain=${window.location.hostname}; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
          }
          try {
            window.localStorage.removeItem('rangaroo-admin-session');
          } catch {
            // Ignore storage errors
          }
        }
        set({
          user: null,
          activeRoleOverride: null,
          serverAuthError: null,
          unverifiedAuthUser: null,
          isLoading: false,
        });

        try {
          const supabase = createClient();
          await supabase.auth.signOut();
        } catch (e) {
          console.error('Error during admin sign out:', e);
        }
      },
    }),
    {
      name: 'rangaroo-admin-session',
      partialize: (state) => ({
        user: state.user,
        activeRoleOverride: state.activeRoleOverride,
      }),
    }
  )
);
