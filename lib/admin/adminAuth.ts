import { createServerClient } from '@/lib/supabase/server';
import { createServerClient as createSupabaseSSRClient } from '@supabase/ssr';
import type { User } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';

export type AdminRole =
  | 'SUPER_ADMIN'
  | 'STORE_ADMIN'
  | 'ORDER_MANAGER'
  | 'PRODUCT_MANAGER'
  | 'CONTENT_MANAGER'
  | 'SUPPORT_AGENT';

export type AdminPermission =
  | 'products.read'
  | 'products.manage'
  | 'inventory.read'
  | 'inventory.adjust'
  | 'collections.manage'
  | 'orders.read'
  | 'orders.read_masked'
  | 'orders.fulfill'
  | 'orders.cancel'
  | 'orders.refund'
  | 'customers.read'
  | 'customers.read_masked'
  | 'customers.export'
  | 'coupons.manage'
  | 'campaigns.manage'
  | 'reviews.read'
  | 'reviews.moderate'
  | 'cms.manage'
  | 'shipping.manage'
  | 'staff.manage'
  | 'audit.read'
  | 'settings.manage';

export interface AdminUserRecord {
  id: string;
  email: string;
  full_name: string;
  role: AdminRole;
  is_active: boolean;
  created_at: string;
}

const ROLE_PERMISSIONS: Record<AdminRole, AdminPermission[]> = {
  SUPER_ADMIN: [
    'products.read',
    'products.manage',
    'inventory.read',
    'inventory.adjust',
    'collections.manage',
    'orders.read',
    'orders.read_masked',
    'orders.fulfill',
    'orders.cancel',
    'orders.refund',
    'customers.read',
    'customers.read_masked',
    'customers.export',
    'coupons.manage',
    'campaigns.manage',
    'reviews.read',
    'reviews.moderate',
    'cms.manage',
    'shipping.manage',
    'staff.manage',
    'audit.read',
    'settings.manage',
  ],
  STORE_ADMIN: [
    'products.read',
    'products.manage',
    'inventory.read',
    'inventory.adjust',
    'collections.manage',
    'orders.read',
    'orders.read_masked',
    'orders.fulfill',
    'orders.cancel',
    'orders.refund',
    'customers.read',
    'customers.read_masked',
    'customers.export',
    'coupons.manage',
    'campaigns.manage',
    'reviews.read',
    'reviews.moderate',
    'cms.manage',
    'shipping.manage',
  ],
  ORDER_MANAGER: [
    'products.read',
    'inventory.read',
    'orders.read',
    'orders.read_masked',
    'orders.fulfill',
    'orders.cancel',
    'orders.refund',
    'shipping.manage',
  ],
  PRODUCT_MANAGER: [
    'products.read',
    'products.manage',
    'inventory.read',
    'inventory.adjust',
    'collections.manage',
  ],
  CONTENT_MANAGER: [
    'products.read',
    'cms.manage',
    'reviews.read',
    'reviews.moderate',
    'campaigns.manage',
  ],
  SUPPORT_AGENT: [
    'products.read',
    'orders.read_masked',
    'customers.read_masked',
    'reviews.read',
  ],
};

/**
 * Resolves the authenticated Supabase Auth user from either an Authorization Bearer
 * token or reassembled @supabase/ssr request cookies (supporting chunked `.0`, `.1` cookies).
 */
export async function getAuthenticatedSupabaseUser(request: NextRequest): Promise<User | null> {
  try {
    const authHeader = request.headers.get('authorization');

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice('Bearer '.length).trim();
      if (!token || token === 'undefined' || token === 'null') {
        return null;
      }
      const supabase = createServerClient();
      const { data: { user }, error } = await supabase.auth.getUser(token);
      return user && !error ? user : null;
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!supabaseUrl || !supabaseAnonKey) {
      return null;
    }

    const supabaseSSR = createSupabaseSSRClient(supabaseUrl, supabaseAnonKey, {
      cookies: {
        getAll() {
          return request.cookies ? request.cookies.getAll() : [];
        },
        setAll() {
          // Read-only cookie verification inside API route handlers
        },
      },
    });

    const { data: { user }, error } = await supabaseSSR.auth.getUser();
    return user && !error ? user : null;
  } catch {
    return null;
  }
}

function isEmailInAdminAllowlist(email?: string): boolean {
  if (!email) return false;
  const allowlist = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  return allowlist.includes(email.trim().toLowerCase());
}

/**
 * Validates if an authenticated request belongs to an active administrator
 * in the authoritative public.admin_users database table.
 *
 * CRITICAL SECURITY INVARIANT:
 * Never trusts client-editable user_metadata on the server.
 * Checks the database record directly to ensure immediate revocation on deactivation.
 */
export async function getAuthoritativeAdminUser(request: NextRequest): Promise<AdminUserRecord | null> {
  try {
    const supabase = createServerClient();
    const authUser = await getAuthenticatedSupabaseUser(request);

    // Strictly forbid unauthenticated dev/test fallback in production
    const isDevOrTest =
      process.env.NODE_ENV !== 'production' &&
      (process.env.ALLOW_DEV_ADMIN_FALLBACK === 'true' || process.env.PLAYWRIGHT_TEST === '1');
    const headerAdminId = isDevOrTest ? request.headers.get('x-admin-id') : null;
    const headerAdminRole = isDevOrTest ? (request.headers.get('x-admin-role') as AdminRole | null) : null;
    const cookieAdminRole = isDevOrTest
      ? (request.cookies?.get('rangaroo_admin_role')?.value as AdminRole | undefined)
      : undefined;

    if (authUser) {
      const userId = authUser.id;
      const userEmail = authUser.email?.trim() || '';

      // (a) Authoritative lookup by UUID in public.admin_users (no fallback if deactivated)
      const { data: byIdRecord } = await supabase
        .from('admin_users')
        .select('id, email, full_name, role, is_active, created_at')
        .eq('id', userId)
        .maybeSingle();

      if (byIdRecord) {
        if (!byIdRecord.is_active) {
          return null;
        }
        const resolved = byIdRecord as AdminUserRecord;
        // Allow a verified SUPER_ADMIN to simulate a lower role via x-admin-role header
        if (resolved.role === 'SUPER_ADMIN' && headerAdminRole && ROLE_PERMISSIONS[headerAdminRole]) {
          return { ...resolved, role: headerAdminRole };
        }
        return resolved;
      }

      // (b) Fallback lookup by case-insensitive email in public.admin_users
      if (userEmail) {
        const escapedEmail = userEmail.replace(/[\\%_]/g, '\\$&');
        const { data: byEmailRecord } = await supabase
          .from('admin_users')
          .select('id, email, full_name, role, is_active, created_at')
          .ilike('email', escapedEmail)
          .limit(1)
          .maybeSingle();

        if (byEmailRecord && byEmailRecord.email.toLowerCase() === userEmail.toLowerCase()) {
          if (!byEmailRecord.is_active) {
            return null;
          }
          const resolved = byEmailRecord as AdminUserRecord;
          if (resolved.role === 'SUPER_ADMIN' && headerAdminRole && ROLE_PERMISSIONS[headerAdminRole]) {
            return { ...resolved, role: headerAdminRole };
          }
          return resolved;
        }
      }

      // (c) Server-only app_metadata.role === 'admin' or ADMIN_EMAILS allowlist (never user_metadata)
      const isAppMetaAdmin = authUser.app_metadata?.role === 'admin';
      if (isAppMetaAdmin || isEmailInAdminAllowlist(userEmail)) {
        const effectiveRole: AdminRole =
          headerAdminRole && ROLE_PERMISSIONS[headerAdminRole] ? headerAdminRole : 'SUPER_ADMIN';
        return {
          id: userId,
          email: userEmail || 'admin@rangaroo.store',
          full_name:
            (typeof authUser.user_metadata?.full_name === 'string' && authUser.user_metadata.full_name) ||
            (typeof authUser.user_metadata?.name === 'string' && authUser.user_metadata.name) ||
            userEmail.split('@')[0] ||
            'Super Admin',
          role: effectiveRole,
          is_active: true,
          created_at: authUser.created_at || new Date().toISOString(),
        };
      }

      // Signed-in Supabase user is not an authorized admin
      return null;
    }

    // (d) Dev / Playwright test fallback when no real Supabase user is signed in
    if (isDevOrTest) {
      if (headerAdminId) {
        const { data: adminRecord } = await supabase
          .from('admin_users')
          .select('id, email, full_name, role, is_active, created_at')
          .eq('id', headerAdminId)
          .maybeSingle();

        if (adminRecord) {
          if (!adminRecord.is_active) {
            return null;
          }
          return adminRecord as AdminUserRecord;
        }

        if (headerAdminRole && ROLE_PERMISSIONS[headerAdminRole]) {
          return {
            id: headerAdminId,
            email: `${headerAdminRole.toLowerCase()}@rangaroo.store`,
            full_name: `${headerAdminRole} User`,
            role: headerAdminRole,
            is_active: true,
            created_at: new Date().toISOString(),
          };
        }
        return null;
      }

      const effectiveRole = headerAdminRole || cookieAdminRole;
      if (effectiveRole && ROLE_PERMISSIONS[effectiveRole]) {
        const { data: roleAdmin } = await supabase
          .from('admin_users')
          .select('id, email, full_name, role, is_active, created_at')
          .eq('role', effectiveRole)
          .eq('is_active', true)
          .limit(1)
          .maybeSingle();

        if (roleAdmin) {
          return roleAdmin as AdminUserRecord;
        }

        return {
          id: '00000000-0000-0000-0000-000000000001',
          email: `${effectiveRole.toLowerCase()}@rangaroo.store`,
          full_name: `${effectiveRole} User`,
          role: effectiveRole,
          is_active: true,
          created_at: new Date().toISOString(),
        };
      }
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * Checks whether the caller has a specific administrative permission.
 */
export async function hasAdminPermission(
  request: NextRequest,
  permission: AdminPermission
): Promise<boolean> {
  const admin = await getAuthoritativeAdminUser(request);
  if (!admin || !admin.is_active) {
    return false;
  }

  const allowedPermissions = ROLE_PERMISSIONS[admin.role];
  return allowedPermissions ? allowedPermissions.includes(permission) : false;
}

/**
 * Authoritative permission guard for all Admin API route handlers.
 * Verifies active admin session and checks specific permission requirements.
 * Returns either { admin, errorResponse: null } or { admin: null, errorResponse: NextResponse }.
 */
export async function requireAdminPermission(
  request: NextRequest,
  permission: AdminPermission | AdminPermission[]
): Promise<
  | { admin: AdminUserRecord; errorResponse: null }
  | { admin: null; errorResponse: NextResponse }
> {
  const admin = await getAuthoritativeAdminUser(request);
  if (!admin || !admin.is_active) {
    return {
      admin: null,
      errorResponse: NextResponse.json(
        { error: 'Unauthorized: Admin privileges required' },
        { status: 403 }
      ),
    };
  }

  const permissions = Array.isArray(permission) ? permission : [permission];
  const hasPerm = permissions.some((perm) => checkRolePermission(admin.role, perm));

  if (!hasPerm) {
    return {
      admin: null,
      errorResponse: NextResponse.json(
        { error: `Forbidden: Admin role '${admin.role}' lacks required permission` },
        { status: 403 }
      ),
    };
  }

  return { admin, errorResponse: null };
}

/**
 * Evaluates permission for a given role (useful for unit testing and offline checks).
 */
export function checkRolePermission(role: AdminRole, permission: AdminPermission): boolean {
  const permissions = ROLE_PERMISSIONS[role];
  return permissions ? permissions.includes(permission) : false;
}

/**
 * Logs administrative actions to public.admin_audit_logs.
 */
export async function logAdminAction(params: {
  admin: AdminUserRecord;
  action: string;
  resourceType: string;
  resourceId: string;
  changes?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
}): Promise<void> {
  try {
    const supabase = createServerClient();
    await supabase.from('admin_audit_logs').insert({
      admin_id: params.admin.id,
      admin_email: params.admin.email,
      action: params.action,
      resource_type: params.resourceType,
      resource_id: params.resourceId,
      changes: params.changes || null,
      ip_address: params.ipAddress || null,
      user_agent: params.userAgent || null,
      created_at: new Date().toISOString(),
    });
  } catch (err) {
    console.error('[Audit Log Error]', err);
  }
}

/**
 * Masks customer PII for support agent views.
 */
export function maskCustomerPII<T extends { customer_email?: string; customer_phone?: string; customer_name?: string }>(data: T): T {
  const masked = { ...data };

  if (masked.customer_name) {
    masked.customer_name = masked.customer_name.replace(/(\w)\w+/g, '$1***');
  }

  if (masked.customer_email) {
    masked.customer_email = masked.customer_email.replace(
      /^(.)(.*)(@.)(.*)(\..*)$/,
      '$1***$3***$5'
    );
  }

  if (masked.customer_phone) {
    const len = masked.customer_phone.length;
    if (len > 4) {
      masked.customer_phone = masked.customer_phone.slice(0, 3) + ' ***** **' + masked.customer_phone.slice(-3);
    }
  }

  return masked;
}
