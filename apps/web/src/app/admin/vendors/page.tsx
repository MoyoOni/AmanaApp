'use client';

import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { RequestStatusBadge } from '@/components/ui/status';
import { categoryLabel, readableCode } from '@/lib/status';
import { adminApi, type AdminVendor } from '@/lib/admin-api';
import { ProcurementCategory, VendorStatus, VendorTier } from '@amana/core';
import { LoadState } from '@/components/ui/load-state';
import { errorMessage } from '@/lib/api';
import { toast } from 'sonner';

export default function AdminVendorsPage() {
  const [vendors, setVendors] = useState<AdminVendor[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [filters, setFilters] = useState({
    status: 'all',
    tier: 'all',
    category: 'all',
  });

  useEffect(() => {
    const fetchVendors = async () => {
      try {
        const data = await adminApi.getAllVendors({
          status: filters.status === 'all' ? undefined : filters.status,
          tier: filters.tier === 'all' ? undefined : filters.tier,
          category: filters.category === 'all' ? undefined : filters.category,
        });
        setVendors(data);
        setLoadFailed(false);
      } catch {
        setLoadFailed(true);
      } finally {
        setLoading(false);
      }
    };

    fetchVendors();
  }, [filters.status, filters.tier, filters.category, attempt]);

  const handleUpdateVettingStatus = async (id: string, newStatus: string) => {
    if (!window.confirm(`Change this vendor to ${readableCode(newStatus)}?`)) return;

    try {
      await adminApi.updateVettingStatus(id, newStatus);
      // Update the local state
      setVendors(vendors.map(vendor => 
        vendor.id === id ? { ...vendor, status: newStatus } : vendor
      ));
    } catch (error) {
      toast.error(errorMessage(error, 'The vendor could not be changed. Please try again.'));
    }
  };

  const filteredVendors = vendors.filter(vendor => {
    return (
      (filters.status === 'all' || vendor.status === filters.status) &&
      (filters.tier === 'all' || vendor.tier === filters.tier) &&
      (filters.category === 'all' || vendor.categories.includes(filters.category))
    );
  });

  if (loading) {
    return (
      <>
        <div className="flex items-center justify-center h-64">
          <p>Loading vendors...</p>
        </div>
      </>
    );
  }

  if (loadFailed) {
    return <LoadState isLoading={false} what="the vendors" onRetry={() => setAttempt((count) => count + 1)} />;
  }

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Manage Vendors</h1>
        <p className="text-gray-600">Review and manage vendor profiles</p>
      </div>

      <Card className="p-6 mb-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
          <h2 className="text-xl font-semibold">All Vendors</h2>
          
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
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ID</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Categories</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Regions</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Tier</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">On Time</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredVendors.map((vendor) => (
                <tr key={vendor.id} className="hover:bg-gray-50">
                  <td data-label="ID" className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{vendor.id.substring(0, 8)}...</td>
                  <td data-label="Name" className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-gray-900">{vendor.legalName}</div>
                    <div className="text-sm text-gray-500">{vendor.contactName}</div>
                  </td>
                  <td data-label="Categories" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {vendor.categories.map(categoryLabel).join(', ')}
                  </td>
                  <td data-label="Regions" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {vendor.regions.join(', ')}
                  </td>
                  <td data-label="Tier" className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full 
                      ${vendor.tier === VendorTier.GOLD ? 'bg-yellow-100 text-yellow-800' : 
                        vendor.tier === VendorTier.SILVER ? 'bg-gray-100 text-gray-800' : 
                        'bg-orange-100 text-orange-800'}`}>
                      {vendor.tier}
                    </span>
                  </td>
                  <td data-label="On Time" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {Math.round(vendor.onTimeRate)}%
                  </td>
                  <td data-label="Status" className="px-6 py-4 whitespace-nowrap">
                    <RequestStatusBadge status={vendor.status} />
                  </td>
                  <td data-label="Actions" className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex space-x-2">
                      <select aria-label="Change status"
                        value={vendor.status}
                        onChange={(e) => handleUpdateVettingStatus(vendor.id, e.target.value)}
                        className="border border-gray-300 rounded-md px-2 py-1 text-sm"
                      >
                        {Object.values(VendorStatus).map((status) => (
                          <option key={status} value={status}>
                            {readableCode(status)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredVendors.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-6 py-4 text-center text-sm text-gray-500">
                    No vendors found matching your filters
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}