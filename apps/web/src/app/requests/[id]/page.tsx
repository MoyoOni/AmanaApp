'use client';

import { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth';
import { LoadState } from '@/components/ui/load-state';
import { Card } from '@/components/ui/card';
import { Header } from '@/components/layout/header';
import { useMutation, useQuery } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { toast } from 'sonner';
import { Button } from '@amana/ui';
import { QUOTE_APPROVAL_REQUEST_STATUSES } from '@amana/core';
import { requestsApi } from '@/lib/queries';
import { RejectQuote } from '@/components/quotes/reject-quote';
import { QuoteSummary } from '@/components/quotes/quote-summary';
import { RequestStatusBadge } from '@/components/ui/status';
import { EscrowNote } from '@/components/ui/trust-note';
import { canEditRequest, formatBudget, formatDate, formatNgn, categoryLabel, urgencyLabel, requestRef } from '@/lib/status';
import Link from 'next/link';
import type { RequestDetail } from '@/types';

export default function RequestDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const { isHydrated, isAuthenticated } = useAuthStore();
  const { data: request, isLoading, isError, refetch } = useQuery<RequestDetail>({
    queryKey: ['request-detail', Array.isArray(id) ? id[0] : id],
    queryFn: () => {
      const reqId = Array.isArray(id) ? id[0] : id;
      if (!reqId) throw new Error("Request ID is required");
      return requestsApi.get(reqId);
    },
    enabled: isHydrated && isAuthenticated && !!id,
  });

  useEffect(() => {
    if (isHydrated && isAuthenticated && id) {
      refetch();
    }
  }, [isHydrated, isAuthenticated, id, refetch]);

  const approveQuote = useMutation({
    mutationFn: requestsApi.approveQuote,
    onSuccess: (order) => {
      toast.success('Quote approved. Your order has been created.');
      router.push(`/dashboard/orders/${order.id}`);
    },
    onError: (error) => {
      const message = isAxiosError<{ message?: string }>(error) ? error.response?.data?.message : undefined;
      toast.error(message ?? 'The quote could not be approved. Please try again.');
    },
    onSettled: () => refetch(),
  });

  const handleApprove = (quote: { id: string; totalAmount: number }) => {
    if (!window.confirm(`Approve this quote for ${formatNgn(quote.totalAmount)}? This creates your order.`)) return;
    approveQuote.mutate(quote.id);
  };

  const canApprove = (quote: { status: string; validUntil: string | Date }) =>
    quote.status === 'SENT' &&
    QUOTE_APPROVAL_REQUEST_STATUSES.some((status) => status === request?.status) &&
    // Valid through the whole of its last day, as the API checks it
    new Date(quote.validUntil).getTime() >= new Date().setUTCHours(0, 0, 0, 0);

  if (!isHydrated) {
    return (
      <div className="flex justify-center items-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] p-6">
        <h2 className="text-xl font-semibold mb-4">Please sign in to view this request</h2>
        <Link href="/login" className="px-6 py-3 bg-primary text-white rounded-md hover:bg-primary-dark transition-colors">
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <Header 
        title="Request Details" 
        action={{ label: 'Back to Requests', href: '/dashboard/requests' }} 
      />

      {isLoading ? (
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
        </div>
      ) : isError ? (
        <LoadState isLoading={false} what="this request" onRetry={refetch} />
      ) : !request ? (
        <Card className="p-6 text-center">
          <p className="text-gray-500">Request not found.</p>
        </Card>
      ) : (
        <div className="space-y-6">
          <Card className="p-6">
            <div className="flex justify-between items-start">
              <div>
                <h2 className="text-xl font-semibold mb-2">Request {requestRef(request)}</h2>
                <div className="flex items-center gap-3 mb-4">
                  <RequestStatusBadge status={request.status} />
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800">
                    {categoryLabel(request.category)}
                  </span>
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-purple-100 text-purple-800">
                    {urgencyLabel(request.urgency)}
                  </span>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm text-gray-500">Created</p>
                <p>{new Date(request.createdAt).toLocaleDateString()}</p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <h3 className="text-sm font-medium text-gray-500">Budget</h3>
                <p className="font-medium">
                  {formatBudget(request.budgetMin, request.budgetMax)}
                </p>
              </div>
              <div>
                <h3 className="text-sm font-medium text-gray-500">Location</h3>
                <p className="font-medium">{request.deliveryLga}, {request.deliveryCity}</p>
              </div>
            </div>
          </Card>

          <Card className="p-6">
            <h3 className="text-lg font-medium mb-4">Request Details</h3>
            <div className="prose max-w-none">
              <p className="whitespace-pre-line">{request.description}</p>
              {request.bundle && <p className="mt-3 text-sm text-gray-500">Bundle: {request.bundle.name}</p>}
            </div>
          </Card>

          <Card className="p-6">
            <h3 className="text-lg font-medium mb-4">Delivery Information</h3>
            <div className="space-y-3">
              <div>
                <h4 className="text-sm font-medium text-gray-500">Address</h4>
                <p>{request.deliveryAddress}</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <h4 className="text-sm font-medium text-gray-500">City</h4>
                  <p>{request.deliveryCity}</p>
                </div>
                <div>
                  <h4 className="text-sm font-medium text-gray-500">LGA</h4>
                  <p>{request.deliveryLga}</p>
                </div>
              </div>
            </div>
          </Card>

          {request.quotes && request.quotes.length > 0 && (
            <Card className="p-6">
              <h3 className="text-lg font-medium mb-4">Received Quotes ({request.quotes.length})</h3>
              <div className="space-y-4">
                {request.quotes.map((quote) => (
                  <div key={quote.id} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex justify-between items-start gap-4 mb-4">
                      <div className="min-w-0">
                        <h4 className="font-medium break-words">{quote.vendor?.legalName ?? 'Vendor quote'}</h4>
                        {quote.isRecommended && <p className="text-sm font-medium text-green-800">Recommended by Amana</p>}
                        <p className="text-sm text-gray-500">Valid until {formatDate(quote.validUntil)}</p>
                      </div>
                      <RequestStatusBadge status={quote.status} />
                    </div>
                    <QuoteSummary quote={quote} />
                    {quote.rejectionReason && (
                      <p className="mt-3 text-sm text-gray-600 break-words">Your reason: {quote.rejectionReason}</p>
                    )}
                    {canApprove(quote) && (
                      <div className="mt-3 flex flex-col items-end gap-3">
                        <EscrowNote />
                        <div className="flex w-full flex-wrap justify-end gap-3">
                          <RejectQuote
                            requestId={request.id}
                            quoteId={quote.id}
                            disabled={approveQuote.isPending}
                            onDone={refetch}
                          />
                          <Button onClick={() => handleApprove(quote)} disabled={approveQuote.isPending}>
                            Approve Quote
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}

          <div className="flex justify-end gap-3 pt-4">
            {canEditRequest(request.status) && (
              <Link
                href={`/requests/${request.id}/edit`}
                className="inline-flex min-h-11 items-center px-4 py-2 border border-primary text-primary rounded-md hover:bg-blue-50"
              >
                {request.status === 'DRAFT' ? 'Finish and submit' : 'Edit request'}
              </Link>
            )}
            <Link 
              href={`/dashboard`} 
              className="inline-flex min-h-11 items-center px-4 py-2 bg-primary text-white rounded-md hover:bg-primary-dark"
            >
              Back to Dashboard
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}