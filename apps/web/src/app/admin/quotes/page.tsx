'use client';

import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { AdminLayout } from '../layout';
import { Button } from '@amana/ui';
import { RequestStatusBadge } from '@/components/ui/status';
import { adminApi } from '@/lib/admin-api';

interface AdminQuote {
  id: string;
  requestId: string;
  vendor: {
    name: string;
  };
  buyer: {
    name: string;
  };
  totalAmount: number;
  status: string;
  validUntil: string;
  deliveryWindowStart?: string;
  deliveryWindowEnd?: string;
  createdAt: string;
  isRecommended: boolean;
}

export default function AdminQuotesPage() {
  const [quotes, setQuotes] = useState<AdminQuote[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    status: 'all',
    vendor: '',
  });

  useEffect(() => {
    const fetchQuotes = async () => {
      try {
        const data = await adminApi.getAllQuotes({
          status: filters.status === 'all' ? undefined : filters.status,
          vendor: filters.vendor || undefined,
        });
        setQuotes(data);
      } catch (error) {
        console.error('Error fetching quotes:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchQuotes();
  }, [filters.status, filters.vendor]);

  const handleUpdateStatus = async (id: string, newStatus: string) => {
    try {
      await adminApi.updateQuoteStatus(id, newStatus);
      // Update the local state
      setQuotes(quotes.map(quote => 
        quote.id === id ? { ...quote, status: newStatus } : quote
      ));
    } catch (error) {
      console.error('Error updating quote status:', error);
    }
  };

  const filteredQuotes = quotes.filter(quote => {
    return (
      (filters.status === 'all' || quote.status.toLowerCase() === filters.status.toLowerCase()) &&
      (!filters.vendor || quote.vendor.name.toLowerCase().includes(filters.vendor.toLowerCase()))
    );
  });

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString();
  };

  const formatDeliveryWindow = (start?: string, end?: string) => {
    if (!start && !end) return 'Not specified';
    if (!start) return `Until ${formatDate(end!)}`;
    if (!end) return `From ${formatDate(start)}`;
    return `${formatDate(start)} to ${formatDate(end)}`;
  };

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-64">
          <p>Loading quotes...</p>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Manage Quotes</h1>
        <p className="text-gray-600">Review and curate vendor quotes</p>
      </div>

      <Card className="p-6 mb-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
          <h2 className="text-xl font-semibold">All Quotes</h2>
          
          <div className="flex flex-wrap gap-3">
            <select 
              value={filters.status}
              onChange={(e) => setFilters({...filters, status: e.target.value})}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm"
            >
              <option value="all">All Statuses</option>
              <option value="draft">Draft</option>
              <option value="sent">Sent</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="expired">Expired</option>
              <option value="cancelled">Cancelled</option>
            </select>
            
            <input
              type="text"
              placeholder="Filter by vendor..."
              value={filters.vendor}
              onChange={(e) => setFilters({...filters, vendor: e.target.value})}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm"
            />
            
            <Button variant="primary">Export Data</Button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ID</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Request</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Vendor</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Buyer</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Amount</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Validity</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Recommended</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredQuotes.map((quote) => (
                <tr key={quote.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{quote.id.substring(0, 8)}...</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{quote.requestId.substring(0, 8)}...</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{quote.vendor.name}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{quote.buyer.name}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">₦{quote.totalAmount.toLocaleString()}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{formatDate(quote.validUntil)}</td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <RequestStatusBadge status={quote.status.toLowerCase()} />
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {quote.isRecommended ? '✅ Yes' : 'No'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex space-x-2">
                      <Button 
                        variant="secondary" 
                        size="sm"
                        onClick={() => console.log(`Viewing quote ${quote.id}`)}
                      >
                        View
                      </Button>
                      <select
                        value={quote.status.toLowerCase()}
                        onChange={(e) => handleUpdateStatus(quote.id, e.target.value)}
                        className="border border-gray-300 rounded-md px-2 py-1 text-sm"
                      >
                        <option value="draft">Draft</option>
                        <option value="sent">Sent</option>
                        <option value="approved">Approved</option>
                        <option value="rejected">Rejected</option>
                        <option value="expired">Expired</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredQuotes.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-6 py-4 text-center text-sm text-gray-500">
                    No quotes found matching your filters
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