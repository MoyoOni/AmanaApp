'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth';
import { Card } from '@/components/ui/card';
import { Header } from '@/components/layout/header';
import { useQuery } from '@tanstack/react-query';
import { requestsApi } from '@/lib/queries';
import { RequestStatusBadge } from '@/components/ui/status';
import Link from 'next/link';
import { roleHome } from '@/lib/role-home';
import { formatNgn, categoryLabel, urgencyLabel } from '@/lib/status';
import type { RequestDetail } from '@/types';

export default function DashboardPage() {
  const router = useRouter();
  const { user, isHydrated, isAuthenticated } = useAuthStore();
  const isHome = user !== null && roleHome(user.role) === '/dashboard';
  const { data: requests = [], isLoading, isError, refetch } = useQuery<RequestDetail[]>({
    queryKey: ['my-requests'],
    queryFn: requestsApi.list,
    enabled: isHydrated && isAuthenticated && isHome,
  });

  useEffect(() => {
    if (isHydrated && isAuthenticated && isHome) {
      refetch();
    }
  }, [isHydrated, isAuthenticated, isHome, refetch]);

  // Shared links such as "Back to Dashboard" bring vendors and staff here too
  useEffect(() => {
    if (user && !isHome) router.replace(roleHome(user.role));
  }, [user, isHome, router]);

  if (!isHydrated || (isAuthenticated && !isHome)) {
    return (
      <div className="flex justify-center items-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] p-6">
        <h2 className="text-xl font-semibold mb-4">Please sign in to access your dashboard</h2>
        <Link href="/login" className="px-6 py-3 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors">
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="p-6">
      <Header 
        title="Dashboard" 
        action={{ label: 'New Request', href: '/requests/new' }} 
      />

      <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="p-6">
          <h3 className="text-lg font-medium text-gray-900">Total Requests</h3>
          <p className="text-3xl font-bold mt-2">{requests.length}</p>
        </Card>
        
        <Card className="p-6">
          <h3 className="text-lg font-medium text-gray-900">Pending Approval</h3>
          <p className="text-3xl font-bold mt-2">
            {requests.filter((r: RequestDetail) => r.status === 'SUBMITTED' || r.status === 'UNDER_REVIEW').length}
          </p>
        </Card>
        
        <Card className="p-6">
          <h3 className="text-lg font-medium text-gray-900">Active Requests</h3>
          <p className="text-3xl font-bold mt-2">
            {requests.filter((r: RequestDetail) => r.status === 'SOURCING' || r.status === 'QUOTED' || r.status === 'APPROVED' || r.status === 'FULFILMENT').length}
          </p>
        </Card>
      </div>

      <div className="mt-8">
        <h2 className="text-xl font-semibold mb-4">Recent Requests</h2>
        
        {isLoading ? (
          <div className="flex justify-center items-center h-32">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
          </div>
        ) : isError ? (
          <Card className="p-6 text-center">
            <p className="text-red-500">Failed to load requests. Please try again later.</p>
          </Card>
        ) : requests.length === 0 ? (
          <Card className="p-6 text-center">
            <p className="text-gray-500">You haven't created any requests yet.</p>
            <Link href="/requests/new" className="mt-4 inline-block bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors">
              Create Your First Request
            </Link>
          </Card>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Title</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Category</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Urgency</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Budget</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Created</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {requests.slice(0, 5).map((request: RequestDetail) => (
                  <tr key={request.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <Link href={`/requests/${request.id}`} className="text-blue-600 hover:underline">
                        {request.description.substring(0, 50)}{request.description.length > 50 ? '...' : ''}
                      </Link>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {categoryLabel(request.category)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <RequestStatusBadge status={request.status} />
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {urgencyLabel(request.urgency)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {request.budgetMin !== undefined && request.budgetMax !== undefined 
                        ? `${formatNgn(request.budgetMin)} - ${formatNgn(request.budgetMax)}`
                        : request.budgetMin !== undefined 
                          ? `≥${formatNgn(request.budgetMin)}`
                          : request.budgetMax !== undefined
                            ? `≤${formatNgn(request.budgetMax)}`
                            : 'Not specified'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {new Date(request.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            
            <div className="mt-4 text-right">
              <Link href="/dashboard/requests" className="text-blue-600 hover:underline text-sm">
                View all requests →
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}