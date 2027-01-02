'use client';

import { useEffect, useState } from 'react';
import { useAuthStore } from '@/store/auth';
import { LoadState } from '@/components/ui/load-state';
import { Card } from '@/components/ui/card';
import { Header } from '@/components/layout/header';
import { useQuery } from '@tanstack/react-query';
import { useQuoteActions } from '@/components/quotes/use-quote-actions';
import { RequestStatusBadge } from '@/components/ui/status';
import { quotesApi } from '@/lib/quotes-api';
import { formatNgn } from '@/lib/status';
import Link from 'next/link';
import { QuoteStatus } from '@amana/core';

export default function VendorQuotesPage() {
  const { isHydrated, isAuthenticated, user } = useAuthStore();
  const { act, isPending } = useQuoteActions();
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
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!isAuthenticated || !user || user.role !== 'VENDOR') {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] p-6">
        <h2 className="text-xl font-semibold mb-4">Access Denied</h2>
        <p className="text-gray-600 mb-4">Only vendors can access this area</p>
        <Link href="/login" className="px-6 py-3 bg-primary text-white rounded-md hover:bg-primary-dark transition-colors">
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
        action={{ label: 'Requests to Quote', href: '/vendor/requests' }} 
      />

      <div className="mt-6 mb-6">
        <div className="flex flex-wrap gap-2">
          <button 
            onClick={() => setStatusFilter('ALL')}
            className={`px-4 py-2 rounded-md text-sm font-medium ${
              statusFilter === 'ALL'
                ? 'bg-primary text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            All
          </button>
          <button 
            onClick={() => setStatusFilter(QuoteStatus.DRAFT)}
            className={`px-4 py-2 rounded-md text-sm font-medium ${
              statusFilter === QuoteStatus.DRAFT
                ? 'bg-primary text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            Draft
          </button>
          <button 
            onClick={() => setStatusFilter(QuoteStatus.SENT)}
            className={`px-4 py-2 rounded-md text-sm font-medium ${
              statusFilter === QuoteStatus.SENT
                ? 'bg-primary text-white'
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
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
        </div>
      ) : isError ? (
        <LoadState isLoading={false} what="your quotes" onRetry={refetch} />
      ) : filteredQuotes.length === 0 ? (
        <Card className="p-6 text-center">
          <p className="text-gray-500">
            {statusFilter === 'ALL' 
              ? "You haven't created any quotes yet." 
              : `No ${statusFilter.toLowerCase()} quotes.`}
          </p>
          <Link href="/vendor/requests" className="mt-4 inline-block bg-primary text-white px-4 py-2 rounded-md hover:bg-primary-dark transition-colors">
            See your requests
          </Link>
        </Card>
      ) : (
        <div className="overflow-x-auto">
          <table className="phone-cards min-w-full divide-y divide-gray-200">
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
              {filteredQuotes.map((quote) => (
                <tr key={quote.id} className="hover:bg-gray-50">
                  <td data-label="Request" className="px-6 py-4 whitespace-nowrap">
                    <Link href={`/vendor/quotes/${quote.id}`} className="text-primary hover:underline">
                      {quote.request.description.substring(0, 40)}{quote.request.description.length > 40 ? '...' : ''}
                    </Link>
                  </td>
                  <td data-label="Amount" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {formatNgn(quote.totalAmount)}
                  </td>
                  <td data-label="Status" className="px-6 py-4 whitespace-nowrap">
                    <RequestStatusBadge status={quote.status} />
                  </td>
                  <td data-label="Valid Until" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {new Date(quote.validUntil).toLocaleDateString()}
                  </td>
                  <td data-label="Created" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {new Date(quote.createdAt).toLocaleDateString()}
                  </td>
                  <td data-label="Actions" className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <Link href={`/vendor/quotes/${quote.id}`} className="text-primary hover:underline mr-4">
                      View
                    </Link>
                    {quote.status === 'DRAFT' && (
                      <>
                        <Link href={`/vendor/quotes/${quote.id}/edit`} className="text-primary hover:underline mr-4">
                          Edit
                        </Link>
                        <button
                          className="text-green-600 hover:underline disabled:opacity-50"
                          disabled={isPending}
                          onClick={() => act(quote, 'send')}
                        >
                          Send
                        </button>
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