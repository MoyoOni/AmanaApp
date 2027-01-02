'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@amana/ui';
import { OPEN_QUOTE_STATUSES, QuoteStatus } from '@amana/core';
import { Header } from '@/components/layout/header';
import { QuoteSummary } from '@/components/quotes/quote-summary';
import { useQuoteActions } from '@/components/quotes/use-quote-actions';
import { Card } from '@/components/ui/card';
import { LoadState } from '@/components/ui/load-state';
import { RequestStatusBadge } from '@/components/ui/status';
import { quotesApi } from '@/lib/quotes-api';
import { categoryLabel, formatDate } from '@/lib/status';

export default function VendorQuotePage() {
  const { id } = useParams<{ id: string }>();
  const { data: quote, isLoading, refetch } = useQuery({
    queryKey: ['vendor-quotes', 'detail', id],
    queryFn: () => quotesApi.get(id),
  });
  const { act, isPending } = useQuoteActions();

  return (
    <div className="max-w-4xl mx-auto">
      <Header title="Quote" action={{ label: 'Back to Quotes', href: '/vendor/quotes' }} />
      {!quote ? (
        <LoadState isLoading={isLoading} what="this quote" onRetry={refetch} />
      ) : (
        <div className="mt-6 space-y-6">
          <Card className="p-4 sm:p-6">
            <div className="flex justify-between items-start gap-4">
              <div className="min-w-0">
                <p className="text-sm text-gray-500">{categoryLabel(quote.request.category)}</p>
                <p className="font-medium break-words">{quote.request.description}</p>
                <p className="text-sm text-gray-500 mt-1">
                  {quote.request.deliveryLga}, {quote.request.deliveryCity}
                </p>
              </div>
              <RequestStatusBadge status={quote.status} />
            </div>
          </Card>

          {quote.status === QuoteStatus.DRAFT && quote.changeRequest && (
            <Card className="p-4 sm:p-6">
              <h2 className="text-2xl font-bold">The buyer asks for changes</h2>
              <p className="mt-2 max-w-[70ch] whitespace-pre-line break-words">{quote.changeRequest}</p>
              <p className="mt-2 text-sm text-gray-600">Edit your quote, then send it again. Amana checks it before the buyer sees it.</p>
            </Card>
          )}

          <Card className="p-4 sm:p-6">
            <p className="text-sm text-gray-500 mb-4">Valid until {formatDate(quote.validUntil)}</p>
            <QuoteSummary quote={quote} />
          </Card>

          {OPEN_QUOTE_STATUSES.some((status) => status === quote.status) && (
            <div className="flex flex-wrap justify-end gap-3">
              <Button variant="ghost" className="text-signal" disabled={isPending} onClick={() => act(quote, 'cancel')}>
                Cancel quote
              </Button>
              {quote.status === QuoteStatus.DRAFT && (
                <>
                  <Link href={`/vendor/quotes/${quote.id}/edit`}>
                    <Button variant="secondary">Edit</Button>
                  </Link>
                  <Button disabled={isPending} onClick={() => act(quote, 'send')}>
                    Send quote
                  </Button>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
