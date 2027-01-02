'use client';

import { useQuery } from '@tanstack/react-query';
import { OPEN_QUOTE_STATUSES } from '@amana/core';
import { Header } from '@/components/layout/header';
import { NeedsYouCard } from '@/components/projects/needs-you-card';
import { ProjectList, ProjectRow } from '@/components/projects/project-row';
import { Card } from '@/components/ui/card';
import { LoadState } from '@/components/ui/load-state';
import { bankApi } from '@/lib/bank-api';
import { ordersApi } from '@/lib/orders-api';
import { sourcingApi, type VendorInvitation } from '@/lib/sourcing-api';
import { orderStage } from '@/lib/stages';
import { categoryLabel, formatDate, formatNgn, orderRef, requestRef, requestStatusLabel, requestTitle } from '@/lib/status';

const RECENT = 5;

const needsQuote = ({ isOpen, quotes }: VendorInvitation) =>
  isOpen && !quotes.some(({ status }) => OPEN_QUOTE_STATUSES.some((open) => open === status));

export default function VendorDashboardPage() {
  const invitations = useQuery({ queryKey: ['vendor-quotes', 'invitations'], queryFn: sourcingApi.getInvitations, refetchOnMount: 'always' });
  const orders = useQuery({ queryKey: ['orders'], queryFn: ordersApi.list, refetchOnMount: 'always' });
  const bank = useQuery({ queryKey: ['bank-details'], queryFn: bankApi.get, refetchOnMount: 'always' });

  if (!invitations.data || !orders.data) {
    return (
      <LoadState
        isLoading={invitations.isLoading || orders.isLoading}
        what="your work"
        onRetry={() => Promise.all([invitations.refetch(), orders.refetch()])}
      />
    );
  }

  const toStart = orders.data.filter(({ status }) => status === 'PAID');
  const toQuote = invitations.data.filter(needsQuote);
  const needsBank = bank.data?.bankAccountNo === null;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Header title="What needs you" subtitle="Paid orders to start, and requests waiting for your quote." />

      <section aria-label="Waiting for you" className="space-y-3">
        {needsBank && (
          <NeedsYouCard
            mark="Bank"
            title="Add your bank details"
            amount="So that we can pay you"
            details="Amana confirms them with you by phone"
            action={{ label: 'Add bank details', href: '/vendor/profile' }}
          />
        )}
        {toStart.map((order) => (
          <NeedsYouCard
            key={order.id}
            mark="Start"
            title={requestTitle(order.request.description)}
            amount={formatNgn(order.totalAmount)}
            details={`${orderRef(order)} · The buyer has paid`}
            action={{ label: 'Open order', href: `/vendor/orders/${order.id}` }}
          />
        ))}
        {toQuote.map(({ id, request, deadline }) => (
          <NeedsYouCard
            key={id}
            mark="Quote"
            title={requestTitle(request.description)}
            amount={`Reply by ${formatDate(deadline)}`}
            details={`${requestRef(request)} · ${categoryLabel(request.category)}`}
            action={{ label: 'Write a quote', href: `/vendor/quotes/new?requestId=${request.id}` }}
          />
        ))}
        {toStart.length + toQuote.length === 0 && !needsBank && (
          <Card className="p-6">
            <h2 className="text-2xl font-bold">Nothing is waiting for you</h2>
            <p className="mt-2 text-gray-600">New requests appear here when Amana invites you to quote.</p>
          </Card>
        )}
      </section>

      {orders.data.length > 0 && (
        <section aria-labelledby="orders">
          <h2 id="orders" className="mb-2 pt-2 text-2xl font-bold">
            Your orders
          </h2>
          <ProjectList>
            {orders.data.slice(0, RECENT).map((order) => (
              <ProjectRow
                key={order.id}
                href={`/vendor/orders/${order.id}`}
                title={requestTitle(order.request.description)}
                stage={orderStage(order.status, 'vendor')}
                details={`${orderRef(order)} · ${requestStatusLabel(order.status)} · ${formatDate(order.createdAt)}`}
                aside={<span className="font-semibold text-gray-900">{formatNgn(order.totalAmount)}</span>}
              />
            ))}
          </ProjectList>
        </section>
      )}
    </div>
  );
}
