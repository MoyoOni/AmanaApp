import { Toaster } from 'sonner';
import type { Metadata, Viewport } from 'next';
import { Barlow, Barlow_Condensed } from 'next/font/google';
import './globals.css';
import { Providers } from './providers';

// The naira sign is in latin-ext
const barlow = Barlow({ subsets: ['latin', 'latin-ext'], weight: ['400', '500', '600', '700'], variable: '--font-barlow' });
const barlowCondensed = Barlow_Condensed({
  subsets: ['latin', 'latin-ext'],
  weight: ['700', '800'],
  variable: '--font-barlow-condensed',
});

export const metadata: Metadata = {
  title: 'Amana – Trusted Procurement',
  description: 'Managed procurement marketplace for Nigerian businesses and institutions.',
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'Amana' },
};

export const viewport: Viewport = {
  themeColor: '#0D5140',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${barlow.variable} ${barlowCondensed.variable}`}>
      <head>
        {/* Next.js can stream metadata into the body, where Chrome ignores the manifest */}
        <link rel="manifest" href="/manifest.json" />
      </head>
      <body className="font-sans">
        <Providers>{children}</Providers>
        <Toaster richColors position="top-center" />
      </body>
    </html>
  );
}