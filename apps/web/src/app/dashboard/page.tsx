'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useQueries, useQuery } from '@tanstack/react-query';
import { NeedsYouCard } from '@/components/projects/needs-you-card';
import { ProjectList } from '@/components/projects/project-row';
import { RequestRow } from '@/components/projects/request-row';
import { BuyerPage } from '@/components/layout/buyer-page';
import { WaitingRequests } from '@/components/requests/waiting-requests';
import { LinkButton } from '@/components/ui/link-button';
import { LoadState } from '@/components/ui/load-state';
import { PageSpinner } from '@/components/ui/spinner';
import { isAwaitingPayment, ordersApi } from '@/lib/orders-api';
import { requestsApi } from '@/lib/queries';
import { roleHome } from '@/lib/role-home';
import { formatDate, formatNgn, isQuoteOpen, orderRef, requestRef, requestTitle } from '@/lib/status';
import { useAuthStore } from '@/store/auth';

const RECENT = 5;

export default function DashboardPage() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const isHome = user !== null && roleHome(user.role) === '/dashboard';
  const { data: requests, isLoading, refetch } = useQuery({
    queryKey: ['my-requests'],
    queryFn: requestsApi.list,
    enabled: isHome,
    refetchOnMount: 'always',
  });
  const { data: orders = [] } = useQuery({ queryKey: ['orders'], queryFn: ordersApi.list, enabled: isHome, refetchOnMount: 'always' });
  const quoted = useQueries({
    queries: (requests ?? [])
      .filter(({ status }) => status === 'QUOTED')
      .slice(0, RECENT)
      .map(({ id }) => ({ queryKey: ['request-detail', id], queryFn: () => requestsApi.get(id) })),
  });

  // Shared links to the buyer home bring vendors and staff here too
  useEffect(() => {
    if (user && !isHome) router.replace(roleHome(user.role));
  }, [user, isHome, router]);

  if (!isHome) return <PageSpinner />;

  const toPay = orders.filter(isAwaitingPayment);
  const toReview = quoted.flatMap(({ data: request }) => {
    const open = request?.quotes?.filter(isQuoteOpen) ?? [];
    return request && open.length > 0 ? [{ request, open }] : [];
  });

  return (
    <BuyerPage
      isHome
      title="What do you need for your project?"
      intro="Tell us once. We find vetted vendors and bring you the quotes."
      action={{ label: 'Create Request', href: '/requests/new' }}
    >
      <WaitingRequests />

      {(toPay.length > 0 || toReview.length > 0) && (
        <section aria-label="Waiting for you" className="space-y-3">
          {toPay.map((order) => (
            <NeedsYouCard
              key={order.id}
              mark="Pay"
              title={requestTitle(order.request.description)}
              amount={formatNgn(order.totalAmount)}
              details={`${orderRef(order)} · Work starts once you have paid`}
              action={{ label: 'Pay now', href: `/dashboard/orders/${order.id}/pay` }}
            />
          ))}
          {toReview.map(({ request, open }) => {
            const lowest = Math.min(...open.map(({ totalAmount }) => totalAmount));
            const firstExpiry = open.map(({ validUntil }) => validUntil).sort()[0];
            return (
              <NeedsYouCard
                key={request.id}
                count={open.length}
                mark={open.length === 1 ? 'Quote' : 'Quotes'}
                title={requestTitle(request.description)}
                amount={`${open.length > 1 ? 'From ' : ''}${formatNgn(lowest)}`}
                details={`${requestRef(request)}${firstExpiry ? ` · Valid until ${formatDate(firstExpiry)}` : ''}`}
                action={{ label: open.length === 1 ? 'Review quote' : 'Compare quotes', href: `/requests/${request.id}` }}
              />
            );
          })}
        </section>
      )}

      {!requests ? (
        <LoadState isLoading={isLoading} what="your requests" onRetry={refetch} />
      ) : requests.length === 0 ? (
        <div className="rounded-lg bg-white p-6">
          <h2 className="text-2xl font-bold">No requests yet</h2>
          <p className="mt-2 max-w-[60ch] text-gray-600">Start by creating your first request or exploring bundles.</p>
          <LinkButton href="/bundles" variant="secondary" className="mt-4">
            Browse bundles
          </LinkButton>
        </div>
      ) : (
        <section aria-labelledby="projects">
          <div className="mb-2 flex items-center justify-between gap-4 pt-2">
            <h2 id="projects" className="text-2xl font-bold">
              Your projects
            </h2>
            {requests.length > RECENT && (
              <LinkButton href="/dashboard/requests" variant="secondary">
                See all {requests.length}
              </LinkButton>
            )}
          </div>
          <ProjectList>
            {requests.slice(0, RECENT).map((request) => (
              <RequestRow key={request.id} request={request} order={orders.find((order) => order.request.id === request.id)} />
            ))}
          </ProjectList>
        </section>
      )}
    </BuyerPage>
  );
}
