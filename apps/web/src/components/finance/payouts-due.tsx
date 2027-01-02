'use client';

import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@amana/ui';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LoadState } from '@/components/ui/load-state';
import { errorMessage } from '@/lib/api';
import { financeApi, type PayoutDue } from '@/lib/finance-api';
import { formatNgn, orderRef } from '@/lib/status';
import { useAuthStore } from '@/store/auth';

export function PayoutsDue({ onReleased }: { onReleased: () => void }) {
  const { data: payouts, isLoading, refetch } = useQuery({
    queryKey: ['finance', 'payouts-due'],
    queryFn: financeApi.getPayoutsDue,
    refetchOnMount: 'always',
  });

  return (
    <section aria-labelledby="payouts" className="mb-8">
      <h2 id="payouts" className="mb-4 text-2xl font-bold">
        Vendors to pay
      </h2>
      {!payouts ? (
        <LoadState isLoading={isLoading} what="the vendors to pay" onRetry={refetch} />
      ) : payouts.length === 0 ? (
        <Card className="p-6 text-gray-600">Nobody to pay. Orders appear here once their delivery is approved.</Card>
      ) : (
        <div className="space-y-4">
          {payouts.map((payout) => (
            <PayoutCard
              key={payout.orderId}
              payout={payout}
              onDone={async () => {
                await refetch();
                onReleased();
              }}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function PayoutCard({ payout, onDone }: { payout: PayoutDue; onDone: () => Promise<void> }) {
  const user = useAuthStore((state) => state.user);
  const [reference, setReference] = useState('');
  const release = useMutation({
    mutationFn: () => financeApi.releasePayout(payout.orderId, reference),
    onSuccess: () => toast.success(`${orderRef(payout)} is closed and the payment is recorded.`),
    onError: (error) => toast.error(errorMessage(error, 'The payment could not be recorded. Please try again.')),
    onSettled: onDone,
  });
  const amount = formatNgn(payout.netVendorPayout);
  const blocked =
    payout.problem ??
    (user?.role !== 'FINANCE'
      ? 'Only Finance can release this money.'
      : payout.approvedById === user.id
        ? 'You approved this delivery, so someone else in Finance must release the money.'
        : null);
  const facts = [
    ['Bank', payout.bankDetails?.bankName],
    ['Account number', payout.bankDetails?.accountNo],
    ['Account name', payout.bankDetails?.accountName],
    ['Order total', formatNgn(payout.orderTotal)],
    ...(payout.grossAmount < payout.orderTotal ? [['Left after refunds', formatNgn(payout.grossAmount)]] : []),
    ['Amana’s fee', formatNgn(payout.amanaFee)],
  ];

  return (
    <Card className="p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1">
        <h3 className="text-lg font-semibold">
          {orderRef(payout)} · {payout.vendorName ?? 'No vendor'}
        </h3>
        <p className="text-lg font-semibold">{amount}</p>
      </div>
      <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3 lg:grid-cols-5">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-gray-600">{label}</dt>
            <dd className="break-words font-medium">{value ?? 'Missing'}</dd>
          </div>
        ))}
      </dl>
      {blocked ? (
        <p className="mt-4 border-t-2 border-surface pt-4 font-medium">{blocked}</p>
      ) : (
        <form
          className="mt-4 flex flex-col gap-3 border-t-2 border-surface pt-4 sm:flex-row sm:items-end"
          onSubmit={(event) => {
            event.preventDefault();
            const question = `Have you sent ${amount} to ${payout.bankDetails?.accountName}, account ${payout.bankDetails?.accountNo}? This closes the order and cannot be undone.`;
            if (window.confirm(question)) release.mutate();
          }}
        >
          <div className="sm:w-80">
            <Label htmlFor={`reference-${payout.orderId}`}>Bank transfer reference</Label>
            <Input
              id={`reference-${payout.orderId}`}
              value={reference}
              required
              minLength={4}
              maxLength={100}
              onChange={(event) => setReference(event.target.value)}
            />
          </div>
          <Button type="submit" loading={release.isPending}>
            Record payment
          </Button>
          <p className="text-sm text-gray-600 sm:self-center">Send the transfer from the bank first. This page only records it.</p>
        </form>
      )}
    </Card>
  );
}
