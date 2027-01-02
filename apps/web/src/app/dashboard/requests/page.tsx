'use client';

import { useEffect } from 'react';
import { useAuthStore } from '@/store/auth';
import { LoadState } from '@/components/ui/load-state';
import { Card } from '@/components/ui/card';
import { Header } from '@/components/layout/header';
import { useQuery } from '@tanstack/react-query';
import { requestsApi } from '@/lib/queries';
import { WaitingRequests } from '@/components/requests/waiting-requests';
import { RequestStatusBadge } from '@/components/ui/status';
import Link from 'next/link';
import { formatBudget, categoryLabel, requestTitle, urgencyLabel } from '@/lib/status';
import type { RequestDetail } from '@/types';

export default function MyRequestsPage() {
  const { isHydrated, isAuthenticated } = useAuthStore();
  const { data: requests = [], isLoading, isError, refetch } = useQuery<RequestDetail[]>({
    queryKey: ['my-requests-all'],
    queryFn: requestsApi.list,
    enabled: isHydrated && isAuthenticated,
  });

  useEffect(() => {
    if (isHydrated && isAuthenticated) {
      refetch();
    }
  }, [isHydrated, isAuthenticated, refetch]);

  if (!isHydrated) {
    return (
      <div className="flex justify-center items-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] p-6">
        <h2 className="text-xl font-semibold mb-4">Please sign in to access your requests</h2>
        <Link href="/login" className="px-6 py-3 bg-primary text-white rounded-md hover:bg-primary-dark transition-colors">
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="p-6">
      <Header 
        title="My Requests" 
        action={{ label: 'New Request', href: '/requests/new' }} 
      />

      <WaitingRequests />

      <div className="mt-6">
        {isLoading ? (
          <div className="flex justify-center items-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
          </div>
        ) : isError ? (
          <LoadState isLoading={false} what="your requests" onRetry={refetch} />
        ) : requests.length === 0 ? (
          <Card className="p-6 text-center">
            <p className="text-gray-500">You haven't created any requests yet.</p>
            <Link href="/requests/new" className="mt-4 inline-block bg-primary text-white px-4 py-2 rounded-md hover:bg-primary-dark transition-colors">
              Create Your First Request
            </Link>
          </Card>
        ) : (
          <div className="overflow-x-auto">
            <table className="phone-cards min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Title</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Category</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Urgency</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Budget</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Created</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {requests.map((request: RequestDetail) => (
                  <tr key={request.id} className="hover:bg-gray-50">
                    <td data-label="Title" className="px-6 py-4 whitespace-nowrap">
                      <Link href={`/requests/${request.id}`} className="text-primary hover:underline">
                        {requestTitle(request.description)}
                      </Link>
                    </td>
                    <td data-label="Category" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {categoryLabel(request.category)}
                    </td>
                    <td data-label="Status" className="px-6 py-4 whitespace-nowrap">
                      <RequestStatusBadge status={request.status} />
                    </td>
                    <td data-label="Urgency" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {urgencyLabel(request.urgency)}
                    </td>
                    <td data-label="Budget" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {formatBudget(request.budgetMin, request.budgetMax)}
                    </td>
                    <td data-label="Created" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {new Date(request.createdAt).toLocaleDateString()}
                    </td>
                    <td data-label="Actions" className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <Link href={`/requests/${request.id}`} className="text-primary hover:underline">
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}