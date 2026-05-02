'use client';

import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { AdminLayout } from '../layout';
import { Button } from '@amana/ui';
import { RequestStatusBadge } from '@/components/ui/status';
import { adminApi } from '@/lib/admin-api';

interface AdminRequest {
  id: string;
  title: string;
  category: string;
  buyer: {
    name: string;
  };
  status: string;
  createdAt: string;
  urgency: string;
  budgetMin?: number;
  budgetMax?: number;
}

export default function AdminRequestsPage() {
  const [requests, setRequests] = useState<AdminRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    status: 'all',
    category: 'all',
  });

  useEffect(() => {
    const fetchRequests = async () => {
      try {
        const data = await adminApi.getAllRequests({
          status: filters.status === 'all' ? undefined : filters.status,
          category: filters.category === 'all' ? undefined : filters.category,
        });
        setRequests(data);
      } catch (error) {
        console.error('Error fetching requests:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchRequests();
  }, [filters.status, filters.category]);

  const handleUpdateStatus = async (id: string, newStatus: string) => {
    try {
      await adminApi.updateRequestStatus(id, newStatus);
      // Update the local state
      setRequests(requests.map(req => 
        req.id === id ? { ...req, status: newStatus } : req
      ));
    } catch (error) {
      console.error('Error updating request status:', error);
    }
  };

  const filteredRequests = requests.filter(request => {
    return (
      (filters.status === 'all' || request.status.toLowerCase() === filters.status.toLowerCase()) &&
      (filters.category === 'all' || request.category.toLowerCase().includes(filters.category.toLowerCase()))
    );
  });

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString();
  };

  const formatBudget = (min?: number, max?: number) => {
    if (!min && !max) return 'Not specified';
    if (!min) return `Up to ₦${max?.toLocaleString()}`;
    if (!max) return `At least ₦${min?.toLocaleString()}`;
    return `₦${min?.toLocaleString()} - ₦${max?.toLocaleString()}`;
  };

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-64">
          <p>Loading requests...</p>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Manage Requests</h1>
        <p className="text-gray-600">Review and manage buyer requests</p>
      </div>

      <Card className="p-6 mb-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
          <h2 className="text-xl font-semibold">All Requests</h2>
          
          <div className="flex flex-wrap gap-3">
            <select 
              value={filters.status}
              onChange={(e) => setFilters({...filters, status: e.target.value})}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm"
            >
              <option value="all">All Statuses</option>
              <option value="draft">Draft</option>
              <option value="submitted">Submitted</option>
              <option value="under_review">Under Review</option>
              <option value="sourcing">Sourcing</option>
              <option value="quoted">Quoted</option>
              <option value="approved">Approved</option>
              <option value="fulfillment">Fulfillment</option>
              <option value="delivered">Delivered</option>
              <option value="closed">Closed</option>
              <option value="disputed">Disputed</option>
              <option value="cancelled">Cancelled</option>
            </select>
            
            <select 
              value={filters.category}
              onChange={(e) => setFilters({...filters, category: e.target.value})}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm"
            >
              <option value="all">All Categories</option>
              <option value="construction">Construction</option>
              <option value="av">AV & Sound</option>
              <option value="solar">Solar & Power</option>
              <option value="retail">Retail/Office</option>
              <option value="other">Other</option>
            </select>
            
            <Button variant="primary">Export Data</Button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ID</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Title</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Buyer</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Category</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Urgency</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Budget</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredRequests.map((request) => (
                <tr key={request.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{request.id.substring(0, 8)}...</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 max-w-xs truncate">{request.title}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{request.buyer.name}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{request.category}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{request.urgency}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{formatBudget(request.budgetMin, request.budgetMax)}</td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <RequestStatusBadge status={request.status.toLowerCase()} />
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex space-x-2">
                      <Button 
                        variant="secondary" 
                        size="sm"
                        onClick={() => console.log(`Viewing request ${request.id}`)}
                      >
                        View
                      </Button>
                      <select
                        value={request.status.toLowerCase()}
                        onChange={(e) => handleUpdateStatus(request.id, e.target.value)}
                        className="border border-gray-300 rounded-md px-2 py-1 text-sm"
                      >
                        <option value="draft">Draft</option>
                        <option value="submitted">Submitted</option>
                        <option value="under_review">Under Review</option>
                        <option value="sourcing">Sourcing</option>
                        <option value="quoted">Quoted</option>
                        <option value="approved">Approved</option>
                        <option value="fulfillment">Fulfillment</option>
                        <option value="delivered">Delivered</option>
                        <option value="closed">Closed</option>
                        <option value="disputed">Disputed</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredRequests.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-6 py-4 text-center text-sm text-gray-500">
                    No requests found matching your filters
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