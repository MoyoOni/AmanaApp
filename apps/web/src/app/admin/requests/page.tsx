'use client';

import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { RequestStatusBadge } from '@/components/ui/status';
import { categoryLabel, readableCode, requestRef } from '@/lib/status';
import { adminApi, type AdminRequest } from '@/lib/admin-api';
import { ProcurementCategory, RequestStatus } from '@amana/core';
import { LoadState } from '@/components/ui/load-state';
import { errorMessage } from '@/lib/api';
import { toast } from 'sonner';

// Drafts stay private to the buyer
const STAFF_STATUSES = Object.values(RequestStatus).filter((status) => status !== RequestStatus.DRAFT);

export default function AdminRequestsPage() {
  const [requests, setRequests] = useState<AdminRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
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
        setLoadFailed(false);
      } catch {
        setLoadFailed(true);
      } finally {
        setLoading(false);
      }
    };

    fetchRequests();
  }, [filters.status, filters.category, attempt]);

  const handleUpdateStatus = async (id: string, newStatus: string) => {
    if (!window.confirm(`Change this request to ${readableCode(newStatus)}?`)) return;

    try {
      await adminApi.updateRequestStatus(id, newStatus);
      // Update the local state
      setRequests(requests.map(req => 
        req.id === id ? { ...req, status: newStatus } : req
      ));
    } catch (error) {
      toast.error(errorMessage(error, 'The request could not be changed. Please try again.'));
    }
  };

  const filteredRequests = requests.filter(request => {
    return (
      (filters.status === 'all' || request.status === filters.status) &&
      (filters.category === 'all' || request.category === filters.category)
    );
  });

  const formatBudget = (min?: number, max?: number) => {
    if (!min && !max) return 'Not specified';
    if (!min) return `Up to ₦${max?.toLocaleString()}`;
    if (!max) return `At least ₦${min?.toLocaleString()}`;
    return `₦${min?.toLocaleString()} - ₦${max?.toLocaleString()}`;
  };

  if (loading) {
    return (
      <>
        <div className="flex items-center justify-center h-64">
          <p>Loading requests...</p>
        </div>
      </>
    );
  }

  if (loadFailed) {
    return <LoadState isLoading={false} what="the requests" onRetry={() => setAttempt((count) => count + 1)} />;
  }

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Manage Requests</h1>
        <p className="text-gray-600">Review and manage buyer requests</p>
      </div>

      <Card className="p-6 mb-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
          <h2 className="text-xl font-semibold">All Requests</h2>
          
          <div className="flex flex-wrap gap-3">
            <select aria-label="Filter by status" 
              value={filters.status}
              onChange={(e) => setFilters({...filters, status: e.target.value})}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm"
            >
              <option value="all">All Statuses</option>
              {STAFF_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {readableCode(status)}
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
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Description</th>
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
                  <td title={request.id} data-label="ID" className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{requestRef(request)}</td>
                  <td data-label="Description" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 max-w-xs truncate">{request.description}</td>
                  <td data-label="Buyer" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{request.buyer.name}</td>
                  <td data-label="Category" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{categoryLabel(request.category)}</td>
                  <td data-label="Urgency" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{request.urgency}</td>
                  <td data-label="Budget" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{formatBudget(request.budgetMin, request.budgetMax)}</td>
                  <td data-label="Status" className="px-6 py-4 whitespace-nowrap">
                    <RequestStatusBadge status={request.status} />
                  </td>
                  <td data-label="Actions" className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex space-x-2">
                      <select aria-label="Change status"
                        value={request.status}
                        onChange={(e) => handleUpdateStatus(request.id, e.target.value)}
                        className="border border-gray-300 rounded-md px-2 py-1 text-sm"
                      >
                        {STAFF_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {readableCode(status)}
                          </option>
                        ))}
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
    </>
  );
}