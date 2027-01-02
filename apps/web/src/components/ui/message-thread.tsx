'use client';

import { useId, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@amana/ui';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { errorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/status';

interface ThreadMessage {
  id: string;
  body: string;
  createdAt: string;
  author: string;
  isOwn: boolean;
}

export function MessageThread({ messages }: { messages: ThreadMessage[] }) {
  return (
    <ol className="max-h-96 space-y-3 overflow-y-auto">
      {messages.map(({ id, body, createdAt, author, isOwn }) => (
        <li key={id} className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}>
          <div className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${isOwn ? 'bg-primary text-white' : 'bg-gray-100'}`}>
            <p className="text-xs font-medium">{author}</p>
            <p className="whitespace-pre-line break-words">{body}</p>
            <p className={`mt-1 text-xs ${isOwn ? 'text-white/80' : 'text-gray-600'}`}>{formatDateTime(createdAt)}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function MessageForm({ label, onSend }: { label: string; onSend: (body: string) => Promise<unknown> }) {
  const id = useId();
  const [body, setBody] = useState('');
  const send = useMutation({
    mutationFn: () => onSend(body),
    onSuccess: () => setBody(''),
    onError: (error) => toast.error(errorMessage(error, 'Your message could not be sent. Please try again.')),
  });

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        send.mutate();
      }}
    >
      <div>
        <Label htmlFor={id}>{label}</Label>
        <Textarea id={id} rows={3} maxLength={2000} value={body} onChange={(event) => setBody(event.target.value)} />
      </div>
      <div className="flex justify-end">
        <Button type="submit" loading={send.isPending} disabled={!body.trim()}>
          Send
        </Button>
      </div>
    </form>
  );
}
