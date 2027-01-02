'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@amana/ui';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { errorMessage } from '@/lib/api';
import { requestsApi } from '@/lib/queries';

interface RejectQuoteProps {
  requestId: string;
  quoteId: string;
  disabled: boolean;
  onDone: () => void;
}

export function RejectQuote({ requestId, quoteId, disabled, onDone }: RejectQuoteProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [reason, setReason] = useState('');
  const reject = useMutation({
    mutationFn: () => requestsApi.rejectQuote({ id: requestId, quoteId, reason }),
    onSuccess: () => toast.success('Quote rejected. Amana can see your reason.'),
    onError: (error) => toast.error(errorMessage(error, 'The quote could not be rejected. Please try again.')),
    onSettled: onDone,
  });

  if (!isOpen) {
    return (
      <Button variant="secondary" disabled={disabled} onClick={() => setIsOpen(true)}>
        Reject Quote
      </Button>
    );
  }

  return (
    <form
      className="w-full space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        reject.mutate();
      }}
    >
      <div>
        <Label htmlFor={`reason-${quoteId}`}>Why are you rejecting this quote?</Label>
        <Textarea
          id={`reason-${quoteId}`}
          rows={3}
          maxLength={1000}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
        <p className="mt-1 text-sm text-gray-500">Amana will see this. You cannot undo a rejection.</p>
      </div>
      <div className="flex justify-end gap-3">
        <Button type="button" variant="ghost" onClick={() => setIsOpen(false)}>
          Keep quote
        </Button>
        <Button type="submit" variant="danger" loading={reject.isPending} disabled={!reason.trim()}>
          Reject
        </Button>
      </div>
    </form>
  );
}
