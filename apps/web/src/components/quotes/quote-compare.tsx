'use client';

import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button, cn } from '@amana/ui';
import { QUOTE_APPROVAL_REQUEST_STATUSES } from '@amana/core';
import { AnswerQuote } from '@/components/quotes/answer-quote';
import { QuoteItems, deliveryWindow } from '@/components/quotes/quote-summary';
import { RequestStatusBadge } from '@/components/ui/status';
import { EscrowNote } from '@/components/ui/trust-note';
import { errorMessage } from '@/lib/api';
import { requestsApi } from '@/lib/queries';
import { formatDate, formatNgn, isQuoteOpen } from '@/lib/status';
import type { Quote, RequestDetail } from '@/types';

interface QuoteCompareProps {
  request: RequestDetail;
  quotes: Quote[];
  onChange: () => void;
}

export function QuoteCompare({ request, quotes, onChange }: QuoteCompareProps) {
  const router = useRouter();
  const approveQuote = useMutation({
    mutationFn: requestsApi.approveQuote,
    onSuccess: (order) => {
      toast.success('Quote approved. Your order has been created.');
      router.push(`/dashboard/orders/${order.id}/pay`);
    },
    onError: (error) => toast.error(errorMessage(error, 'The quote could not be approved. Please try again.')),
    onSettled: onChange,
  });

  const canApprove = (quote: Quote) =>
    isQuoteOpen(quote) && QUOTE_APPROVAL_REQUEST_STATUSES.some((status) => status === request.status);
  const sorted = [...quotes].sort((a, b) => Number(canApprove(b)) - Number(canApprove(a)) || a.totalAmount - b.totalAmount);
  const open = sorted.filter(canApprove);
  const lowest = open[0]?.totalAmount ?? 0;

  const handleApprove = (quote: Quote) => {
    if (!window.confirm(`Approve this quote for ${formatNgn(quote.totalAmount)}? This creates your order.`)) return;
    approveQuote.mutate(quote.id);
  };

  return (
    <section aria-labelledby="quotes" className="space-y-3">
      <h2 id="quotes" className="text-3xl font-extrabold">
        {open.length > 1 ? `Compare ${open.length} quotes` : open.length === 1 ? 'Your quote is ready' : 'Quotes'}
      </h2>
      {open.length > 0 && <EscrowNote />}
      <ul className={cn('grid items-start gap-3', quotes.length > 1 && 'md:grid-cols-2')}>
        {sorted.map((quote) => (
          <li key={quote.id} className="flex flex-col rounded-lg bg-white">
            <div className="p-4 sm:p-5">
              <div className="flex min-h-7 items-start justify-between gap-3">
                <h3 className="min-w-0 break-words text-lg font-semibold leading-snug">{quote.vendor?.legalName ?? 'Vendor quote'}</h3>
                {!canApprove(quote) && <RequestStatusBadge status={quote.status} />}
              </div>
              <p className="mt-1 font-display text-5xl font-extrabold leading-none">{formatNgn(quote.totalAmount)}</p>
              {open.length > 1 && canApprove(quote) && (
                <p className="mt-2 text-sm font-medium">
                  {quote.totalAmount === lowest ? 'Lowest price' : `${formatNgn(quote.totalAmount - lowest)} more than the lowest`}
                </p>
              )}
              {quote.isRecommended && <p className="mt-2 inline-block rounded-md bg-primary px-2.5 py-1 text-sm font-semibold text-white">Recommended by Amana</p>}
              {quote.changeRequest && (
                <p className="mt-2 break-words text-sm text-gray-600">
                  You asked for: {quote.changeRequest}
                </p>
              )}
              {quote.rejectionReason && <p className="mt-2 break-words text-sm text-gray-600">Your reason: {quote.rejectionReason}</p>}
            </div>
            <dl className="divide-y-2 divide-surface border-y-2 border-surface text-sm">
              {[
                ['Delivery', deliveryWindow(quote)],
                ['Payment', quote.paymentTerms || 'Not specified'],
                ['Valid until', formatDate(quote.validUntil)],
              ].map(([label, value]) => (
                <div key={label} className="grid grid-cols-[5.5rem_1fr] gap-3 px-4 py-2.5 sm:px-5">
                  <dt className="text-gray-600">{label}</dt>
                  <dd className="min-w-0 break-words font-medium">{value}</dd>
                </div>
              ))}
            </dl>
            <details className="px-4 sm:px-5" open={quotes.length === 1}>
              <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-primary underline underline-offset-4">
                What you get ({quote.lineItems.length} {quote.lineItems.length === 1 ? 'item' : 'items'})
              </summary>
              <QuoteItems quote={quote} />
            </details>
            {canApprove(quote) && (
              <div className="flex flex-wrap gap-3 p-4 sm:p-5">
                <Button className="min-h-11 w-full text-base" onClick={() => handleApprove(quote)} disabled={approveQuote.isPending}>
                  Approve Quote
                </Button>
                <AnswerQuote requestId={request.id} quoteId={quote.id} disabled={approveQuote.isPending} onDone={onChange} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
