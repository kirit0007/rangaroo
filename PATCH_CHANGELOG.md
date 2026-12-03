# Rangaroo Store — Audit Remediation Changelog

All P0, P1, P2, and P3 findings from the codebase audit have been patched in this bundle.

## New Files Added
- `lib/security/validators.ts` — Shared identifier validation, CSV formula neutralization, JSON-LD `<` escaping, HTML/email header escaping, timing-safe comparison, and fail-closed guest tracking HMAC secret helper.
- `lib/admin/adminTypes.ts` — Restored TypeScript interfaces (`AdminUser`, `Campaign`, `CustomerProfile`, `InventoryMovement`, `ShippingRule`, `CourierConfig`) required by 5 admin UI pages.
- `supabase/migrations/20261203000001_security_and_checkout_hardening.sql` — Idempotent SQL migration hardening `has_admin_permission`, revoking `authenticated` INSERT on `admin_audit_logs`, fixing `confirm_order_payment` canonical `v_order.id` locking / case-insensitive `PAID` / stock floor, and fixing the `check_rate_limit` `ON CONFLICT` race.
- `app/api/contact/route.ts` — Real contact form submission endpoint with validation, HTML escaping, and Brevo dispatch.

## Key Patched Files
- **P0 Security & Auth**: `lib/admin/adminAuth.ts`, `lib/admin/useAdminSession.ts`, `app/admin/layout.tsx`, `app/api/admin/session/route.ts`, `proxy.ts`, `.env.example` (`.env.local` removed), `app/api/razorpay/create-order/route.ts` (410 Gone), `app/api/cron/reconcile-payments/route.ts`, `app/api/products/route.ts`, `app/api/coupons/route.ts`, `app/api/upload/route.ts`, and all 9 PostgREST `.or()` routes.
- **P0/P1 Checkout & Payments**: `lib/services/reconciliationWorker.ts`, `vercel.json`, `lib/auth/serverAuth.ts`, `app/api/checkout/route.ts`, `app/api/razorpay/verify-payment/route.ts`, `app/api/orders/route.ts`, `app/api/orders/track/route.ts`, `app/checkout/page.tsx`, `lib/email.ts`.
- **P1/P2 Admin & Storefront**: `app/api/settings/route.ts`, `app/api/admin/settings/route.ts`, `app/api/admin/dashboard/route.ts`, `app/api/admin/analytics/route.ts`, `app/api/admin/audit-logs/route.ts`, `app/api/admin/staff/route.ts`, `app/api/admin/staff/[id]/route.ts`, `app/api/admin/campaigns/route.ts`, `app/api/admin/campaigns/[id]/route.ts`, `app/api/admin/orders/[id]/route.ts`, `app/api/admin/shipping/route.ts`, `app/admin/customers/page.tsx`, `next.config.ts`, `store/authStore.ts`, `store/cartStore.ts`, `app/auth/callback/page.tsx`, `app/contact/page.tsx`, `components/auth/AuthModal.tsx`, `app/profile/page.tsx`, `components/cart/CartDrawer.tsx`, `data/products.ts`, `app/products/ProductsClient.tsx`, `app/products/[slug]/ProductClient.tsx`, `components/layout/Navbar.tsx`, `components/storefront/VerifiedReviews.tsx`, `app/page.tsx`, `app/globals.css`, `app/products/page.tsx`, `app/sitemap.ts`, `app/products/[slug]/page.tsx`, `app/collections/[slug]/page.tsx`, `app/faq/page.tsx`, `app/layout.tsx`, `lib/supabase/server.ts`.

## Required Manual Deployment Steps
1. Rotate all exposed credentials from the old `.env.local` (`RAZORPAY_KEY_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, `BREVO_API_KEY`, `VERCEL_OIDC_TOKEN`).
2. Set `CRON_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, and `GUEST_TRACKING_HMAC_SECRET_V1` (32+ random bytes each) in Vercel Environment Variables.
3. Apply `supabase/migrations/20261203000001_security_and_checkout_hardening.sql` to your Supabase database.
4. Keep your existing local `tsconfig.json`, `app/robots.ts`, and `store/wishlistStore.ts` (those 3 files failed RAR5 extraction from the upload and are excluded from this zip so your local copies are not overwritten).
