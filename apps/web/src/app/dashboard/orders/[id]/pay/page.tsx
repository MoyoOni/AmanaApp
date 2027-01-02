'use client';

import { Suspense, useEffect, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useParams, useSearchParams } from 'next/navigation';
import { Button } from '@amana/ui';
import { BuyerPage } from '@/components/layout/buyer-page';
import { StageTrack } from '@/components/projects/stage-track';
import { Card } from '@/components/ui/card';
import { LinkButton } from '@/components/ui/link-button';
import { LoadState } from '@/components/ui/load-state';
import { Spinner } from '@/components/ui/spinner';
import { EscrowNote } from '@/components/ui/trust-note';
import { errorMessage } from '@/lib/api';
import { isAwaitingPayment, ordersApi, type OrderDetail } from '@/lib/orders-api';
import { orderStage } from '@/lib/stages';
import { formatNgn, orderRef } from '@/lib/status';

const CHECK_EVERY_MS = 4_000;
const SLOW_AFTER_MS = 60_000;

export default function PayPage() {
  // next build requires a Suspense boundary around useSearchParams
  return (
    <Suspense>
      <Pay />
    </Suspense>
  );
}

function Pay() {
  const { id } = useParams<{ id: string }>();
  // Paystack adds the reference when it sends the buyer back after paying
  const isBackFromPaystack = useSearchParams().has('reference');
  const { data: order, isLoading, refetch } = useQuery({
    queryKey: ['orders', id],
    queryFn: () => ordersApi.get(id),
    refetchOnMount: 'always',
    refetchInterval: ({ state }) => isBackFromPaystack && (!state.data || isAwaitingPayment(state.data)) && CHECK_EVERY_MS,
  });

  const title = !order ? 'Payment' : !isAwaitingPayment(order) ? 'Payment' : isBackFromPaystack ? 'Checking your payment' : 'Pay for your order';

  return (
    <BuyerPage title={title} back={{ label: 'Your order', href: `/dashboard/orders/${id}` }}>
      <div className="max-w-2xl space-y-6">
        {!order ? (
          <LoadState isLoading={isLoading} what="this order" onRetry={refetch} />
        ) : !isAwaitingPayment(order) ? (
          <Settled order={order} />
        ) : isBackFromPaystack ? (
          <Checking order={order} />
        ) : (
          <Checkout order={order} />
        )}
      </div>
    </BuyerPage>
  );
}

function Checkout({ order }: { order: OrderDetail }) {
  const startPayment = useMutation({
    mutationFn: () => ordersApi.startPayment(order.id),
    onSuccess: ({ authorizationUrl }) => window.location.assign(authorizationUrl),
  });
  // Stays busy after success, because the browser is still leaving for Paystack
  const isBusy = startPayment.isPending || startPayment.isSuccess;

  return (
    <>
      <Card className="p-0">
        <div className="p-5 sm:p-6">
          <p className="text-gray-600">Amount to pay</p>
          <p className="font-display text-6xl font-extrabold leading-none">{formatNgn(order.totalAmount)}</p>
          <p className="mt-2 text-sm text-gray-600">This is the price in the quote you approved. Nothing is added to it.</p>
        </div>
        <dl className="divide-y-2 divide-surface border-t-2 border-surface">
          {[
            ['For', order.request.description],
            ['Order', orderRef(order)],
            ['Vendor', order.quote.vendor?.legalName ?? 'Chosen by Amana'],
          ].map(([label, value]) => (
            <div key={label} className="grid grid-cols-[5rem_1fr] gap-4 px-5 py-3 sm:px-6">
              <dt className="text-gray-600">{label}</dt>
              <dd className="min-w-0 break-words font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <EscrowNote />

      {startPayment.isError && (
        <p role="alert" className="rounded-lg border-2 border-signal bg-white p-3 text-signal">
          {errorMessage(startPayment.error, 'The payment could not be started. You have not been charged. Please try again.')}
        </p>
      )}

      <div>
        <Button
          variant="accent"
          className="min-h-14 w-full font-display text-2xl font-bold sm:w-auto sm:px-12"
          loading={isBusy}
          onClick={() => startPayment.mutate()}
        >
          Pay {formatNgn(order.totalAmount)}
        </Button>
        <p className="mt-3 text-sm text-gray-600">You will choose how to pay on the next page, which is run by Paystack.</p>
      </div>
    </>
  );
}

function Checking({ order }: { order: OrderDetail }) {
  const [isSlow, setIsSlow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <Card className="p-5 sm:p-6" role="status">
      <div className="flex items-start gap-4">
        <Spinner className="mt-1 shrink-0" />
        <div>
          <h2 className="text-2xl font-bold">{isSlow ? 'This is taking longer than usual' : 'Waiting for Paystack to confirm'}</h2>
          <p className="mt-2 text-gray-600">
            {isSlow
              ? `Please do not pay again. Your order will change to Paid once Paystack confirms ${formatNgn(order.totalAmount)}. You can leave this page.`
              : 'This usually takes a few seconds. Please keep this page open.'}
          </p>
          {isSlow && (
            <LinkButton href={`/dashboard/orders/${order.id}`} variant="secondary" className="mt-4">
              Go to your order
            </LinkButton>
          )}
        </div>
      </div>
    </Card>
  );
}

function Settled({ order }: { order: OrderDetail }) {
  const isPaid = order.status === 'PAID';
  return (
    <Card className="space-y-5 p-5 sm:p-6" role="status">
      <div>
        <h2 className="text-3xl font-extrabold">{isPaid ? 'Payment received' : 'This order is not waiting for payment'}</h2>
        {isPaid && (
          <p className="mt-2 text-gray-600">
            We have your {formatNgn(order.totalAmount)} for order {orderRef(order)}. The vendor can start work now.
          </p>
        )}
      </div>
      <StageTrack done={orderStage(order.status).done} />
      <LinkButton href={`/dashboard/orders/${order.id}`}>View your order</LinkButton>
    </Card>
  );
}
