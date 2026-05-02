'use client';

import Link from 'next/link';
import { Button } from '@amana/ui';

interface HeaderProps {
  title: string;
  subtitle?: string;
  action?: {
    label: string;
    href: string;
  };
}

export function Header({ title, subtitle, action }: HeaderProps) {
  return (
    <header className="h-16 bg-white border-b border-[#e2e5ea] flex items-center justify-between px-6 sticky top-0 z-20">
      <div>
        <h1 className="text-lg font-semibold text-[#1a1a2e]">{title}</h1>
        {subtitle && <p className="text-sm text-gray-500">{subtitle}</p>}
      </div>
      {action && (
        <Link href={action.href}>
          <Button variant="primary" size="sm">
            {action.label}
          </Button>
        </Link>
      )}
    </header>
  );
}