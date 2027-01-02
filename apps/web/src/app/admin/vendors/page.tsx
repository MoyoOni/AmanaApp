'use client';

import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { RequestStatusBadge } from '@/components/ui/status';
import { categoryLabel, readableCode } from '@/lib/status';
import { adminApi } from '@/lib/admin-api';
import { ProcurementCategory, VendorStatus, VendorTier } from '@amana/core';
import { LoadState } from '@/components/ui/load-state';
import { Pager } from '@/components/ui/pager';
import { usePagedList } from '@/lib/use-paged-list';

export default function AdminVendorsPage() {
  const { rows: vendors, filters, setFilters, refresh, isLoading, loadFailed, pager } = usePagedList('vendors', adminApi.getAllVendors, {
    status: 'all',
    tier: 'all',
    category: 'all',
  });

  if (isLoading) {
    return (
      <>
        <div className="flex items-center justify-center h-64">
          <p>Loading vendors...</p>
        </div>
      </>
    );
  }

  if (loadFailed) {
    return <LoadState isLoading={false} what="the vendors" onRetry={refresh} />;
  }

  return (
    <>
      <div className="mb-6">
        <h1 className="text-4xl font-extrabold leading-none">Manage Vendors</h1>
        <p className="mt-2 text-gray-600">Review and manage vendor profiles</p>
      </div>

      <Card className="p-6 mb-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
          <h2 className="text-2xl font-bold">All Vendors</h2>
          
          <div className="flex flex-wrap gap-3">
            <select aria-label="Filter by status" 
              value={filters.status}
              onChange={(e) => setFilters({...filters, status: e.target.value})}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm"
            >
              <option value="all">All Statuses</option>
              {Object.values(VendorStatus).map((status) => (
                <option key={status} value={status}>
                  {readableCode(status)}
                </option>
              ))}
            </select>
            
            <select aria-label="Filter by tier" 
              value={filters.tier}
              onChange={(e) => setFilters({...filters, tier: e.target.value})}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm"
            >
              <option value="all">All Tiers</option>
              {Object.values(VendorTier).map((tier) => (
                <option key={tier} value={tier}>
                  {readableCode(tier)}
                </option>
              ))}
            </select>
            
            <select aria-label="Filter by category"
              value={filters.category}
              onChange={(e) => setFilters({...filters, category: e.target.value})}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm"
            >
              <option value="all">All Categories</option>
              {Object.values(ProcurementCategory).map((category) => (
                <option key={category} value={category}>
                  {categoryLabel(category)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="phone-cards min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Categories</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Regions</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Tier</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">On Time</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {vendors.map((vendor) => (
                <tr key={vendor.id} className="hover:bg-gray-50">
                  <td data-label="Name" className="px-6 py-4 whitespace-nowrap">
                    <Link href={`/admin/vendors/${vendor.id}`} className="text-sm font-medium text-primary hover:underline">{vendor.legalName}</Link>
                    <div className="text-sm text-gray-500">{vendor.contactName}</div>
                  </td>
                  <td data-label="Categories" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {vendor.categories.map(categoryLabel).join(', ')}
                  </td>
                  <td data-label="Regions" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {vendor.regions.join(', ')}
                  </td>
                  <td data-label="Tier" className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-md 
                      ${vendor.tier === VendorTier.GOLD ? 'bg-accent text-text' : 
                        vendor.tier === VendorTier.SILVER ? 'bg-gray-100 text-gray-800' : 
                        'bg-surface-alt text-primary-dark'}`}>
                      {vendor.tier}
                    </span>
                  </td>
                  <td data-label="On Time" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {Math.round(vendor.onTimeRate)}%
                  </td>
                  <td data-label="Status" className="px-6 py-4 whitespace-nowrap">
                    <RequestStatusBadge status={vendor.status} />
                  </td>
                </tr>
              ))}
              {vendors.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-4 text-center text-sm text-gray-500">
                    No vendors found matching your filters
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Pager {...pager} />
      </Card>
    </>
  );
}