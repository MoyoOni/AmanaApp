'use client';

import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { AdminLayout } from '../layout';
import { Button } from '@amana/ui';
import { RequestStatusBadge } from '@/components/ui/status';
import { adminApi } from '@/lib/admin-api';

interface AdminVendor {
  id: string;
  name: string;
  legalName: string;
  cacNumber: string;
  tin: string;
  contactPerson: string;
  phone: string;
  email: string;
  categories: string[];
  regions: string[];
  vettingStatus: string;
  tier: string;
  performanceScore: number;
  createdAt: string;
  bankDetails: string;
}

export default function AdminVendorsPage() {
  const [vendors, setVendors] = useState<AdminVendor[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    vettingStatus: 'all',
    tier: 'all',
    category: '',
  });

  useEffect(() => {
    const fetchVendors = async () => {
      try {
        const data = await adminApi.getAllVendors({
          vettingStatus: filters.vettingStatus === 'all' ? undefined : filters.vettingStatus,
          tier: filters.tier === 'all' ? undefined : filters.tier,
          category: filters.category || undefined,
        });
        setVendors(data);
      } catch (error) {
        console.error('Error fetching vendors:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchVendors();
  }, [filters.vettingStatus, filters.tier, filters.category]);

  const handleUpdateVettingStatus = async (id: string, newStatus: string) => {
    try {
      await adminApi.updateVettingStatus(id, newStatus);
      // Update the local state
      setVendors(vendors.map(vendor => 
        vendor.id === id ? { ...vendor, vettingStatus: newStatus } : vendor
      ));
    } catch (error) {
      console.error('Error updating vendor vetting status:', error);
    }
  };

  const filteredVendors = vendors.filter(vendor => {
    return (
      (filters.vettingStatus === 'all' || vendor.vettingStatus.toLowerCase() === filters.vettingStatus.toLowerCase()) &&
      (filters.tier === 'all' || vendor.tier === filters.tier) &&
      (!filters.category || vendor.categories.some(cat => 
        cat.toLowerCase().includes(filters.category.toLowerCase())
      ))
    );
  });

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString();
  };

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-64">
          <p>Loading vendors...</p>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Manage Vendors</h1>
        <p className="text-gray-600">Review and manage vendor profiles</p>
      </div>

      <Card className="p-6 mb-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
          <h2 className="text-xl font-semibold">All Vendors</h2>
          
          <div className="flex flex-wrap gap-3">
            <select 
              value={filters.vettingStatus}
              onChange={(e) => setFilters({...filters, vettingStatus: e.target.value})}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm"
            >
              <option value="all">All Statuses</option>
              <option value="applied">Applied</option>
              <option value="under_review">Under Review</option>
              <option value="approved">Approved</option>
              <option value="suspended">Suspended</option>
              <option value="deactivated">Deactivated</option>
            </select>
            
            <select 
              value={filters.tier}
              onChange={(e) => setFilters({...filters, tier: e.target.value})}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm"
            >
              <option value="all">All Tiers</option>
              <option value="bronze">Bronze</option>
              <option value="silver">Silver</option>
              <option value="gold">Gold</option>
            </select>
            
            <input
              type="text"
              placeholder="Filter by category..."
              value={filters.category}
              onChange={(e) => setFilters({...filters, category: e.target.value})}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm"
            />
            
            <Button variant="primary">Add Vendor</Button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ID</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Categories</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Regions</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Tier</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Performance</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredVendors.map((vendor) => (
                <tr key={vendor.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{vendor.id.substring(0, 8)}...</td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-gray-900">{vendor.name}</div>
                    <div className="text-sm text-gray-500">{vendor.contactPerson}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {vendor.categories.join(', ')}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {vendor.regions.join(', ')}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full 
                      ${vendor.tier === 'Gold' ? 'bg-yellow-100 text-yellow-800' : 
                        vendor.tier === 'Silver' ? 'bg-gray-100 text-gray-800' : 
                        'bg-orange-100 text-orange-800'}`}>
                      {vendor.tier}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {vendor.performanceScore}/100
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <RequestStatusBadge status={vendor.vettingStatus.toLowerCase()} />
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex space-x-2">
                      <Button 
                        variant="secondary" 
                        size="sm"
                        onClick={() => console.log(`Viewing vendor ${vendor.id}`)}
                      >
                        View
                      </Button>
                      <select
                        value={vendor.vettingStatus.toLowerCase()}
                        onChange={(e) => handleUpdateVettingStatus(vendor.id, e.target.value)}
                        className="border border-gray-300 rounded-md px-2 py-1 text-sm"
                      >
                        <option value="applied">Applied</option>
                        <option value="under_review">Under Review</option>
                        <option value="approved">Approved</option>
                        <option value="suspended">Suspended</option>
                        <option value="deactivated">Deactivated</option>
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
    </AdminLayout>
  );
}