'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@amana/ui';
import { DISPUTABLE_ORDER_STATUSES } from '@amana/core';
import { OrderDisputes } from '@/components/disputes/order-disputes';
import { ReportProblem } from '@/components/disputes/report-problem';
import { RecordFiles } from '@/components/files/record-files';
import { DeliveryHistory } from '@/components/logistics/delivery-history';
import { QuoteSummary } from '@/components/quotes/quote-summary';
import { StageTrack } from '@/components/projects/stage-track';
import { Card } from '@/components/ui/card';
import { LinkButton } from '@/components/ui/link-button';
import { LoadState } from '@/components/ui/load-state';
import { RequestStatusBadge } from '@/components/ui/status';
import { errorMessage } from '@/lib/api';
import { isAwaitingPayment, ordersApi, type Order } from '@/lib/orders-api';
import { orderStage } from '@/lib/stages';
import { formatDate, formatNgn, orderRef } from '@/lib/status';

type Viewer = 'buyer' | 'vendor';

const NEXT_STEP: Record<Order['status'], Record<Viewer, string>> = {
  CONFIRMED: {
    buyer: 'Your order is confirmed. Work starts once you have paid.',
    vendor: 'The buyer has approved your quote. Please wait for payment before you start.',
  },
  PENDING_PAYMENT: {
    buyer: 'Payment is due before work can start.',
    vendor: 'Waiting for the buyer to pay. Please do not start yet.',
  },
  PAID: {
    buyer: 'Payment received. The vendor will start on your order.',
    vendor: 'Payment received. You can start fulfilment.',
  },
  IN_FULFILMENT: {
    buyer: 'The vendor is working on your order.',
    vendor: 'Deliver the order. Amana will confirm the delivery.',
  },
  DELIVERED: {
    buyer: 'Your order has been delivered.',
    vendor: 'Amana has confirmed the delivery.',
  },
  CLOSED: { buyer: 'This order is complete.', vendor: 'This order is complete.' },
  DISPUTED: {
    buyer: 'This order is on hold while we look into a problem.',
    vendor: 'This order is on hold while we look into a problem.',
  },
  CANCELLED: { buyer: 'This order was cancelled.', vendor: 'This order was cancelled. Please do not deliver it.' },
  REFUNDED: { buyer: 'This order was refunded.', vendor: 'This order was refunded.' },
};

export function OrderView({ id, viewer }: { id: string; viewer: Viewer }) {
  const queryClient = useQueryClient();
  const { data: order, isLoading, refetch } = useQuery({
    queryKey: ['orders', id],
    queryFn: () => ordersApi.get(id),
  });
  const startFulfilment = useMutation({
    mutationFn: () => ordersApi.startFulfilment(id),
    onSuccess: () => toast.success('Fulfilment started.'),
    onError: (error) => toast.error(errorMessage(error, 'The order could not be changed. Please try again.')),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['orders'] }),
  });

  const cancel = useMutation({
    mutationFn: () => ordersApi.cancel(id),
    onSuccess: () => toast.success('Order cancelled.'),
    onError: (error) => toast.error(errorMessage(error, 'The order could not be cancelled. Please try again.')),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['my-requests'] });
      queryClient.invalidateQueries({ queryKey: ['request-detail'] });
    },
  });

  if (!order) return <LoadState isLoading={isLoading} what="this order" onRetry={refetch} />;

  const hasRefund = order.payments.some(({ refunds }) => refunds.length > 0);

  return (
    <div className="space-y-6">
      <Card className="p-4 sm:p-6">
        <div className="flex justify-between items-start gap-4">
          <div className="min-w-0">
            <h2 className="break-words font-sans text-lg font-semibold leading-snug">{order.request.description}</h2>
            <p className="text-sm text-gray-500 mt-1">Order {orderRef(order)}, placed {formatDate(order.createdAt)}</p>
          </div>
          <div className="flex-shrink-0">
            <RequestStatusBadge status={order.status} />
          </div>
        </div>
        <div className="my-5">
          <StageTrack done={orderStage(order.status, viewer).done} />
        </div>
        <p>{NEXT_STEP[order.status][viewer]}</p>
        {viewer === 'buyer' && isAwaitingPayment(order) && (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <LinkButton
              href={`/dashboard/orders/${order.id}/pay`}
              variant="accent"
              className="min-h-13 w-full font-display text-2xl font-bold sm:w-auto sm:px-10"
            >
              Pay {formatNgn(order.totalAmount)}
            </LinkButton>
            <Button
              variant="ghost"
              className="min-h-11 px-0 underline underline-offset-4 sm:px-3"
              loading={cancel.isPending}
              onClick={() => window.confirm('Cancel this order? This also closes your request and cannot be undone.') && cancel.mutate()}
            >
              Cancel order
            </Button>
          </div>
        )}
        {viewer === 'vendor' && order.status === 'PAID' && (
          <div className="mt-4 flex justify-end">
            <Button
              disabled={startFulfilment.isPending}
              onClick={() => window.confirm('Start fulfilment of this order?') && startFulfilment.mutate()}
            >
              Start fulfilment
            </Button>
          </div>
        )}
      </Card>

      <OrderDisputes orderId={order.id} viewer={viewer} />

      <Card className="p-4 sm:p-6">
        <h2 className="mb-3 text-2xl font-bold">Payment</h2>
        {order.payments.length === 0 ? (
          <p className="text-sm text-gray-500">No payment yet.</p>
        ) : (
          <ul className="space-y-2">
            {order.payments.map((payment) => (
              <li key={payment.id} className="space-y-2 text-sm">
                <div className="flex justify-between items-center gap-4">
                  <span>
                    {formatNgn(payment.amount)} <span className="text-gray-500">on {formatDate(payment.createdAt)}</span>
                  </span>
                  <RequestStatusBadge status={payment.status} />
                </div>
                {payment.refunds.map((refund) => (
                  <p key={refund.id} className="font-medium">
                    Refund of {formatNgn(refund.amount)}{' '}
                    <span className="font-normal text-gray-600">
                      started on {formatDate(refund.createdAt)}, {refund.status === 'PROCESSED' ? 'sent' : 'in progress'}
                    </span>
                  </p>
                ))}
              </li>
            ))}
          </ul>
        )}
      </Card>

      {order.payout && (
        <Card className="p-4 sm:p-6">
          <h2 className="mb-3 text-2xl font-bold">Paid to you</h2>
          <p className="text-lg font-semibold">{formatNgn(order.payout.amount)}</p>
          <p className="text-sm text-gray-600 break-words">
            Sent on {formatDate(order.payout.createdAt)} after {hasRefund && 'the buyer’s refund and '}Amana&rsquo;s 5% fee. Transfer reference: {order.payout.reference}
          </p>
        </Card>
      )}

      <Card className="p-4 sm:p-6">
        <h2 className="mb-3 text-2xl font-bold">Delivery</h2>
        <p className="text-sm text-gray-500 mb-3">
          To {order.request.deliveryAddress}, {order.request.deliveryLga}, {order.request.deliveryCity}
        </p>
        {order.shipments.length === 0 ? (
          <p className="text-sm text-gray-500">No delivery scheduled yet.</p>
        ) : (
          <ul className="space-y-4">
            {order.shipments.map((shipment) => (
              <li key={shipment.id} className="space-y-3">
                <div className="flex justify-between items-center gap-4 text-sm">
                  <span>
                    {shipment.carrierName ?? 'Delivery'}
                    {shipment.trackingRef && <span className="text-gray-500"> ({shipment.trackingRef})</span>}
                    {shipment.eta && <span className="text-gray-500">, expected {formatDate(shipment.eta)}</span>}
                  </span>
                  <RequestStatusBadge status={shipment.status} />
                </div>
                <DeliveryHistory entries={shipment.events} />
              </li>
            ))}
          </ul>
        )}
      </Card>

      {viewer === 'buyer' && (
        <Card className="p-4 sm:p-6">
          <h2 className="mb-3 text-2xl font-bold">Documents</h2>
          <RecordFiles
            owner="orders"
            ownerId={order.id}
            files={order.attachments ?? []}
            canAdd
            empty="No documents yet. Keep invoices, receipts and delivery notes here."
            addedBy={(file) => (file.uploadedBy === order.buyer.id ? 'Added by you' : 'Added by Amana')}
          />
        </Card>
      )}

      <Card className="p-4 sm:p-6">
        <h2 className="mb-3 text-2xl font-bold">
          {viewer === 'buyer' ? order.quote.vendor?.legalName ?? 'Quote' : `Order for ${order.buyer.name}`}
        </h2>
        <QuoteSummary quote={order.quote} />
      </Card>

      {DISPUTABLE_ORDER_STATUSES.some((status) => status === order.status) && <ReportProblem orderId={order.id} viewer={viewer} />}
    </div>
  );
}
