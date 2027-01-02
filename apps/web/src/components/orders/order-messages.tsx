'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card } from '@/components/ui/card';
import { LoadState } from '@/components/ui/load-state';
import { MessageForm, MessageThread } from '@/components/ui/message-thread';
import { ordersApi } from '@/lib/orders-api';
import { useIsAdmin } from '@/store/auth';

const CHECK_EVERY_MS = 30_000;

export function OrderMessages({ orderId, viewer }: { orderId: string; viewer: 'buyer' | 'staff' }) {
  const isAdmin = useIsAdmin();
  const queryClient = useQueryClient();
  const queryKey = ['order-messages', orderId];
  const { data: messages, isLoading, refetch } = useQuery({
    queryKey,
    queryFn: () => ordersApi.messages(orderId),
    refetchInterval: CHECK_EVERY_MS,
  });

  if (!messages) return <LoadState isLoading={isLoading} what="the messages" onRetry={refetch} />;

  return (
    <Card className="space-y-4 p-4 sm:p-6">
      <h2 className="text-2xl font-bold">{viewer === 'buyer' ? 'Messages with Amana' : 'Messages with the buyer'}</h2>
      {messages.length === 0 ? (
        <p className="text-sm text-gray-500">
          {viewer === 'buyer' ? 'No messages yet. Ask us anything about this order.' : 'No messages yet.'}
        </p>
      ) : (
        <MessageThread
          messages={messages.map((message) => {
            const isOwn = message.isFromBuyer === (viewer === 'buyer');
            return { ...message, isOwn, author: isOwn ? 'You' : message.isFromBuyer ? 'Buyer' : 'Amana' };
          })}
        />
      )}
      {(viewer === 'buyer' || isAdmin) && (
        <MessageForm
          label="Write a message"
          onSend={async (body) => {
            await ordersApi.sendMessage(orderId, body);
            await queryClient.invalidateQueries({ queryKey });
          }}
        />
      )}
    </Card>
  );
}
