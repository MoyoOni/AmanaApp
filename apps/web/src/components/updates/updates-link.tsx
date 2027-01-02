'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell } from 'lucide-react';
import { cn } from '@amana/ui';
import { roleHome } from '@/lib/role-home';
import { useUnreadCount } from '@/lib/updates-api';
import { useAuthStore } from '@/store/auth';

const updatesPage = (role: string) => `${roleHome(role).replace(/^(\/\w+)\/dashboard$/, '$1')}/updates`;

// In the sidebar with its name, and as a bell at the top of the page on a phone
export function UpdatesLink({ isBell = false, onClick }: { isBell?: boolean; onClick?: () => void }) {
  const user = useAuthStore((state) => state.user);
  const pathname = usePathname();
  const unread = useUnreadCount();
  if (!user) return null;

  const href = updatesPage(user.role);
  const isActive = pathname === href;
  const count = unread > 0 && (
    <span className="min-w-5 rounded bg-signal px-1 text-center text-xs font-bold leading-5 text-white" aria-hidden="true">
      {unread > 99 ? '99+' : unread}
    </span>
  );

  return (
    <Link
      href={href}
      onClick={onClick}
      aria-label={unread > 0 ? `Updates, ${unread} new` : 'Updates'}
      aria-current={isActive ? 'page' : undefined}
      className={
        isBell
          ? 'relative flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-white hover:bg-white/10'
          : cn(
              'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
              isActive ? 'bg-accent text-text' : 'text-white/85 hover:bg-white/10 hover:text-white',
            )
      }
    >
      <Bell className={isBell ? 'h-6 w-6' : 'h-5 w-5'} aria-hidden="true" />
      {isBell ? <span className="absolute right-0 top-0.5 flex">{count}</span> : <span className="flex flex-1 items-center justify-between">Updates{count}</span>}
    </Link>
  );
}
