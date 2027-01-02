'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { ClipboardList, FileText, House, ShoppingBag, Truck, User } from 'lucide-react';
import { PortalShell } from '@/components/layout/portal-shell';
import { useAuthStore } from '@/store/auth';
import { UserRole } from '@amana/core';

const vendorNavItems = [
  { label: 'Home', href: '/vendor/dashboard', icon: <House className="w-5 h-5" /> },
  { label: 'Requests', href: '/vendor/requests', icon: <ClipboardList className="w-5 h-5" /> },
  { label: 'Quotes', href: '/vendor/quotes', icon: <FileText className="w-5 h-5" /> },
  { label: 'Orders', href: '/vendor/orders', icon: <ShoppingBag className="w-5 h-5" /> },
  { label: 'Logistics', href: '/vendor/logistics', icon: <Truck className="w-5 h-5" /> },
  { label: 'Profile', href: '/vendor/profile', icon: <User className="w-5 h-5" /> },
];

export function VendorLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isHydrated, isAuthenticated } = useAuthStore();
  const isVendor = user?.role === UserRole.VENDOR;
  // After a reload the user is still being fetched, so their role is not known yet
  const isRoleKnown = isHydrated && (!isAuthenticated || user !== null);

  // Redirect non-vendor users away from vendor pages
  useEffect(() => {
    if (isHydrated && !isAuthenticated) {
      // Emails link straight to an order
      router.push(`/login?callbackUrl=${encodeURIComponent(pathname + window.location.search)}`);
    } else if (isRoleKnown && !isVendor) {
      router.push('/dashboard'); // Redirect to buyer dashboard if not vendor
    }
  }, [isVendor, isRoleKnown, isHydrated, isAuthenticated, pathname, router]);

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
      title="Amana vendors"
      navItems={vendorNavItems}
    >
      {children}
    </PortalShell>
  );
}

export default VendorLayout;