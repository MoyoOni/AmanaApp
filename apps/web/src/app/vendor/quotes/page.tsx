'use client';

import { useEffect, useState } from 'react';
import { useAuthStore } from '@/store/auth';
import { Card } from '@/components/ui/card';
import { Header } from '@/components/layout/header';
import { useQuery } from '@tanstack/react-query';
import { quotesApi } from '@/lib/quotes-api';
import { formatNgn } from '@/lib/status';
import Link from 'next/link';
import { QuoteStatus } from '@amana/core';

export default function VendorQuotesPage() {
  const { isHydrated, isAuthenticated, user } = useAuthStore();
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  
  const { data: quotes = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['vendor-quotes', statusFilter],
    queryFn: () => quotesApi.list(statusFilter !== 'ALL' ? statusFilter : undefined),
    enabled: isHydrated && isAuthenticated,
  });

  useEffect(() => {
    if (isHydrated && isAuthenticated) {
      refetch();
    }
  }, [isHydrated, isAuthenticated, statusFilter, refetch]);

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

  const filteredQuotes = statusFilter === 'ALL' 
    ? quotes 
    : quotes.filter(quote => quote.status === statusFilter);

  return (
    <div className="p-6">
      <Header 
        title="My Quotes" 
        action={{ label: 'New Quote', href: '/vendor/quotes/new' }} 
      />

      <div className="mt-6 mb-6">
        <div className="flex flex-wrap gap-2">
          <button 
            onClick={() => setStatusFilter('ALL')}
            className={`px-4 py-2 rounded-md text-sm font-medium ${
              statusFilter === 'ALL'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            All
          </button>
          <button 
            onClick={() => setStatusFilter(QuoteStatus.DRAFT)}
            className={`px-4 py-2 rounded-md text-sm font-medium ${
              statusFilter === QuoteStatus.DRAFT
                ? 'bg-blue-600 text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            Draft
          </button>
          <button 
            onClick={() => setStatusFilter(QuoteStatus.SENT)}
            className={`px-4 py-2 rounded-md text-sm font-medium ${
              statusFilter === QuoteStatus.SENT
                ? 'bg-blue-600 text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            Sent
          </button>
          <button 
            onClick={() => setStatusFilter(QuoteStatus.APPROVED)}
            className={`px-4 py-2 rounded-md text-sm font-medium ${
              statusFilter === QuoteStatus.APPROVED
                ? 'bg-green-600 text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            Approved
          </button>
          <button 
            onClick={() => setStatusFilter(QuoteStatus.REJECTED)}
            className={`px-4 py-2 rounded-md text-sm font-medium ${
              statusFilter === QuoteStatus.REJECTED
                ? 'bg-red-600 text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            Rejected
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
        </div>
      ) : isError ? (
        <Card className="p-6 text-center">
          <p className="text-red-500">Failed to load quotes. Please try again later.</p>
        </Card>
      ) : filteredQuotes.length === 0 ? (
        <Card className="p-6 text-center">
          <p className="text-gray-500">
            {statusFilter === 'ALL' 
              ? "You haven't created any quotes yet." 
              : `No ${statusFilter.toLowerCase()} quotes.`}
          </p>
          <Link href="/vendor/quotes/new" className="mt-4 inline-block bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors">
            Create New Quote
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
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredQuotes.map((quote: any) => (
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
                            : quote.status === 'REJECTED'
                              ? 'bg-red-100 text-red-800'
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
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <Link href={`/vendor/quotes/${quote.id}`} className="text-blue-600 hover:underline mr-4">
                      View
                    </Link>
                    {quote.status === 'DRAFT' && (
                      <>
                        <Link href={`/vendor/quotes/${quote.id}/edit`} className="text-blue-600 hover:underline mr-4">
                          Edit
                        </Link>
                        <button className="text-green-600 hover:underline">Send</button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}