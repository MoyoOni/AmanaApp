'use client';

import { useEffect, useState } from 'react';
import { Card } from '@/components/ui/card';
import { StatCard } from '@/components/stat-card';
import { RequestStatusBadge } from '@/components/ui/status';
import { adminApi, type AdminQuote, type AdminRequest, type AdminStats } from '@/lib/admin-api';
import { categoryLabel, formatNgn, requestRef, formatDate, requestTitle } from '@/lib/status';
import { LoadState } from '@/components/ui/load-state';

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [recentRequests, setRecentRequests] = useState<AdminRequest[]>([]);
  const [recentQuotes, setRecentQuotes] = useState<AdminQuote[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [statsData, requestData, quoteData] = await Promise.all([
          adminApi.getDashboardStats(),
          adminApi.getRecentRequests(5),
          adminApi.getAllQuotes({ limit: 3 }),
        ]);
        
        setStats(statsData);
        setRecentRequests(requestData);
        setRecentQuotes(quoteData.data);
        setLoadFailed(false);
      } catch {
        setLoadFailed(true);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [attempt]);

  if (loading) {
    return (
      <>
        <div className="flex items-center justify-center h-64">
          <p>Loading dashboard...</p>
        </div>
      </>
    );
  }

  if (loadFailed) {
    return <LoadState isLoading={false} what="the dashboard" onRetry={() => setAttempt((count) => count + 1)} />;
  }

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Admin Dashboard</h1>
        <p className="text-gray-600">Overview of platform operations</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <StatCard 
          title="Total Requests" 
          value={stats?.totalRequests.toString() || '0'} 
          icon="📋" 
        />
        <StatCard 
          title="Pending Quotes" 
          value={stats?.pendingQuotes.toString() || '0'} 
          icon="📝" 
        />
        <StatCard 
          title="Active Vendors" 
          value={stats?.activeVendors.toString() || '0'} 
          icon="🏭" 
        />
        <StatCard 
          title="Total Orders" 
          value={stats?.totalOrders.toString() || '0'} 
          icon="📦" 
        />
      </div>

      {/* Recent Requests and Quotes */}
      <div className="space-y-6">
        {/* Recent Requests */}
        <Card className="p-6">
          <h2 className="text-xl font-semibold mb-4">Recent Requests</h2>
          <div className="overflow-x-auto">
            <table className="phone-cards min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ID</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Description</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Buyer</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Category</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {recentRequests.map((request) => (
                  <tr key={request.id} className="hover:bg-gray-50">
                    <td title={request.id} data-label="ID" className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{requestRef(request)}</td>
                    <td data-label="Description" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 max-w-xs truncate">{request.description}</td>
                    <td data-label="Buyer" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{request.buyer.name}</td>
                    <td data-label="Category" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{categoryLabel(request.category)}</td>
                    <td data-label="Status" className="px-6 py-4 whitespace-nowrap">
                      <RequestStatusBadge status={request.status} />
                    </td>
                  </tr>
                ))}
                {recentRequests.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-6 py-4 text-center text-sm text-gray-500">
                      No recent requests
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Recent Quotes */}
        <Card className="p-6">
          <h2 className="text-xl font-semibold mb-4">Recent Quotes</h2>
          <div className="space-y-4">
            {recentQuotes.map((quote) => (
              <div key={quote.id} className="flex justify-between items-center gap-4 p-4 border border-gray-200 rounded-lg">
                <div className="min-w-0">
                  <p className="font-medium">{requestTitle(quote.request.description)}</p>
                  <p className="text-sm text-gray-500">Vendor: {quote.vendor?.legalName ?? 'N/A'}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-semibold">{formatNgn(quote.totalAmount)}</p>
                  <p className="text-sm text-gray-500">Expires: {formatDate(quote.validUntil)}</p>
                </div>
              </div>
            ))}
            {recentQuotes.length === 0 && <p className="text-center text-sm text-gray-500">No recent quotes</p>}
          </div>
        </Card>
      </div>
    </>
  );
}