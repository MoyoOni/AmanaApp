'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@amana/ui';
import { QuoteStatus } from '@amana/core';
import { StaffNote } from '@/components/sourcing/staff-note';
import { QuoteSummary } from '@/components/quotes/quote-summary';
import { Card } from '@/components/ui/card';
import { RequestStatusBadge } from '@/components/ui/status';
import { errorMessage } from '@/lib/api';
import { adminApi } from '@/lib/admin-api';
import { sourcingApi, type SourcingRequest } from '@/lib/sourcing-api';
import { formatDate, readableCode } from '@/lib/status';

const MAX_SHARED = 3;

interface ShareQuotesProps {
  request: SourcingRequest;
  isOpen: boolean;
  onDone: () => void;
}

export function ShareQuotes({ request, isOpen, onDone }: ShareQuotesProps) {
  const shared = request.quotes.filter(({ status, sharedAt }) => status === QuoteStatus.SENT && sharedAt);
  const [quoteIds, setQuoteIds] = useState(shared.map(({ id }) => id));
  const [recommendedId, setRecommendedId] = useState(shared.find(({ isRecommended }) => isRecommended)?.id);

  const share = useMutation({
    mutationFn: () => sourcingApi.shareQuotes(request.id, { quoteIds, recommendedId }),
    onSuccess: () => {
      toast.success('The buyer can now see your choice.');
      onDone();
    },
    onError: (error) => {
      toast.error(errorMessage(error, 'The quotes could not be shared. Please try again.'));
      onDone();
    },
  });

  const sendBack = useMutation({
    mutationFn: (quoteId: string) => adminApi.updateQuoteStatus(quoteId, QuoteStatus.DRAFT),
    onSuccess: () => toast.success('The vendor can now change the quote and send it again.'),
    onError: (error) => toast.error(errorMessage(error, 'The quote could not be sent back. Please try again.')),
    onSettled: onDone,
  });
  const confirmSendBack = (quoteId: string) => {
    if (window.confirm('Send this quote back? The vendor sees what the buyer asks for, and the buyer no longer sees the quote.')) sendBack.mutate(quoteId);
  };

  const toggle = (id: string, isChosen: boolean) => {
    setQuoteIds(isChosen ? [...quoteIds, id] : quoteIds.filter((other) => other !== id));
    if (!isChosen && recommendedId === id) setRecommendedId(undefined);
  };

  return (
    <Card className="p-6">
      <h2 className="text-2xl font-bold">Quotes ({request.quotes.length})</h2>
      <p className="text-sm text-gray-600">
        Vendors send quotes to Amana. Choose 1 to {MAX_SHARED} for the buyer. The lowest price is first.
      </p>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
        {request.quotes.map((quote) => {
          const canChoose = isOpen && quote.status === QuoteStatus.SENT;
          const isChosen = quoteIds.includes(quote.id);
          return (
            <section key={quote.id} aria-label={quote.vendor?.legalName} className="space-y-4 rounded-lg border border-gray-200 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-medium">{quote.vendor?.legalName ?? 'Vendor quote'}</h3>
                  {quote.vendor && (
                    <p className="text-sm text-gray-600">
                      {readableCode(quote.vendor.tier)} ·{' '}
                      {quote.vendor.totalOrders > 0 ? `${Math.round(quote.vendor.onTimeRate)}% on time` : 'No orders yet'}
                    </p>
                  )}
                  <p className="text-sm text-gray-600">Valid until {formatDate(quote.validUntil)}</p>
                </div>
                <div className="flex gap-2">
                  {quote.sharedAt && <span className="rounded-md bg-primary px-2.5 py-1 text-xs font-semibold text-white">Buyer sees this</span>}
                  <RequestStatusBadge status={quote.status} />
                </div>
              </div>
              <QuoteSummary quote={quote} />
              {quote.rejectionReason && <p className="text-sm">The buyer said no: {quote.rejectionReason}</p>}
              {quote.changeRequest && (
                <p className="rounded-md bg-accent p-3 text-sm text-text">
                  <span className="font-medium">The buyer asks for changes:</span> {quote.changeRequest}{' '}
                  {isOpen && quote.status === QuoteStatus.SENT && (
                    <button type="button" className="min-h-11 font-semibold underline underline-offset-4" disabled={sendBack.isPending} onClick={() => confirmSendBack(quote.id)}>
                      Send back to the vendor
                    </button>
                  )}
                </p>
              )}
              <StaffNote id={`notes-${quote.id}`} text={quote.adminNotes} onSave={(text) => sourcingApi.saveQuoteNotes(quote.id, text)} />
              {canChoose && (
                <div className="flex flex-wrap gap-x-6 border-t border-gray-200 pt-2 text-sm">
                  <label className="flex min-h-11 items-center gap-2">
                    <input
                      type="checkbox"
                      checked={isChosen}
                      disabled={!isChosen && quoteIds.length >= MAX_SHARED}
                      onChange={(e) => toggle(quote.id, e.target.checked)}
                    />
                    Show to the buyer
                  </label>
                  <label className="flex min-h-11 items-center gap-2">
                    <input
                      type="checkbox"
                      checked={recommendedId === quote.id}
                      disabled={!isChosen}
                      onChange={(e) => setRecommendedId(e.target.checked ? quote.id : undefined)}
                    />
                    Recommend
                  </label>
                </div>
              )}
            </section>
          );
        })}
      </div>
      {request.quotes.length === 0 && <p className="mt-4 text-sm">No quotes yet.</p>}

      {isOpen && request.quotes.some(({ status }) => status === QuoteStatus.SENT) && (
        <div className="mt-6 flex justify-end">
          <Button
            disabled={quoteIds.length === 0 || share.isPending}
            onClick={() => {
              const what = quoteIds.length === 1 ? 'this quote' : `these ${quoteIds.length} quotes`;
              if (window.confirm(`Show ${what} to the buyer? Any other quote is hidden from them.`)) share.mutate();
            }}
          >
            {shared.length > 0 ? 'Update what the buyer sees' : 'Share with the buyer'}
          </Button>
        </div>
      )}
    </Card>
  );
}
