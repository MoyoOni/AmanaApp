import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { errorMessage } from '@/lib/api';
import { quotesApi, type QuoteDetail } from '@/lib/quotes-api';
import { formatNgn } from '@/lib/status';

const ACTIONS = {
  send: {
    run: quotesApi.send,
    question: (amount: string) => `Send this quote for ${amount} to the buyer?`,
    done: 'Quote sent to the buyer.',
  },
  cancel: {
    run: quotesApi.cancel,
    question: (amount: string) => `Cancel this quote for ${amount}? This cannot be undone.`,
    done: 'Quote cancelled.',
  },
};

export function useQuoteActions() {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: ({ id, action }: { id: string; action: keyof typeof ACTIONS }) => ACTIONS[action].run(id),
    onSuccess: (_quote, { action }) => toast.success(ACTIONS[action].done),
    onError: (error) => toast.error(errorMessage(error, 'The quote could not be changed. Please try again.')),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['vendor-quotes'] }),
  });

  return {
    isPending: mutation.isPending,
    act: (quote: QuoteDetail, action: keyof typeof ACTIONS) => {
      if (!window.confirm(ACTIONS[action].question(formatNgn(quote.totalAmount)))) return;
      mutation.mutate({ id: quote.id, action });
    },
  };
}
