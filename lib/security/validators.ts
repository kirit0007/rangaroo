import crypto from 'crypto';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SAFE_CODE_RE = /^#?[A-Za-z0-9_-]{1,100}$/;

export function validateIdentifier(raw: string): { valid: boolean; value: string; isUuid: boolean } {
  const value = String(raw || '').trim();
  if (UUID_RE.test(value)) return { valid: true, value, isUuid: true };
  if (SAFE_CODE_RE.test(value)) return { valid: true, value, isUuid: false };
  return { valid: false, value: '', isUuid: false };
}

export function safeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case '&': return '&amp;';
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '"': return '&quot;';
      case "'": return '&#39;';
      default: return ch;
    }
  });
}

export function sanitizeEmailHeader(value: unknown): string {
  return String(value ?? '').replace(/[\r\n]+/g, ' ').trim();
}

export const PRIMARY_GUEST_TRACKING_KEY_VERSION =
  (process.env.GUEST_TRACKING_PRIMARY_KEY_VERSION || 'v1').trim().toLowerCase();

export function getGuestTrackingHmacSecret(version: string = PRIMARY_GUEST_TRACKING_KEY_VERSION): string {
  const upper = version.trim().toUpperCase();
  const secret =
    process.env[`GUEST_TRACKING_HMAC_SECRET_${upper}`] ||
    process.env.GUEST_TRACKING_HMAC_SECRET;
  if (secret && secret.trim().length >= 16) {
    return secret.trim();
  }
  if (process.env.NODE_ENV !== 'production') {
    return 'rangaroo-local-dev-only-hmac-secret-do-not-use-in-prod';
  }
  throw new Error(`Missing required GUEST_TRACKING_HMAC_SECRET_${upper} in production`);
}

export function timingSafeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
