'use client';

import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { Card } from '@/components/ui/card';
import { RequestStatusBadge } from '@/components/ui/status';
import { adminApi, type AdminQuote } from '@/lib/admin-api';
import { OPEN_QUOTE_STATUSES, QuoteStatus } from '@amana/core';
import { LoadState } from '@/components/ui/load-state';
import { errorMessage } from '@/lib/api';
import { readableCode } from '@/lib/status';

const isOpen = (status: string) => OPEN_QUOTE_STATUSES.some((open) => open === status);

export default function AdminQuotesPage() {
  const [quotes, setQuotes] = useState<AdminQuote[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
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
        setLoadFailed(false);
      } catch {
        setLoadFailed(true);
      } finally {
        setLoading(false);
      }
    };

    fetchQuotes();
  }, [filters.status, filters.vendor, attempt]);

  const handleUpdateStatus = async (id: string, newStatus: string) => {
    const warning = isOpen(newStatus) ? '' : ' This cannot be undone.';
    if (!window.confirm(`Change this quote to ${readableCode(newStatus)}?${warning}`)) return;

    try {
      await adminApi.updateQuoteStatus(id, newStatus);
      // Update the local state
      setQuotes(quotes.map(quote => 
        quote.id === id ? { ...quote, status: newStatus } : quote
      ));
    } catch (error) {
      toast.error(errorMessage(error, 'The quote could not be changed. Please try again.'));
    }
  };

  const filteredQuotes = quotes.filter(quote => {
    return (
      (filters.status === 'all' || quote.status === filters.status) &&
      (!filters.vendor || quote.vendor?.legalName.toLowerCase().includes(filters.vendor.toLowerCase()))
    );
  });

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString();
  };

  if (loading) {
    return (
      <>
        <div className="flex items-center justify-center h-64">
          <p>Loading quotes...</p>
        </div>
      </>
    );
  }

  if (loadFailed) {
    return <LoadState isLoading={false} what="the quotes" onRetry={() => setAttempt((count) => count + 1)} />;
  }

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Manage Quotes</h1>
        <p className="text-gray-600">Review and curate vendor quotes</p>
      </div>

      <Card className="p-6 mb-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
          <h2 className="text-xl font-semibold">All Quotes</h2>
          
          <div className="flex flex-wrap gap-3">
            <select aria-label="Filter by status" 
              value={filters.status}
              onChange={(e) => setFilters({...filters, status: e.target.value})}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm"
            >
              <option value="all">All Statuses</option>
              {Object.values(QuoteStatus).map((status) => (
                <option key={status} value={status}>
                  {readableCode(status)}
                </option>
              ))}
            </select>
            
            <input aria-label="Filter by vendor"
              type="text"
              placeholder="Filter by vendor..."
              value={filters.vendor}
              onChange={(e) => setFilters({...filters, vendor: e.target.value})}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="phone-cards min-w-full divide-y divide-gray-200">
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
                  <td data-label="ID" className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{quote.id.substring(0, 8)}...</td>
                  <td data-label="Request" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{quote.requestId.substring(0, 8)}...</td>
                  <td data-label="Vendor" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{quote.vendor?.legalName ?? 'N/A'}</td>
                  <td data-label="Buyer" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{quote.request.buyer.name}</td>
                  <td data-label="Amount" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">₦{quote.totalAmount.toLocaleString()}</td>
                  <td data-label="Validity" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{formatDate(quote.validUntil)}</td>
                  <td data-label="Status" className="px-6 py-4 whitespace-nowrap">
                    <RequestStatusBadge status={quote.status} />
                    {quote.rejectionReason && (
                      <p className="mt-1 max-w-xs whitespace-normal break-words text-sm text-gray-600">{quote.rejectionReason}</p>
                    )}
                  </td>
                  <td data-label="Recommended" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {quote.isRecommended ? '✅ Yes' : 'No'}
                  </td>
                  <td data-label="Actions" className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex space-x-2">
                      <select aria-label="Change status"
                        value={quote.status}
                        disabled={!isOpen(quote.status)}
                        onChange={(e) => handleUpdateStatus(quote.id, e.target.value)}
                        className="border border-gray-300 rounded-md px-2 py-1 text-sm"
                      >
                        {/* Only the buyer's approval can set Approved, because it creates the order */}
                        {Object.values(QuoteStatus).filter((status) => status !== QuoteStatus.APPROVED || status === quote.status).map((status) => (
                          <option key={status} value={status}>
                            {readableCode(status)}
                          </option>
                        ))}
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
    </>
  );
}