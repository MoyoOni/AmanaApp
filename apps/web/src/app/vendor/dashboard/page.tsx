'use client';

import { useEffect } from 'react';
import { useAuthStore } from '@/store/auth';
import { Card } from '@/components/ui/card';
import { Header } from '@/components/layout/header';
import { useQuery } from '@tanstack/react-query';
import { formatNgn } from '@/lib/status';
import Link from 'next/link';
import { QuoteStatus } from '@amana/core';

// Mock API function for vendor quotes
const getVendorQuotes = async () => {
  // In a real app, this would be an API call to get vendor quotes
  // For now, returning mock data
  return [
    {
      id: 'quote1',
      totalAmount: 1250000,
      status: QuoteStatus.SENT as string,
      validUntil: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), // 7 days from now
      request: {
        id: 'req1',
        description: 'Construction materials supply for office renovation',
        category: 'CONSTRUCTION',
      },
      createdAt: new Date().toISOString(),
    },
    {
      id: 'quote2',
      totalAmount: 850000,
      status: QuoteStatus.DRAFT as string,
      validUntil: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(), // 14 days from now
      request: {
        id: 'req2',
        description: 'AV equipment for conference room setup',
        category: 'AV_SOUND',
      },
      createdAt: new Date().toISOString(),
    },
  ];
};

export default function VendorDashboardPage() {
  const { isHydrated, isAuthenticated, user } = useAuthStore();
  const { data: quotes = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['vendor-quotes'],
    queryFn: getVendorQuotes,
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
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (!isAuthenticated || !user || user.role !== 'VENDOR') {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] p-6">
        <h2 className="text-xl font-semibold mb-4">Access Denied</h2>
        <p className="text-gray-600 mb-4">Only vendors can access this area</p>
        <Link href="/login" className="px-6 py-3 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors">
          Sign In
        </Link>
      </div>
    );
  }

  // Calculate stats
  const sentQuotes = quotes.filter(q => q.status === 'SENT').length;
  const draftQuotes = quotes.filter(q => q.status === 'DRAFT').length;
  const approvedQuotes = quotes.filter(q => q.status === 'APPROVED').length;

  return (
    <div className="p-6">
      <Header 
        title="Vendor Dashboard" 
        action={{ label: 'New Quote', href: '/vendor/quotes/new' }} 
      />

      <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="p-6">
          <h3 className="text-lg font-medium text-gray-900">Total Quotes</h3>
          <p className="text-3xl font-bold mt-2">{quotes.length}</p>
        </Card>
        
        <Card className="p-6">
          <h3 className="text-lg font-medium text-gray-900">Sent Quotes</h3>
          <p className="text-3xl font-bold mt-2">{sentQuotes}</p>
        </Card>
        
        <Card className="p-6">
          <h3 className="text-lg font-medium text-gray-900">Approved Quotes</h3>
          <p className="text-3xl font-bold mt-2">{approvedQuotes}</p>
        </Card>
      </div>

      <div className="mt-8">
        <h2 className="text-xl font-semibold mb-4">Recent Quotes</h2>
        
        {isLoading ? (
          <div className="flex justify-center items-center h-32">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
          </div>
        ) : isError ? (
          <Card className="p-6 text-center">
            <p className="text-red-500">Failed to load quotes. Please try again later.</p>
          </Card>
        ) : quotes.length === 0 ? (
          <Card className="p-6 text-center">
            <p className="text-gray-500">You haven't created any quotes yet.</p>
            <Link href="/vendor/quotes/new" className="mt-4 inline-block bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors">
              Create Your First Quote
            </Link>
          </Card>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Request</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Amount</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Valid Until</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Created</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {quotes.slice(0, 5).map((quote: any) => (
                  <tr key={quote.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <Link href={`/vendor/quotes/${quote.id}`} className="text-blue-600 hover:underline">
                        {quote.request.description.substring(0, 40)}{quote.request.description.length > 40 ? '...' : ''}
                      </Link>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {formatNgn(quote.totalAmount)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`px-2 py-1 rounded-full text-xs ${
                        quote.status === 'DRAFT' 
                          ? 'bg-yellow-100 text-yellow-800' 
                          : quote.status === 'SENT'
                            ? 'bg-blue-100 text-blue-800'
                            : quote.status === 'APPROVED'
                              ? 'bg-green-100 text-green-800'
                              : 'bg-gray-100 text-gray-800'
                      }`}>
                        {quote.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {new Date(quote.validUntil).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {new Date(quote.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            
            <div className="mt-4 text-right">
              <Link href="/vendor/quotes" className="text-blue-600 hover:underline text-sm">
                View all quotes →
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}