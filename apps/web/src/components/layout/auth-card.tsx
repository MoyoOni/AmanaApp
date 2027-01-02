import Link from 'next/link';
import type { ReactNode } from 'react';
import { Card } from '@/components/ui/card';

// The same frame as the sign-in page
export function AuthCard({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-primary p-4">
      <Link href="/" className="font-display text-4xl font-extrabold uppercase leading-none text-white">
        Amana
      </Link>
      <Card className="w-full max-w-md p-6 sm:p-8">
        <h1 className="text-4xl font-extrabold leading-none">{title}</h1>
        <p className="mb-6 mt-2 text-gray-600" role="status">
          {intro}
        </p>
        {children}
      </Card>
    </div>
  );
}
