import type { ReactNode } from 'react';

import { Header } from './header';

interface DashboardLayoutProps {
  title: string;
  children: ReactNode;
}

// The sidebar and login check come from the route's layout.tsx
export function DashboardLayout({ title, children }: DashboardLayoutProps) {
  return (
    <>
      <Header title={title} />
      <main className="p-6">{children}</main>
    </>
  );
}
