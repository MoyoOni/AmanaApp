'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { Sidebar, type NavItem } from './sidebar';
import { Header } from './header';

interface PortalShellProps {
  navItems: NavItem[];
  title: string;
  subtitle: string;
  children: ReactNode;
}

// The page frame for vendors and staff. Below laptop size the sidebar opens from a menu button.
export function PortalShell({ navItems, title, subtitle, children }: PortalShellProps) {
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
    <div className="flex h-screen bg-gray-50">
      <Sidebar navItems={navItems} isOpen={isMenuOpen} onClose={() => setIsMenuOpen(false)} />

      <div className="flex flex-col flex-1 overflow-hidden lg:pl-60" inert={isMenuOpen}>
        <Header title={title} subtitle={subtitle} isPageHeading={false} onMenuClick={() => setIsMenuOpen(true)} />

        <main className="flex-1 overflow-y-auto p-6 bg-gray-50">
          <div className="max-w-7xl mx-auto">{children}</div>
        </main>
      </div>
    </div>
  );
}
