'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { OPEN_DISPUTE_STATUSES } from '@amana/core';
import { RecordFiles } from '@/components/files/record-files';
import { Card } from '@/components/ui/card';
import { LoadState } from '@/components/ui/load-state';
import { MessageForm, MessageThread } from '@/components/ui/message-thread';
import { RequestStatusBadge } from '@/components/ui/status';
import { disputesApi, OUTCOMES, PROBLEMS, type OrderDispute } from '@/lib/disputes-api';
import { formatDate, formatNgn } from '@/lib/status';

type Viewer = 'buyer' | 'vendor';

export const disputesKey = (orderId: string) => ['order-disputes', orderId];

function raisedBy({ isYours, raisedByRole }: OrderDispute) {
  if (isYours) return 'you';
  return raisedByRole === 'ADMIN' ? 'Amana' : `the ${raisedByRole.toLowerCase()}`;
}

// Problems on one order, as its buyer or vendor sees them
export function OrderDisputes({ orderId, viewer }: { orderId: string; viewer: Viewer }) {
  const queryClient = useQueryClient();
  const { data: disputes, isLoading, refetch } = useQuery({
    queryKey: disputesKey(orderId),
    queryFn: () => disputesApi.forOrder(orderId),
    refetchOnMount: 'always',
  });

  if (!disputes) return isLoading ? null : <LoadState isLoading={false} what="the problems reported on this order" onRetry={refetch} />;

  return disputes.map((dispute) => {
    const isOpen = OPEN_DISPUTE_STATUSES.some((status) => status === dispute.status);
    return (
      <Card key={dispute.id} className="space-y-5 p-4 sm:p-6">
        <div>
          <div className="flex items-start justify-between gap-4">
            <h2 className="text-2xl font-bold">{PROBLEMS[dispute.type]}</h2>
            <RequestStatusBadge status={dispute.status} />
          </div>
          <p className="text-sm text-gray-600">
            Reported by {raisedBy(dispute)} on {formatDate(dispute.createdAt)}
          </p>
          <p className="mt-3 max-w-[70ch] whitespace-pre-line break-words">{dispute.description}</p>
        </div>

        {isOpen ? (
          <p className="max-w-[70ch] font-medium">
            {viewer === 'buyer'
              ? 'Your money stays with Amana until this is settled. We will write to you here.'
              : 'Your payment waits until this is settled. Tell us your side below, and add photos if you have them.'}
          </p>
        ) : (
          dispute.outcome && (
            <div className="rounded-lg bg-surface p-4">
              <h3 className="font-sans text-base font-semibold">Decision: {OUTCOMES[dispute.outcome]}</h3>
              {dispute.refundAmount !== null && (
                <p className="mt-1">
                  {formatNgn(dispute.refundAmount)} goes back to the buyer.
                  {viewer === 'vendor' && ' The 5% fee and your payment are worked out from what is left.'}
                </p>
              )}
              <p className="mt-1 max-w-[70ch] whitespace-pre-line break-words">{dispute.resolution}</p>
            </div>
          )
        )}

        {(isOpen || dispute.files.length > 0) && (
          <div>
            <h3 className="mb-2 font-sans text-base font-semibold">Photos and files</h3>
            <RecordFiles
              owner="disputes"
              ownerId={dispute.id}
              files={dispute.files}
              canAdd={isOpen}
              empty="None yet. Photos help us decide faster."
              addedBy={(file) => (file.isYours ? 'Added by you' : 'Shared by Amana')}
            />
          </div>
        )}

        {(isOpen || dispute.replies.length > 0) && (
          <div className="space-y-4">
            <div>
              <h3 className="font-sans text-base font-semibold">Messages with Amana about this</h3>
              <p className="text-sm text-gray-600">The {viewer === 'buyer' ? 'vendor' : 'buyer'} does not see these.</p>
            </div>
            {dispute.replies.length > 0 && (
              <MessageThread
                messages={dispute.replies.map((reply) => ({ ...reply, isOwn: !reply.isFromAmana, author: reply.isFromAmana ? 'Amana' : 'You' }))}
              />
            )}
            {isOpen && (
              <MessageForm
                label="Write to Amana about this problem"
                onSend={async (body) => {
                  await disputesApi.reply(dispute.id, body);
                  await queryClient.invalidateQueries({ queryKey: disputesKey(orderId) });
                }}
              />
            )}
          </div>
        )}
      </Card>
    );
  });
}
