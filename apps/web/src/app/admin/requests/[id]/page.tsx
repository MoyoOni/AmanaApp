'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { QUOTE_APPROVAL_REQUEST_STATUSES } from '@amana/core';
import { ReviewRequest } from '@/components/sourcing/review-request';
import { InviteVendors } from '@/components/sourcing/invite-vendors';
import { RequestHistory } from '@/components/sourcing/request-history';
import { ShareQuotes } from '@/components/sourcing/share-quotes';
import { Card } from '@/components/ui/card';
import { LoadState } from '@/components/ui/load-state';
import { RequestStatusBadge } from '@/components/ui/status';
import { sourcingApi } from '@/lib/sourcing-api';
import { categoryLabel, formatBudget, formatDate, requestRef, urgencyLabel } from '@/lib/status';
import { useIsAdmin } from '@/store/auth';

export default function AdminRequestPage() {
  const isAdmin = useIsAdmin();
  const { id } = useParams<{ id: string }>();
  const { data: request, isLoading, refetch } = useQuery({
    queryKey: ['admin', 'sourcing', id],
    queryFn: () => sourcingApi.getRequest(id),
    retry: 1,
  });

  if (!request) return <LoadState isLoading={isLoading} what="this request" onRetry={refetch} />;

  const isOpen = isAdmin && QUOTE_APPROVAL_REQUEST_STATUSES.some((status) => status === request.status);
  const facts = [
    ['Buyer', request.buyer.name],
    ['Category', categoryLabel(request.category)],
    ['Budget', formatBudget(request.budgetMin, request.budgetMax)],
    ['Urgency', urgencyLabel(request.urgency)],
    ['Delivery', [request.deliveryAddress, request.deliveryLga, request.deliveryCity].filter(Boolean).join(', ')],
    ['Sent', formatDate(request.createdAt)],
  ];

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/requests" className="inline-flex min-h-11 items-center text-sm text-primary hover:underline">
          ← All requests
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-4xl font-extrabold leading-none">Request {requestRef(request)}</h1>
          <RequestStatusBadge status={request.status} />
        </div>
      </div>

      <Card className="p-6">
        <p className="whitespace-pre-line break-words">{request.description}</p>
        {request.bundle && <p className="mt-2 text-sm text-gray-600">Bundle: {request.bundle.name}</p>}
        <dl className="mt-4 grid grid-cols-1 gap-4 border-t border-gray-200 pt-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt className="text-gray-600">{label}</dt>
              <dd className="font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <ReviewRequest request={request} onDone={refetch} />
      <InviteVendors request={request} isOpen={isOpen} onDone={refetch} />
      {/* Starts again from the saved choice whenever it changes */}
      <ShareQuotes
        key={request.quotes.map(({ id: quoteId, status, sharedAt, isRecommended }) => [quoteId, status, sharedAt, isRecommended].join()).join()}
        request={request}
        isOpen={isOpen}
        onDone={refetch}
      />
      <RequestHistory request={request} />
    </div>
  );
}
