'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { cn } from '@amana/ui';

import { UpdatesLink } from '@/components/updates/updates-link';
import { LinkButton } from '@/components/ui/link-button';
import { useAuthStore } from '@/store/auth';

interface BuyerPageProps {
  title: string;
  intro?: ReactNode;
  back?: { label: string; href: string };
  action?: { label: string; href: string };
  // The home page asks its question in larger letters
  isHome?: boolean;
  children: ReactNode;
}

// The frame of every buyer page. The sidebar and login check come from the route's layout.tsx
export function BuyerPage({ title, intro, back, action, isHome = false, children }: BuyerPageProps) {
  const user = useAuthStore((state) => state.user);

  return (
    <>
      <header className="bg-primary text-white">
        <div className="mx-auto max-w-5xl px-5 pb-6 pt-4 lg:px-10 lg:pb-10 lg:pt-10">
          <div className="mb-5 flex items-center justify-between gap-4 lg:hidden">
            <span className="font-display text-[1.75rem] font-extrabold uppercase leading-none">Amana</span>
            <div className="flex min-w-0 items-center gap-2">
              <span className="truncate text-sm text-white/85">{user?.name}</span>
              <UpdatesLink isBell />
            </div>
          </div>
          {back && (
            <Link href={back.href} className="mb-1 inline-flex min-h-11 items-center gap-2 text-white/85 hover:text-white hover:underline">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              {back.label}
            </Link>
          )}
          <div className={cn('flex flex-col gap-5', isHome ? 'lg:flex-row lg:items-end lg:justify-between' : 'sm:flex-row sm:items-end sm:justify-between')}>
            <div className="min-w-0">
              <h1
                className={cn(
                  'break-words font-extrabold',
                  isHome ? 'max-w-[13ch] text-[3.125rem] lg:max-w-[16ch] lg:text-7xl' : 'text-4xl lg:text-5xl',
                  // After the sizes, which would otherwise set their own line height
                  'leading-[0.95] lg:leading-[0.95]',
                )}
              >
                {title}
              </h1>
              {intro && <div className="mt-3 max-w-[60ch] text-white/90">{intro}</div>}
            </div>
            {action && (
              <LinkButton
                href={action.href}
                variant="accent"
                className={cn('shrink-0 font-display text-[1.4rem] font-bold', isHome ? 'min-h-13 lg:px-10' : 'min-h-12')}
              >
                {action.label}
              </LinkButton>
            )}
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-5xl space-y-6 px-3.5 py-4 lg:px-10 lg:py-8">{children}</div>
    </>
  );
}
