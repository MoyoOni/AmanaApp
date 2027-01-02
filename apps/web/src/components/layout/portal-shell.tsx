'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { Menu } from 'lucide-react';
import { UpdatesLink } from '@/components/updates/updates-link';
import { Sidebar, type NavItem } from './sidebar';

interface PortalShellProps {
  navItems: NavItem[];
  // Names the area on a phone, where the sidebar is hidden
  title: string;
  children: ReactNode;
}

// The page frame for vendors and staff. Below laptop size the sidebar opens from a menu button.
export function PortalShell({ navItems, title, children }: PortalShellProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    if (!isMenuOpen) return;
    const close = () => setIsMenuOpen(false);
    const onKeyDown = (event: KeyboardEvent) => event.key === 'Escape' && close();
    // On a wide screen the sidebar is always visible, so an open menu would leave the page blocked
    const laptop = window.matchMedia('(min-width: 1024px)');
    document.addEventListener('keydown', onKeyDown);
    laptop.addEventListener('change', close);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      laptop.removeEventListener('change', close);
    };
  }, [isMenuOpen]);

  return (
    <div className="flex h-screen bg-surface">
      <Sidebar navItems={navItems} isOpen={isMenuOpen} onClose={() => setIsMenuOpen(false)} />

      <div className="flex flex-col flex-1 overflow-hidden lg:pl-60" inert={isMenuOpen}>
        <div className="flex h-16 shrink-0 items-center gap-2 bg-primary px-4 text-white lg:hidden">
          <button
            type="button"
            onClick={() => setIsMenuOpen(true)}
            aria-label="Open menu"
            className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-white/10"
          >
            <Menu className="h-6 w-6" aria-hidden="true" />
          </button>
          <p className="flex-1 font-display text-2xl font-extrabold">{title}</p>
          <UpdatesLink isBell />
        </div>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 bg-surface">
          <div className="max-w-7xl mx-auto">{children}</div>
        </main>
      </div>
    </div>
  );
}
