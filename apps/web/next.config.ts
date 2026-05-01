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
};

export default withPWA({
  dest: 'public',
  register: true,
  skipWaiting: true,
  disable: process.env.NODE_ENV === 'development',
})(nextConfig);
