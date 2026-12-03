import { NextRequest } from 'next/server';
import { getAuthenticatedSupabaseUser, getAuthoritativeAdminUser } from '@/lib/admin/adminAuth';

export async function getAuthenticatedUser(request: NextRequest) {
  try {
    return await getAuthenticatedSupabaseUser(request);
  } catch {
    return null;
  }
}

/**
 * Authoritative check:
 * Validates strictly against public.admin_users table (never client-editable user_metadata).
 */
export async function isUserAdmin(request: NextRequest): Promise<boolean> {
  const admin = await getAuthoritativeAdminUser(request);
  return admin !== null && admin.is_active === true;
}
