'use client';

import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { AdminLayout } from '../layout';
import { Button } from '@amana/ui';
import { reportsApi } from '@/lib/reports-api';
import { RequestStatusBadge } from '@/components/ui/status';
import { CalendarIcon } from 'lucide-react';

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
  const [dateRange, setDateRange] = useState({
    fromDate: '',
    toDate: ''
  });

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const data = await reportsApi.getDashboardStats();
        setStats(data);
      } catch (error) {
        console.error('Error fetching dashboard stats:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, []);

  const handleDateRangeChange = (field: keyof typeof dateRange, value: string) => {
    setDateRange(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleRunReport = async () => {
    // In a real implementation, this would fetch reports based on the selected date range
    console.log('Running report with date range:', dateRange);
  };

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-64">
          <p>Loading reports...</p>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Business Intelligence & Analytics</h1>
        <p className="text-gray-600">Comprehensive reports and analytics for internal teams</p>
      </div>

      {/* Date Range Selector */}
      <Card className="p-6 mb-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <h2 className="text-xl font-semibold">Report Parameters</h2>
          
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex items-center">
              <CalendarIcon className="w-4 h-4 mr-2 text-gray-500" />
              <input
                type="date"
                value={dateRange.fromDate}
                onChange={(e) => handleDateRangeChange('fromDate', e.target.value)}
                className="border border-gray-300 rounded-md px-3 py-2 text-sm"
              />
            </div>
            
            <div className="flex items-center">
              <CalendarIcon className="w-4 h-4 mr-2 text-gray-500" />
              <input
                type="date"
                value={dateRange.toDate}
                onChange={(e) => handleDateRangeChange('toDate', e.target.value)}
                className="border border-gray-300 rounded-md px-3 py-2 text-sm"
              />
            </div>
            
            <Button variant="primary" onClick={handleRunReport}>
              Run Report
            </Button>
          </div>
        </div>
      </Card>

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
          <h3 className="text-lg font-semibold mb-4">Request Status Breakdown</h3>
          <div className="space-y-3">
            {stats?.breakdowns.requests.map((item) => (
              <div key={item.status} className="flex justify-between items-center">
                <span className="capitalize">{item.status.replace('_', ' ')}</span>
                <span className="font-medium">{item._count}</span>
              </div>
            ))}
          </div>
        </Card>
        
        {/* Order Status Breakdown */}
        <Card className="p-6">
          <h3 className="text-lg font-semibold mb-4">Order Status Breakdown</h3>
          <div className="space-y-3">
            {stats?.breakdowns.orders.map((item) => (
              <div key={item.status} className="flex justify-between items-center">
                <span className="capitalize"><RequestStatusBadge status={item.status.toLowerCase()} /></span>
                <span className="font-medium">{item._count}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* More Detailed Reports Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <Card className="p-6">
          <h3 className="text-lg font-semibold mb-4">Revenue Report</h3>
          <p className="text-gray-600 mb-4">Financial performance metrics and trends</p>
          <Button variant="secondary" className="w-full">
            Generate Report
          </Button>
        </Card>
        
        <Card className="p-6">
          <h3 className="text-lg font-semibold mb-4">Vendor Performance</h3>
          <p className="text-gray-600 mb-4">Evaluate vendor effectiveness and metrics</p>
          <Button variant="secondary" className="w-full">
            Generate Report
          </Button>
        </Card>
        
        <Card className="p-6">
          <h3 className="text-lg font-semibold mb-4">Dispute Analysis</h3>
          <p className="text-gray-600 mb-4">Review dispute trends and resolutions</p>
          <Button variant="secondary" className="w-full">
            Generate Report
          </Button>
        </Card>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
        <Card className="p-6">
          <h3 className="text-lg font-semibold mb-4">Top Categories</h3>
          <p className="text-gray-600 mb-4">Most requested procurement categories</p>
          <Button variant="secondary" className="w-full">
            Generate Report
          </Button>
        </Card>
        
        <Card className="p-6">
          <h3 className="text-lg font-semibold mb-4">Custom Report Builder</h3>
          <p className="text-gray-600 mb-4">Build ad-hoc reports with custom filters</p>
          <Button variant="secondary" className="w-full">
            Build Report
          </Button>
        </Card>
      </div>
    </AdminLayout>
  );
}