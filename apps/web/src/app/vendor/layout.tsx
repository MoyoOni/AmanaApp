'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { PortalShell } from '@/components/layout/portal-shell';
import { useAuthStore } from '@/store/auth';
import { UserRole } from '@amana/core';

const vendorNavItems = [
  { name: 'Dashboard', href: '/vendor/dashboard' },
  { name: 'Requests', href: '/vendor/requests' },
  { name: 'Quotes', href: '/vendor/quotes' },
  { name: 'Orders', href: '/vendor/orders' },
  { name: 'Logistics', href: '/vendor/logistics' },
];

export function VendorLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, isHydrated, isAuthenticated } = useAuthStore();
  const isVendor = user?.role === UserRole.VENDOR;
  // After a reload the user is still being fetched, so their role is not known yet
  const isRoleKnown = isHydrated && (!isAuthenticated || user !== null);

  // Redirect non-vendor users away from vendor pages
  useEffect(() => {
    if (isRoleKnown && !isVendor) {
      router.push('/dashboard'); // Redirect to buyer dashboard if not vendor
    }
  }, [isVendor, isRoleKnown, router]);

  // Show loading state while checking auth status
  if (!isRoleKnown || !isVendor) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p>Loading...</p>
      </div>
    );
  }

  return (
    <PortalShell
      title="Vendor Portal"
      subtitle="Manage quotes, orders, and performance"
      navItems={vendorNavItems.map(item => ({
        href: item.href,
        label: item.name,
        icon: (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
          </svg>
        )
      }))}
    >
      {children}
    </PortalShell>
  );
}

export default VendorLayout;