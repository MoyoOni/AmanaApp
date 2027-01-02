import type { NextConfig } from 'next';
// @ts-expect-error — next-pwa has no types
import withPWA from 'next-pwa';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@amana/core', '@amana/ui'],
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**.amazonaws.com' },
      { protocol: 'http', hostname: 'localhost' },
    ],
  },
  async headers() {
    return [
      {
        // E2: Enforce HTTPS via HSTS and add XSS protection (E34)
        source: '/(.*)',
        headers: [
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
          { key: 'X-XSS-Protection', value: '1; mode=block' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default withPWA({
  dest: 'public',
  // Done in providers.tsx
  register: false,
  skipWaiting: true,
  disable: process.env.NODE_ENV === 'development',
  // These open without a connection
  additionalManifestEntries: ['/requests/new', '/dashboard/requests'].map((url) => ({ url, revision: String(Date.now()) })),
  ignoreURLParametersMatching: [/^waiting$/, /^bundleId$/, /^addOns$/],
  buildExcludes: [/app-build-manifest\.json$/, /\/app\/(admin|vendor)\//],
  // Only pages, which hold no personal data. The default also keeps API answers, and would show them to
  // the next person who signs in on the same phone.
  runtimeCaching: [
    {
      urlPattern: ({ request, sameOrigin }: { request: Request; sameOrigin: boolean }) => sameOrigin && request.mode === 'navigate',
      handler: 'NetworkFirst',
      options: { cacheName: 'pages', expiration: { maxEntries: 32 } },
    },
  ],
})(nextConfig);
