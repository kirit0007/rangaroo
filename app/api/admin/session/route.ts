import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import {
  getAuthenticatedSupabaseUser,
  getAuthoritativeAdminUser,
} from '@/lib/admin/adminAuth';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
  Pragma: 'no-cache',
  Expires: '0',
};

export async function GET(request: NextRequest) {
  try {
    const [authUser, admin] = await Promise.all([
      getAuthenticatedSupabaseUser(request),
      getAuthoritativeAdminUser(request),
    ]);

    const authUserPayload = authUser
      ? { id: authUser.id, email: authUser.email || '' }
      : null;

    const isProd = process.env.NODE_ENV === 'production';
    if (admin && admin.is_active && (!isProd || Boolean(authUser))) {
      return NextResponse.json(
        {
          authorized: true,
          admin: {
            id: admin.id,
            email: admin.email,
            fullName: admin.full_name,
            full_name: admin.full_name,
            role: admin.role,
            isActive: admin.is_active,
            is_active: admin.is_active,
            created_at: admin.created_at,
          },
          authUser: authUserPayload,
          reason: authUser ? 'authenticated_admin' : 'dev_test_fallback',
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    let reason = 'unauthenticated';
    if (authUser) {
      reason = 'not_in_admin_users';
      try {
        const supabase = createServerClient();
        const { data: byId } = await supabase
          .from('admin_users')
          .select('is_active')
          .eq('id', authUser.id)
          .maybeSingle();

        if (byId && !byId.is_active) {
          reason = 'deactivated';
        } else if (authUser.email) {
          const escapedEmail = authUser.email.trim().replace(/[\\%_]/g, '\\$&');
          const { data: byEmail } = await supabase
            .from('admin_users')
            .select('email, is_active')
            .ilike('email', escapedEmail)
            .limit(1)
            .maybeSingle();
          if (
            byEmail &&
            byEmail.email.toLowerCase() === authUser.email.trim().toLowerCase() &&
            !byEmail.is_active
          ) {
            reason = 'deactivated';
          }
        }
      } catch {
        // Keep not_in_admin_users reason if DB lookup fails
      }
    }

    return NextResponse.json(
      {
        authorized: false,
        admin: null,
        authUser: authUserPayload,
        reason,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Session check failed';
    return NextResponse.json(
      {
        authorized: false,
        admin: null,
        authUser: null,
        reason: 'error',
        error: message,
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
