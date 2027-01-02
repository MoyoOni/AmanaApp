'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@amana/ui';
import { QUOTE_APPROVAL_REQUEST_STATUSES } from '@amana/core';
import { RecordFiles } from '@/components/files/record-files';
import { BuyerPage } from '@/components/layout/buyer-page';
import { StageTrack } from '@/components/projects/stage-track';
import { QuoteCompare } from '@/components/quotes/quote-compare';
import { Card } from '@/components/ui/card';
import { LinkButton } from '@/components/ui/link-button';
import { LoadState } from '@/components/ui/load-state';
import { RequestStatusBadge } from '@/components/ui/status';
import { errorMessage } from '@/lib/api';
import { ordersApi } from '@/lib/orders-api';
import { requestsApi } from '@/lib/queries';
import { orderStage, requestStage } from '@/lib/stages';
import { canEditRequest, categoryLabel, formatBudget, formatDate, requestRef, requestTitle, urgencyLabel } from '@/lib/status';

const BACK = { label: 'Requests', href: '/dashboard/requests' };

export default function RequestDetailPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { data: request, isLoading, refetch } = useQuery({
    queryKey: ['request-detail', id],
    queryFn: () => requestsApi.get(id),
    refetchOnMount: 'always',
  });
  const { data: orders } = useQuery({ queryKey: ['orders'], queryFn: ordersApi.list });
  const cancel = useMutation({
    mutationFn: () => requestsApi.cancel(id),
    onSuccess: () => toast.success('Request cancelled.'),
    onError: (error) => toast.error(errorMessage(error, 'The request could not be cancelled. Please try again.')),
    onSettled: () => {
      refetch();
      queryClient.invalidateQueries({ queryKey: ['my-requests'] });
    },
  });

  if (!request) {
    return (
      <BuyerPage title="Your request" back={BACK}>
        <LoadState isLoading={isLoading} what="this request" onRetry={refetch} />
      </BuyerPage>
    );
  }

  const order = orders?.find((candidate) => candidate.request.id === request.id);
  const facts = [
    ['Budget', formatBudget(request.budgetMin, request.budgetMax)],
    ['Timing', urgencyLabel(request.urgency)],
    ['Deliver to', [request.deliveryAddress, request.deliveryLga, request.deliveryCity].filter(Boolean).join(', ') || 'Not specified'],
    ...(request.bundle ? [['Bundle', request.bundle.name]] : []),
  ];

  return (
    <BuyerPage
      title={requestTitle(request.description)}
      intro={`${requestRef(request)} · ${categoryLabel(request.category)} · ${formatDate(request.createdAt)}`}
      back={BACK}
    >
      <Card className="space-y-5 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <RequestStatusBadge status={request.status} />
          {order && <LinkButton href={`/dashboard/orders/${order.id}`}>View your order</LinkButton>}
          {canEditRequest(request.status) && (
            <LinkButton href={`/requests/${request.id}/edit`} variant={request.status === 'DRAFT' ? 'primary' : 'secondary'}>
              {request.status === 'DRAFT' ? 'Finish and submit' : 'Edit request'}
            </LinkButton>
          )}
        </div>
        <StageTrack done={(order ? orderStage(order.status) : requestStage(request.status)).done} />
        {QUOTE_APPROVAL_REQUEST_STATUSES.some((status) => status === request.status) && (
          <Button
            variant="ghost"
            className="min-h-11 px-0 underline underline-offset-4"
            loading={cancel.isPending}
            onClick={() => window.confirm('Cancel this request? We will stop looking for quotes. This cannot be undone.') && cancel.mutate()}
          >
            Cancel request
          </Button>
        )}
      </Card>

      {request.quotes && request.quotes.length > 0 && <QuoteCompare request={request} quotes={request.quotes} onChange={refetch} />}

      <section aria-labelledby="asked" className="rounded-lg bg-white">
        <div className="p-4 sm:p-6">
          <h2 id="asked" className="text-2xl font-bold">
            What you asked for
          </h2>
          <p className="mt-2 max-w-[70ch] whitespace-pre-line break-words">{request.description || 'Nothing written yet.'}</p>
        </div>
        <dl className="divide-y-2 divide-surface border-t-2 border-surface">
          {facts.map(([label, value]) => (
            <div key={label} className="grid grid-cols-[6rem_1fr] gap-3 px-4 py-3 sm:px-6">
              <dt className="text-gray-600">{label}</dt>
              <dd className="min-w-0 break-words font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <Card className="p-4 sm:p-6">
        <h2 className="mb-3 text-2xl font-bold">Files</h2>
        <RecordFiles
          owner="requests"
          ownerId={request.id}
          files={request.attachments ?? []}
          canAdd={canEditRequest(request.status)}
          canRemove={canEditRequest(request.status)}
          empty={canEditRequest(request.status) ? 'Add a BOQ, drawing or photo to help us find the right quotes.' : 'No files were added.'}
        />
      </Card>
    </BuyerPage>
  );
}
