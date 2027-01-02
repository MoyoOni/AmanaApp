'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { OPEN_QUOTE_STATUSES } from '@amana/core';
import { RecordFiles } from '@/components/files/record-files';
import { Header } from '@/components/layout/header';
import { Card } from '@/components/ui/card';
import { LoadState } from '@/components/ui/load-state';
import { RequestStatusBadge } from '@/components/ui/status';
import { sourcingApi, type VendorInvitation } from '@/lib/sourcing-api';
import { categoryLabel, formatDate, requestRef, urgencyLabel } from '@/lib/status';

export default function VendorRequestsPage() {
  const { data: invitations, isLoading, refetch } = useQuery({ queryKey: ['vendor-quotes', 'invitations'], queryFn: sourcingApi.getInvitations });

  return (
    <div className="mx-auto max-w-4xl">
      <Header title="Requests" />
      {!invitations ? (
        <LoadState isLoading={isLoading} what="your requests" onRetry={refetch} />
      ) : (
        <div className="mt-6 space-y-4">
          <p className="text-gray-600">Requests Amana has invited you to quote on.</p>
          {invitations.length === 0 && (
            <Card className="p-6 text-center text-gray-600">No requests yet. They appear here when Amana invites you.</Card>
          )}
          {invitations.map((invitation) => (
            <InvitationCard key={invitation.id} invitation={invitation} />
          ))}
        </div>
      )}
    </div>
  );
}

function InvitationCard({ invitation: { request, deadline, notes, quotes, isOpen } }: { invitation: VendorInvitation }) {
  const hasOpenQuote = quotes.some(({ status }) => OPEN_QUOTE_STATUSES.some((open) => open === status));
  return (
    <Card className="p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="font-semibold">
          {requestRef(request)} · {categoryLabel(request.category)}
        </h2>
        <p className="text-sm font-medium">{isOpen ? `Reply by ${formatDate(deadline)}` : 'Closed'}</p>
      </div>
      <p className="mt-2 whitespace-pre-line break-words">{request.description}</p>
      <p className="mt-2 text-sm text-gray-600">
        {[request.deliveryLga, request.deliveryCity].filter(Boolean).join(', ')} · {urgencyLabel(request.urgency)}
      </p>
      {request.items.length > 0 && (
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
          {request.items.map((item) => (
            <li key={item.id}>
              {item.quantity} {item.unit} {item.description}
              {item.specification && <span className="text-gray-600"> ({item.specification})</span>}
            </li>
          ))}
        </ul>
      )}
      {request.attachments.length > 0 && (
        <div className="mt-4">
          <h3 className="mb-2 font-medium">Files</h3>
          <RecordFiles owner="requests" ownerId={request.id} files={request.attachments} empty="" />
        </div>
      )}
      {notes && <p className="mt-3 whitespace-pre-line break-words rounded-lg bg-gray-50 p-3 text-sm">Note from Amana: {notes}</p>}
      <div className="mt-4 flex flex-wrap items-center justify-end gap-4">
        {quotes.map(({ id, status }) => (
          <Link key={id} href={`/vendor/quotes/${id}`} className="inline-flex min-h-11 items-center gap-2 text-sm text-primary hover:underline">
            Your quote <RequestStatusBadge status={status} />
          </Link>
        ))}
        {isOpen && !hasOpenQuote && (
          <Link
            href={`/vendor/quotes/new?requestId=${request.id}`}
            className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 font-medium text-white hover:opacity-90"
          >
            Write a quote
          </Link>
        )}
      </div>
    </Card>
  );
}
