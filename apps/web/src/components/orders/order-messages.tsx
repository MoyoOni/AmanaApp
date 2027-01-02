'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@amana/ui';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { LoadState } from '@/components/ui/load-state';
import { Textarea } from '@/components/ui/textarea';
import { errorMessage } from '@/lib/api';
import { ordersApi } from '@/lib/orders-api';
import { formatDateTime } from '@/lib/status';

const CHECK_EVERY_MS = 30_000;

export function OrderMessages({ orderId, viewer }: { orderId: string; viewer: 'buyer' | 'staff' }) {
  const queryClient = useQueryClient();
  const queryKey = ['order-messages', orderId];
  const [body, setBody] = useState('');
  const { data: messages, isLoading, refetch } = useQuery({
    queryKey,
    queryFn: () => ordersApi.messages(orderId),
    refetchInterval: CHECK_EVERY_MS,
  });
  const send = useMutation({
    mutationFn: () => ordersApi.sendMessage(orderId, body),
    onSuccess: () => {
      setBody('');
      return queryClient.invalidateQueries({ queryKey });
    },
    onError: (error) => toast.error(errorMessage(error, 'Your message could not be sent. Please try again.')),
  });

  if (!messages) return <LoadState isLoading={isLoading} what="the messages" onRetry={refetch} />;

  return (
    <Card className="p-4 sm:p-6">
      <h2 className="text-lg font-medium">{viewer === 'buyer' ? 'Messages with Amana' : 'Messages with the buyer'}</h2>
      {messages.length === 0 ? (
        <p className="mt-3 text-sm text-gray-500">
          {viewer === 'buyer' ? 'No messages yet. Ask us anything about this order.' : 'No messages yet.'}
        </p>
      ) : (
        <ol className="mt-4 max-h-96 space-y-3 overflow-y-auto">
          {messages.map((message) => {
            const isOwn = message.isFromBuyer === (viewer === 'buyer');
            return (
              <li key={message.id} className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${isOwn ? 'bg-primary text-white' : 'bg-gray-100'}`}>
                  <p className="text-xs font-medium">{isOwn ? 'You' : message.isFromBuyer ? 'Buyer' : 'Amana'}</p>
                  <p className="whitespace-pre-line break-words">{message.body}</p>
                  <p className={`mt-1 text-xs ${isOwn ? 'text-white/80' : 'text-gray-600'}`}>
                    {formatDateTime(message.createdAt)}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <form
        className="mt-4 space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          send.mutate();
        }}
      >
        <div>
          <Label htmlFor="message">Write a message</Label>
          <Textarea id="message" rows={3} maxLength={2000} value={body} onChange={(event) => setBody(event.target.value)} />
        </div>
        <div className="flex justify-end">
          <Button type="submit" loading={send.isPending} disabled={!body.trim()}>
            Send
          </Button>
        </div>
      </form>
    </Card>
  );
}
