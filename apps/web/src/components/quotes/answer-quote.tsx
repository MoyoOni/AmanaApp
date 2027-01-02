'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@amana/ui';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { errorMessage } from '@/lib/api';
import { requestsApi } from '@/lib/queries';

const ANSWERS = {
  changes: {
    send: (id: string, quoteId: string, changes: string) => requestsApi.askForChanges({ id, quoteId, changes }),
    open: 'Ask for changes',
    question: 'What should be different?',
    hint: 'Amana checks this and passes it to the vendor. You can still approve the quote as it is.',
    cancel: 'Cancel',
    submit: 'Send to Amana',
    done: 'Sent. We will ask the vendor and come back to you.',
    failed: 'This could not be sent. Please try again.',
  },
  reject: {
    send: (id: string, quoteId: string, reason: string) => requestsApi.rejectQuote({ id, quoteId, reason }),
    open: 'Reject Quote',
    question: 'Why are you rejecting this quote?',
    hint: 'Amana will see this. You cannot undo a rejection.',
    cancel: 'Keep quote',
    submit: 'Reject',
    done: 'Quote rejected. Amana can see your reason.',
    failed: 'The quote could not be rejected. Please try again.',
  },
};

interface AnswerQuoteProps {
  requestId: string;
  quoteId: string;
  disabled: boolean;
  onDone: () => void;
}

// The answers to a quote other than approving it
export function AnswerQuote({ requestId, quoteId, disabled, onDone }: AnswerQuoteProps) {
  const [kind, setKind] = useState<keyof typeof ANSWERS | null>(null);
  const [text, setText] = useState('');
  const close = () => {
    setKind(null);
    setText('');
  };
  const send = useMutation({
    mutationFn: (answer: keyof typeof ANSWERS) => ANSWERS[answer].send(requestId, quoteId, text),
    onSuccess: (_request, answer) => {
      toast.success(ANSWERS[answer].done);
      close();
    },
    onError: (error, answer) => toast.error(errorMessage(error, ANSWERS[answer].failed)),
    onSettled: onDone,
  });

  if (!kind) {
    return (['changes', 'reject'] as const).map((answer) => (
      <Button key={answer} variant="secondary" className="min-h-11" disabled={disabled} onClick={() => setKind(answer)}>
        {ANSWERS[answer].open}
      </Button>
    ));
  }

  const answer = ANSWERS[kind];
  return (
    <form
      className="w-full space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        send.mutate(kind);
      }}
    >
      <div>
        <Label htmlFor={`answer-${quoteId}`}>{answer.question}</Label>
        <Textarea id={`answer-${quoteId}`} rows={3} maxLength={1000} value={text} onChange={(event) => setText(event.target.value)} />
        <p className="mt-1 text-sm text-gray-600">{answer.hint}</p>
      </div>
      <div className="flex justify-end gap-3">
        <Button type="button" variant="ghost" disabled={send.isPending} onClick={close}>
          {answer.cancel}
        </Button>
        <Button type="submit" variant={kind === 'reject' ? 'danger' : 'primary'} loading={send.isPending} disabled={!text.trim()}>
          {answer.submit}
        </Button>
      </div>
    </form>
  );
}
