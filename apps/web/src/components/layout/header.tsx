'use client';

import Link from 'next/link';
import { Button } from '@amana/ui';

interface HeaderProps {
  title: string;
  subtitle?: string;
  // Pages inside the portals have their own main heading
  isPageHeading?: boolean;
  onMenuClick?: () => void;
  action?: {
    label: string;
    href: string;
  };
}

export function Header({ title, subtitle, isPageHeading = true, onMenuClick, action }: HeaderProps) {
  const Title = isPageHeading ? 'h1' : 'p';

  return (
    <header className="h-16 bg-white border-b border-[#e2e5ea] flex items-center justify-between px-6 sticky top-0 z-20">
      <div className="flex items-center gap-3 min-w-0">
        {onMenuClick && (
          <button
            type="button"
            onClick={onMenuClick}
            aria-label="Open menu"
            className="lg:hidden -ml-2 w-11 h-11 flex items-center justify-center rounded-lg text-[#0F4C75] hover:bg-gray-100 flex-shrink-0"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
        )}
        <div className="min-w-0">
          <Title className="text-lg font-semibold text-[#1a1a2e]">{title}</Title>
          {subtitle && <p className="text-sm text-gray-500 truncate">{subtitle}</p>}
        </div>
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