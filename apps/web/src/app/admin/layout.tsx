'use client';

import { ReactNode, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Sidebar } from '@/components/layout/sidebar';
import { Header } from '@/components/layout/header';
import { useAuthStore } from '@/store/auth';
import { UserRole } from '@amana/core';

const adminNavItems = [
  { name: 'Dashboard', href: '/admin/dashboard' },
  { name: 'Requests', href: '/admin/requests' },
  { name: 'Quotes', href: '/admin/quotes' },
  { name: 'Vendors', href: '/admin/vendors' },
  { name: 'Orders', href: '/admin/orders' },
  { name: 'Bundles', href: '/admin/bundles' },
  { name: 'Logistics', href: '/admin/logistics' },
  { name: 'Finance', href: '/admin/finance' },
  { name: 'Disputes', href: '/admin/disputes' },
  { name: 'Reports', href: '/admin/reports' },
];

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
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <Sidebar navItems={adminNavItems.map(item => ({
        href: item.href,
        label: item.name,
        icon: (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
          </svg>
        )
      }))} />
      
      {/* Main Content */}
      <div className="flex flex-col flex-1 overflow-hidden lg:pl-60">
        {/* Header */}
        <Header 
          title="Admin Command Center" 
          subtitle="Manage requests, vendors, quotes and orders"
        />
        
        {/* Page Content */}
        <main className="flex-1 overflow-y-auto p-6 bg-gray-50">
          <div className="max-w-7xl mx-auto">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

export default AdminLayout;