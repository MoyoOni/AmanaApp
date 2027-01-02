'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Header } from '@/components/layout/header';
import { QuoteForm } from '@/components/quotes/quote-form';
import { Card } from '@/components/ui/card';
import { LoadState } from '@/components/ui/load-state';
import { sourcingApi } from '@/lib/sourcing-api';

export default function CreateQuotePage() {
  return (
    <div className="max-w-4xl mx-auto">
      <Header title="New quote" action={{ label: 'Back to Requests', href: '/vendor/requests' }} />
      {/* next build requires a Suspense boundary around useSearchParams */}
      <Suspense>
        <NewQuote />
      </Suspense>
    </div>
  );
}

function NewQuote() {
  const requestId = useSearchParams().get('requestId');
  const { data: invitations, isLoading, refetch } = useQuery({
    queryKey: ['vendor-quotes', 'invitations'],
    queryFn: sourcingApi.getInvitations,
  });
  if (!invitations) return <LoadState isLoading={isLoading} what="this request" onRetry={refetch} />;

  const invitation = invitations.find(({ request, isOpen }) => request.id === requestId && isOpen);
  if (!invitation) {
    return (
      <Card className="mt-6 p-6 text-center">
        <p>Choose a request to quote on first.</p>
        <Link href="/vendor/requests" className="inline-flex min-h-11 items-center text-primary hover:underline">
          See your requests
        </Link>
      </Card>
    );
  }
  return <QuoteForm request={invitation.request} />;
}
