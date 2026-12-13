import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== 'production';

const securityHeaders = [
  { key: 'X-DNS-Prefetch-Control', value: 'on' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      `script-src 'self' ${isDev ? "'unsafe-eval'" : ''} 'unsafe-inline' https://checkout.razorpay.com https://api.razorpay.com https://*.razorpay.com`.replace(/\s+/g, ' '),
      "frame-src 'self' https://checkout.razorpay.com https://api.razorpay.com https://*.razorpay.com",
      "child-src 'self' https://checkout.razorpay.com https://*.razorpay.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      "img-src 'self' data: blob: https://*.supabase.co https://images.unsplash.com",
      "connect-src 'self' https://*.supabase.co https://api.postalpincode.in https://lumberjack.razorpay.com https://api.razorpay.com https://*.razorpay.com",
      "object-src 'none'",
      "base-uri 'self'",
      "frame-ancestors 'self'",
      "form-action 'self'",
      "upgrade-insecure-requests",
    ].join('; '),
  },
];

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.supabase.co',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
    ],
  },
  async redirects() {
    return [
      // Trademark rename redirects (301)
      {
        source: '/products/creative-harry-potter-paint-kit',
        destination: '/products/creative-wizarding-magic-paint-kit',
        statusCode: 301,
      },
      {
        source: '/products/signature-harry-potter-collection',
        destination: '/products/signature-wizarding-magic-collection',
        statusCode: 301,
      },
      // Legacy indexed routes (301)
      { source: '/bulk-orders', destination: '/contact', statusCode: 301 },
      { source: '/policies', destination: '/shipping-policy', statusCode: 301 },
      { source: '/product/:slug', destination: '/products/:slug', statusCode: 301 },
      { source: '/track-order', destination: '/track', statusCode: 301 },
      { source: '/cart', destination: '/checkout', statusCode: 301 },
      // Duplicate short collection slugs → canonical full slugs (301)
      { source: '/collections/dinosaur', destination: '/collections/dinosaur-collection', statusCode: 301 },
      { source: '/collections/space', destination: '/collections/space-collection', statusCode: 301 },
      { source: '/collections/vehicle', destination: '/collections/vehicle-collection', statusCode: 301 },
      { source: '/collections/animal', destination: '/collections/animal-collection', statusCode: 301 },
      { source: '/collections/food', destination: '/collections/food-collection', statusCode: 301 },
      { source: '/collections/cartoon', destination: '/collections/cartoon-collection', statusCode: 301 },
      { source: '/collections/princess', destination: '/collections/princess-collection', statusCode: 301 },
      { source: '/collections/wizarding-magic', destination: '/collections/wizarding-magic-collection', statusCode: 301 },
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: securityHeaders,
      },
      {
        source: '/mascot/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
      {
        source: '/logo.webp',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
      {
        source: '/logo.png',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
      {
        source: '/og-image.jpg',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
      {
        source: '/rangoo.png',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
    ];
  },
};

export default nextConfig;
