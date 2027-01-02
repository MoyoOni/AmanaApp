import { Toaster } from 'sonner';
import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { Providers } from './providers';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Amana – Trusted Procurement',
  description: 'Managed procurement marketplace for Nigerian businesses and institutions.',
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'Amana' },
};

export const viewport: Viewport = {
  themeColor: '#0F4C75',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        {/* Next.js can stream metadata into the body, where Chrome ignores the manifest */}
        <link rel="manifest" href="/manifest.json" />
      </head>
      <body className={inter.className}>
        <Providers>{children}</Providers>
        <Toaster richColors position="top-center" />
      </body>
    </html>
  );
}