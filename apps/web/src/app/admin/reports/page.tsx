'use client';

import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { reportsApi } from '@/lib/reports-api';
import { RequestStatusBadge } from '@/components/ui/status';
import { LoadState } from '@/components/ui/load-state';
import { readableCode } from '@/lib/status';

// Type definitions
interface DashboardStats {
  total: {
    requests: number;
    quotes: number;
    orders: number;
    payments: number;
    vendors: number;
    buyers: number;
  };
  recent: {
    requests: number;
    orders: number;
    payments: number;
  };
  breakdowns: {
    requests: Array<{ status: string; _count: number }>;
    quotes: Array<{ status: string; _count: number }>;
    orders: Array<{ status: string; _count: number }>;
    vendors: Array<{ status: string; _count: number }>;
  };
}

export default function AdminReportsPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const data = await reportsApi.getDashboardStats();
        setStats(data);
        setLoadFailed(false);
      } catch {
        setLoadFailed(true);
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, [attempt]);

  if (loading) {
    return (
      <>
        <div className="flex items-center justify-center h-64">
          <p>Loading reports...</p>
        </div>
      </>
    );
  }

  if (loadFailed) {
    return <LoadState isLoading={false} what="the reports" onRetry={() => setAttempt((count) => count + 1)} />;
  }

  return (
    <>
      <div className="mb-6">
        <h1 className="text-4xl font-extrabold leading-none">Business Intelligence & Analytics</h1>
        <p className="mt-2 text-gray-600">Totals and status breakdowns for internal teams</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-6 mb-8">
        <Card className="p-4 text-center">
          <h3 className="text-sm font-medium text-gray-500">Total Requests</h3>
          <p className="text-2xl font-bold mt-1">{stats?.total.requests || 0}</p>
          <p className="text-xs text-gray-500 mt-1">+{stats?.recent.requests || 0} recent</p>
        </Card>
        
        <Card className="p-4 text-center">
          <h3 className="text-sm font-medium text-gray-500">Total Orders</h3>
          <p className="text-2xl font-bold mt-1">{stats?.total.orders || 0}</p>
          <p className="text-xs text-gray-500 mt-1">+{stats?.recent.orders || 0} recent</p>
        </Card>
        
        <Card className="p-4 text-center">
          <h3 className="text-sm font-medium text-gray-500">Total Vendors</h3>
          <p className="text-2xl font-bold mt-1">{stats?.total.vendors || 0}</p>
        </Card>
        
        <Card className="p-4 text-center">
          <h3 className="text-sm font-medium text-gray-500">Total Buyers</h3>
          <p className="text-2xl font-bold mt-1">{stats?.total.buyers || 0}</p>
        </Card>
        
        <Card className="p-4 text-center">
          <h3 className="text-sm font-medium text-gray-500">Total Quotes</h3>
          <p className="text-2xl font-bold mt-1">{stats?.total.quotes || 0}</p>
        </Card>
        
        <Card className="p-4 text-center">
          <h3 className="text-sm font-medium text-gray-500">Total Payments</h3>
          <p className="text-2xl font-bold mt-1">{stats?.total.payments || 0}</p>
          <p className="text-xs text-gray-500 mt-1">+{stats?.recent.payments || 0} recent</p>
        </Card>
      </div>

      {/* Breakdown Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Request Status Breakdown */}
        <Card className="p-6">
          <h3 className="font-display text-2xl font-bold mb-4">Request Status Breakdown</h3>
          <div className="space-y-3">
            {stats?.breakdowns.requests.map((item) => (
              <div key={item.status} className="flex justify-between items-center">
                <span className="capitalize">{readableCode(item.status)}</span>
                <span className="font-medium">{item._count}</span>
              </div>
            ))}
          </div>
        </Card>
        
        {/* Order Status Breakdown */}
        <Card className="p-6">
          <h3 className="font-display text-2xl font-bold mb-4">Order Status Breakdown</h3>
          <div className="space-y-3">
            {stats?.breakdowns.orders.map((item) => (
              <div key={item.status} className="flex justify-between items-center">
                <span className="capitalize"><RequestStatusBadge status={item.status} /></span>
                <span className="font-medium">{item._count}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </>
  );
}