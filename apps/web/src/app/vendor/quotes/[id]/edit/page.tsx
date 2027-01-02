'use client';

import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { QuoteStatus } from '@amana/core';
import { Header } from '@/components/layout/header';
import { QuoteForm } from '@/components/quotes/quote-form';
import { Card } from '@/components/ui/card';
import { LoadState } from '@/components/ui/load-state';
import { quotesApi } from '@/lib/quotes-api';

export default function EditQuotePage() {
  const { id } = useParams<{ id: string }>();
  // A refetch in the background would not reach the form, which keeps the values it started with
  const { data: quote, isLoading, refetch } = useQuery({
    queryKey: ['vendor-quotes', 'edit', id],
    queryFn: () => quotesApi.get(id),
    gcTime: 0,
    refetchOnWindowFocus: false,
  });

  return (
    <div className="max-w-4xl mx-auto">
      <Header title="Edit quote" action={{ label: 'Back to Quote', href: `/vendor/quotes/${id}` }} />
      {!quote ? (
        <LoadState isLoading={isLoading} what="this quote" onRetry={refetch} />
      ) : quote.status === QuoteStatus.DRAFT ? (
        <QuoteForm request={quote.request} quote={quote} />
      ) : (
        <Card className="p-6 mt-6 text-center text-gray-600">Only drafts can be edited.</Card>
      )}
    </div>
  );
}
