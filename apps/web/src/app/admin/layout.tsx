'use client';

import { ReactNode, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { PortalShell } from '@/components/layout/portal-shell';
import { useAuthStore } from '@/store/auth';
import { UserRole } from '@amana/core';

interface AdminLayoutProps {
  children: ReactNode;
}

export function AdminLayout({ children }: AdminLayoutProps) {
  const router = useRouter();
  const { user, isHydrated, isAuthenticated } = useAuthStore();
  const isAdmin = user?.role === UserRole.ADMIN || user?.role === UserRole.FINANCE;
  // After a reload the user is still being fetched, so their role is not known yet
  const isRoleKnown = isHydrated && (!isAuthenticated || user !== null);

  // Redirect non-admin users away from admin pages
  useEffect(() => {
    if (isRoleKnown && !isAdmin) {
      router.push('/dashboard'); // Redirect to buyer dashboard if not admin
    }
  }, [isAdmin, isRoleKnown, router]);

  // Show loading state while checking auth status
  if (!isRoleKnown || !isAdmin) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p>Loading...</p>
      </div>
    );
  }

  return (
    <PortalShell
      title="Amana staff"
      // The sidebar shows the staff menu from the role
      navItems={[]}
    >
      {children}
    </PortalShell>
  );
}

export default AdminLayout;