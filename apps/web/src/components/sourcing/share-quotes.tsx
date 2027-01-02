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

  const toggle = (id: string, isChosen: boolean) => {
    setQuoteIds(isChosen ? [...quoteIds, id] : quoteIds.filter((other) => other !== id));
    if (!isChosen && recommendedId === id) setRecommendedId(undefined);
  };

  return (
    <Card className="p-6">
      <h2 className="text-xl font-semibold">Quotes ({request.quotes.length})</h2>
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
                  {quote.sharedAt && <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-medium text-blue-900">Buyer sees this</span>}
                  <RequestStatusBadge status={quote.status} />
                </div>
              </div>
              <QuoteSummary quote={quote} />
              {quote.rejectionReason && <p className="text-sm">The buyer said no: {quote.rejectionReason}</p>}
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
