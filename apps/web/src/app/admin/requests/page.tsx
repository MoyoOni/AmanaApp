'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Card } from '@/components/ui/card';
import { RequestStatusBadge } from '@/components/ui/status';
import { categoryLabel, readableCode, requestRef, urgencyLabel } from '@/lib/status';
import { adminApi } from '@/lib/admin-api';
import { ProcurementCategory, REQUEST_STAFF_STEPS, RequestStatus } from '@amana/core';
import { LoadState } from '@/components/ui/load-state';
import { Pager } from '@/components/ui/pager';
import { usePagedList } from '@/lib/use-paged-list';
import { errorMessage } from '@/lib/api';
import { toast } from 'sonner';
import { useIsAdmin } from '@/store/auth';

// Drafts stay private to the buyer
const STAFF_STATUSES = Object.values(RequestStatus).filter((status) => status !== RequestStatus.DRAFT);

const nextSteps = (status: string): readonly string[] => REQUEST_STAFF_STEPS[status as keyof typeof REQUEST_STAFF_STEPS] ?? [];

export default function AdminRequestsPage() {
  // next build requires a Suspense boundary around useSearchParams
  return (
    <Suspense>
      <Requests />
    </Suspense>
  );
}

function Requests() {
  const isAdmin = useIsAdmin();
  const wanted = useSearchParams().get('status');
  const { rows: requests, filters, setFilters, refresh, isLoading, loadFailed, pager } = usePagedList('requests', adminApi.getAllRequests, {
    status: STAFF_STATUSES.find((status) => status === wanted) ?? 'all',
    category: 'all',
  });

  const handleUpdateStatus = async (id: string, newStatus: string) => {
    const warning = newStatus === RequestStatus.CANCELLED ? ' This cannot be undone.' : '';
    if (!window.confirm(`Change this request to ${readableCode(newStatus)}?${warning}`)) return;

    try {
      await adminApi.updateRequestStatus(id, newStatus);
      await refresh();
    } catch (error) {
      toast.error(errorMessage(error, 'The request could not be changed. Please try again.'));
    }
  };

  const formatBudget = (min?: number, max?: number) => {
    if (!min && !max) return 'Not specified';
    if (!min) return `Up to ₦${max?.toLocaleString()}`;
    if (!max) return `At least ₦${min?.toLocaleString()}`;
    return `₦${min?.toLocaleString()} - ₦${max?.toLocaleString()}`;
  };

  if (isLoading) {
    return (
      <>
        <div className="flex items-center justify-center h-64">
          <p>Loading requests...</p>
        </div>
      </>
    );
  }

  if (loadFailed) {
    return <LoadState isLoading={false} what="the requests" onRetry={refresh} />;
  }

  return (
    <>
      <div className="mb-6">
        <h1 className="text-4xl font-extrabold leading-none">Manage Requests</h1>
        <p className="mt-2 text-gray-600">Review and manage buyer requests</p>
      </div>

      <Card className="p-6 mb-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
          <h2 className="text-2xl font-bold">All Requests</h2>
          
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
                {isAdmin && <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>}
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {requests.map((request) => (
                <tr key={request.id} className="hover:bg-gray-50">
                  <td title={request.id} data-label="ID" className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                    <Link href={`/admin/requests/${request.id}`} className="text-primary hover:underline">{requestRef(request)}</Link>
                  </td>
                  <td data-label="Description" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 max-w-xs truncate">{request.description}</td>
                  <td data-label="Buyer" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{request.buyer.name}</td>
                  <td data-label="Category" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{categoryLabel(request.category)}</td>
                  <td data-label="Urgency" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{urgencyLabel(request.urgency)}</td>
                  <td data-label="Budget" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{formatBudget(request.budgetMin, request.budgetMax)}</td>
                  <td data-label="Status" className="px-6 py-4 whitespace-nowrap">
                    <RequestStatusBadge status={request.status} />
                  </td>
                  {isAdmin && (
                    <td data-label="Actions" className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex space-x-2">
                        <select aria-label="Change status"
                          value={request.status}
                          disabled={nextSteps(request.status).length === 0}
                          onChange={(e) => handleUpdateStatus(request.id, e.target.value)}
                          className="border border-gray-300 rounded-md px-2 py-1 text-sm"
                        >
                          {[request.status, ...nextSteps(request.status)].map((status) => (
                            <option key={status} value={status}>
                              {readableCode(status)}
                            </option>
                          ))}
                        </select>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
              {requests.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-6 py-4 text-center text-sm text-gray-500">
                    No requests found matching your filters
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