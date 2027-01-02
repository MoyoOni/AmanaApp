'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@amana/ui';
import { DisputeSeverity, OPEN_DISPUTE_STATUSES } from '@amana/core';
import { SettleDispute } from '@/components/disputes/settle-dispute';
import { RecordFiles } from '@/components/files/record-files';
import { Card } from '@/components/ui/card';
import { LoadState } from '@/components/ui/load-state';
import { MessageForm, MessageThread } from '@/components/ui/message-thread';
import { RequestStatusBadge } from '@/components/ui/status';
import { errorMessage } from '@/lib/api';
import { disputesApi, OUTCOMES, PROBLEMS } from '@/lib/disputes-api';
import { filesApi } from '@/lib/files-api';
import { formatDate, formatDateTime, formatNgn, orderRef, readableCode } from '@/lib/status';
import { useIsAdmin } from '@/store/auth';

export default function AdminDisputePage() {
  const { id } = useParams<{ id: string }>();
  const isAdmin = useIsAdmin();
  const { data: dispute, isLoading, refetch } = useQuery({
    queryKey: ['admin', 'disputes', 'detail', id],
    queryFn: () => disputesApi.get(id),
    refetchOnMount: 'always',
  });
  const change = useMutation({
    mutationFn: (run: () => Promise<unknown>) => run(),
    onError: (error) => toast.error(errorMessage(error, 'This could not be changed. Please try again.')),
    onSettled: () => refetch(),
  });

  if (!dispute) return <LoadState isLoading={isLoading} what="this dispute" onRetry={refetch} />;

  const canWork = isAdmin && OPEN_DISPUTE_STATUSES.some((status) => status === dispute.status);
  const sides = [
    { side: 'BUYER', name: dispute.order.buyer.name, role: 'buyer' },
    { side: 'VENDOR', name: dispute.order.quote.vendor?.legalName ?? 'No vendor', role: 'vendor' },
  ] as const;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/disputes" className="inline-flex min-h-11 items-center text-sm text-primary hover:underline">
          ← All disputes
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-4xl font-extrabold leading-none">Dispute on {orderRef(dispute.order)}</h1>
          <RequestStatusBadge status={dispute.status} />
        </div>
      </div>

      <Card className="p-4 sm:p-6">
        <h2 className="text-2xl font-bold">{PROBLEMS[dispute.type]}</h2>
        <p className="mt-2 max-w-[70ch] whitespace-pre-line break-words">{dispute.description}</p>
        <dl className="mt-4 grid gap-4 border-t border-gray-200 pt-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['Reported by', `${dispute.raisedBy.name} (${readableCode(dispute.raisedBy.role)}), ${formatDateTime(dispute.createdAt)}`],
            ['Buyer', dispute.order.buyer.name],
            ['Vendor', dispute.order.quote.vendor?.legalName ?? 'None'],
            ['Order total', formatNgn(dispute.order.totalAmount)],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-gray-600">{label}</dt>
              <dd className="break-words font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          <label className="flex min-h-11 items-center gap-2">
            Severity
            <select
              value={dispute.severity}
              disabled={!canWork || change.isPending}
              onChange={(event) => {
                const severity = event.target.value;
                change.mutate(() => disputesApi.setSeverity(id, severity));
              }}
              className="rounded-md border border-gray-300 px-2 py-1"
            >
              {Object.values(DisputeSeverity).map((severity) => (
                <option key={severity} value={severity}>
                  {readableCode(severity)}
                </option>
              ))}
            </select>
          </label>
          <Link href={`/admin/orders/${dispute.order.id}/documents`} className="inline-flex min-h-11 items-center text-primary hover:underline">
            Order documents
          </Link>
          <Link href={`/admin/requests/${dispute.order.requestId}`} className="inline-flex min-h-11 items-center text-primary hover:underline">
            Request and quote
          </Link>
          {canWork && dispute.status === 'OPEN' && (
            <Button size="sm" className="ml-auto min-h-11" loading={change.isPending} onClick={() => change.mutate(() => disputesApi.investigate(id))}>
              Start looking into it
            </Button>
          )}
        </div>
      </Card>

      {dispute.outcome && (
        <Card className="p-4 sm:p-6">
          <h2 className="text-2xl font-bold">Decision</h2>
          <p className="mt-2 font-medium">{OUTCOMES[dispute.outcome]}</p>
          {dispute.refundAmount !== null && <p>Agreed refund: {formatNgn(dispute.refundAmount)}</p>}
          <p className="mt-1 max-w-[70ch] whitespace-pre-line break-words">{dispute.resolution}</p>
          {dispute.resolvedAt && <p className="mt-1 text-sm text-gray-600">{formatDate(dispute.resolvedAt)}</p>}
        </Card>
      )}

      <Card className="p-4 sm:p-6">
        <h2 className="text-2xl font-bold">Photos and files</h2>
        <p className="mb-4 mt-1 max-w-[70ch] text-sm text-gray-600">
          The vendor sees only what you share here. Keep back anything that shows the buyer&rsquo;s phone number.
        </p>
        <RecordFiles
          owner="disputes"
          ownerId={dispute.id}
          files={dispute.attachments}
          canAdd={canWork}
          empty="No files yet."
          control={(file) => (
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={file.sharedWithVendors}
                disabled={!isAdmin || change.isPending}
                onChange={(event) => {
                  const shared = event.target.checked;
                  change.mutate(() => filesApi.share(file.id, shared));
                }}
              />
              Share with the vendor
            </label>
          )}
        />
      </Card>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        {sides.map(({ side, name, role }) => {
          const replies = dispute.replies.filter((reply) => reply.side === side);
          return (
            <Card key={side} className="space-y-4 p-4 sm:p-6">
              <div>
                <h2 className="text-2xl font-bold">Messages with the {role}</h2>
                <p className="break-words text-sm text-gray-600">{name}. Only this side sees them.</p>
              </div>
              {replies.length === 0 ? (
                <p className="text-sm text-gray-600">No messages yet.</p>
              ) : (
                <MessageThread
                  messages={replies.map(({ author, ...reply }) => ({ ...reply, author: author.name, isOwn: author.role === 'ADMIN' }))}
                />
              )}
              {canWork && (
                <MessageForm
                  label={`Write to the ${role}`}
                  onSend={async (body) => {
                    await disputesApi.reply(id, body, side);
                    await refetch();
                  }}
                />
              )}
            </Card>
          );
        })}
      </div>

      {canWork && <SettleDispute dispute={dispute} onDone={refetch} />}
    </div>
  );
}
