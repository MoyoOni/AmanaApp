'use client';

import Link from 'next/link';
import { toast } from 'sonner';
import { Card } from '@/components/ui/card';
import { RequestStatusBadge } from '@/components/ui/status';
import { adminApi } from '@/lib/admin-api';
import { QUOTE_STAFF_STEPS, QuoteStatus } from '@amana/core';
import { LoadState } from '@/components/ui/load-state';
import { Pager } from '@/components/ui/pager';
import { usePagedList } from '@/lib/use-paged-list';
import { errorMessage } from '@/lib/api';
import { readableCode, requestRef, formatDate } from '@/lib/status';
import { useIsAdmin } from '@/store/auth';

const nextSteps = (status: string): readonly string[] => QUOTE_STAFF_STEPS[status as keyof typeof QUOTE_STAFF_STEPS] ?? [];

export default function AdminQuotesPage() {
  const isAdmin = useIsAdmin();
  const { rows: quotes, filters, setFilters, refresh, isLoading, loadFailed, pager } = usePagedList('quotes', adminApi.getAllQuotes, {
    status: 'all',
    vendor: '',
  });

  const handleUpdateStatus = async (id: string, newStatus: string) => {
    const warning = newStatus === QuoteStatus.DRAFT ? ' It goes back to the vendor, and the buyer no longer sees it.' : ' This cannot be undone.';
    if (!window.confirm(`Change this quote to ${readableCode(newStatus)}?${warning}`)) return;

    try {
      await adminApi.updateQuoteStatus(id, newStatus);
      await refresh();
    } catch (error) {
      toast.error(errorMessage(error, 'The quote could not be changed. Please try again.'));
    }
  };

  if (isLoading) {
    return (
      <>
        <div className="flex items-center justify-center h-64">
          <p>Loading quotes...</p>
        </div>
      </>
    );
  }

  if (loadFailed) {
    return <LoadState isLoading={false} what="the quotes" onRetry={refresh} />;
  }

  return (
    <>
      <div className="mb-6">
        <h1 className="text-4xl font-extrabold leading-none">Manage Quotes</h1>
        <p className="mt-2 text-gray-600">Review and curate vendor quotes</p>
      </div>

      <Card className="p-6 mb-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
          <h2 className="text-2xl font-bold">All Quotes</h2>
          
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
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Request</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Vendor</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Buyer</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Amount</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Validity</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Recommended</th>
                {isAdmin && <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>}
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {quotes.map((quote) => (
                <tr key={quote.id} className="hover:bg-gray-50">
                  <td title={quote.requestId} data-label="Request" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    <Link href={`/admin/requests/${quote.requestId}`} className="text-primary hover:underline">{requestRef(quote.request)}</Link>
                  </td>
                  <td data-label="Vendor" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{quote.vendor?.legalName ?? 'N/A'}</td>
                  <td data-label="Buyer" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{quote.request.buyer.name}</td>
                  <td data-label="Amount" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">₦{quote.totalAmount.toLocaleString()}</td>
                  <td data-label="Validity" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{formatDate(quote.validUntil)}</td>
                  <td data-label="Status" className="px-6 py-4 whitespace-nowrap">
                    <RequestStatusBadge status={quote.status} />
                    {quote.rejectionReason && (
                      <p className="mt-1 max-w-xs whitespace-normal break-words text-sm text-gray-600">{quote.rejectionReason}</p>
                    )}
                    {quote.changeRequest && (
                      <p className="mt-1 max-w-xs whitespace-normal break-words text-sm">The buyer asks: {quote.changeRequest}</p>
                    )}
                  </td>
                  <td data-label="Recommended" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {quote.isRecommended ? 'Yes' : 'No'}
                  </td>
                  {isAdmin && (
                    <td data-label="Actions" className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex space-x-2">
                        <select aria-label="Change status"
                          value={quote.status}
                          disabled={nextSteps(quote.status).length === 0}
                          onChange={(e) => handleUpdateStatus(quote.id, e.target.value)}
                          className="border border-gray-300 rounded-md px-2 py-1 text-sm"
                        >
                          {[quote.status, ...nextSteps(quote.status)].map((status) => (
                            <option key={status} value={status}>
                              {readableCode(status)}
                            </option>
                          ))}
                        </select>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
              {quotes.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-6 py-4 text-center text-sm text-gray-500">
                    No quotes found matching your filters
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Pager {...pager} />
      </Card>
    </>
  );
}