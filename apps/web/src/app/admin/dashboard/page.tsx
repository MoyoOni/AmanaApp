'use client';

import { useEffect, useState } from 'react';
import { Card } from '@/components/ui/card';
import { AdminLayout } from '../layout';
import { StatCard } from '@/components/stat-card';
import { RequestStatusBadge } from '@/components/ui/status';
import { adminApi } from '@/lib/admin-api';

interface AdminStats {
  totalRequests: number;
  pendingQuotes: number;
  activeVendors: number;
  recentOrders: number;
}

interface AdminRequest {
  id: string;
  title: string;
  category: string;
  buyer: {
    name: string;
  };
  status: string;
  createdAt: string;
}

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [recentRequests, setRecentRequests] = useState<AdminRequest[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [statsData, requestData] = await Promise.all([
          adminApi.getDashboardStats(),
          adminApi.getRecentRequests(5)
        ]);
        
        setStats(statsData);
        setRecentRequests(requestData);
      } catch (error) {
        console.error('Error fetching admin dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-64">
          <p>Loading dashboard...</p>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Admin Dashboard</h1>
        <p className="text-gray-600">Overview of platform operations</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <StatCard 
          title="Total Requests" 
          value={stats?.totalRequests.toString() || '0'} 
          change="+12% from last week" 
          icon="📋" 
        />
        <StatCard 
          title="Pending Quotes" 
          value={stats?.pendingQuotes.toString() || '0'} 
          change="+3 from last week" 
          icon="📝" 
        />
        <StatCard 
          title="Active Vendors" 
          value={stats?.activeVendors.toString() || '0'} 
          change="+2 from last week" 
          icon="🏭" 
        />
        <StatCard 
          title="Recent Orders" 
          value={stats?.recentOrders.toString() || '0'} 
          change="+5 from last week" 
          icon="📦" 
        />
      </div>

      {/* Recent Requests and Quotes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Requests */}
        <Card className="p-6">
          <h2 className="text-xl font-semibold mb-4">Recent Requests</h2>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ID</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Title</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Buyer</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Category</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {recentRequests.map((request) => (
                  <tr key={request.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{request.id.substring(0, 8)}...</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 max-w-xs truncate">{request.title}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{request.buyer.name}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{request.category}</td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <RequestStatusBadge status={request.status.toLowerCase()} />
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

        {/* Placeholder for Recent Quotes */}
        <Card className="p-6">
          <h2 className="text-xl font-semibold mb-4">Recent Quotes</h2>
          <div className="space-y-4">
            <div className="flex justify-between items-center p-4 border rounded-lg">
              <div>
                <p className="font-medium">AV Equipment for Church</p>
                <p className="text-sm text-gray-500">Vendor: Tech Solutions Ltd</p>
              </div>
              <div className="text-right">
                <p className="font-semibold">₦485,000</p>
                <p className="text-sm text-gray-500">Expires: 2024-01-20</p>
              </div>
            </div>
            <div className="flex justify-between items-center p-4 border rounded-lg">
              <div>
                <p className="font-medium">Construction Materials</p>
                <p className="text-sm text-gray-500">Vendor: BuildRight Co.</p>
              </div>
              <div className="text-right">
                <p className="font-semibold">₦1,250,000</p>
                <p className="text-sm text-gray-500">Expires: 2024-01-22</p>
              </div>
            </div>
            <div className="flex justify-between items-center p-4 border rounded-lg">
              <div>
                <p className="font-medium">Solar Installation</p>
                <p className="text-sm text-gray-500">Vendor: SunPower Systems</p>
              </div>
              <div className="text-right">
                <p className="font-semibold">₦890,000</p>
                <p className="text-sm text-gray-500">Expires: 2024-01-18</p>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </AdminLayout>
  );
}