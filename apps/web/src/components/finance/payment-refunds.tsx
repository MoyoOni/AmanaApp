'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { refundableAmount } from '@amana/core';
import { toast } from 'sonner';
import { Button } from '@amana/ui';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { errorMessage } from '@/lib/api';
import { financeApi, type Payment, type Refund } from '@/lib/finance-api';
import { formatDate, formatNgn, orderRef } from '@/lib/status';
import { useAuthStore } from '@/store/auth';

const PROGRESS: Record<Refund['status'], string> = { PENDING: 'In progress', PROCESSED: 'Sent', FAILED: 'Failed, no money was sent' };

const UNCLEAR = 'Paystack has not confirmed this refund. Do not send the money another way. Check again later.';

export function PaymentRefunds({ payment, onDone }: { payment: Payment; onDone: () => void }) {
  const isFinance = useAuthStore((state) => state.user?.role === 'FINANCE');
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['finance'] });
    onDone();
  };
  const request = useMutation({
    mutationFn: () => financeApi.requestRefund({ paymentId: payment.id, amount: Number(amount), reason }),
    onSuccess: ({ status, isReceived }) => {
      if (!isReceived) toast.warning(UNCLEAR);
      else if (status === 'FAILED') toast.error('Paystack could not make this refund.');
      else toast.success('Paystack has accepted the refund.');
      setIsOpen(false);
    },
    onError: (error) => toast.error(errorMessage(error, 'We could not tell if the refund was made. Look at the list before you try again.')),
    onSettled: refresh,
  });
  const check = useMutation({
    mutationFn: financeApi.checkRefund,
    onSuccess: ({ status, isReceived }) => {
      if (status === 'PENDING') toast.info(isReceived ? 'Paystack is still working on this refund.' : UNCLEAR);
    },
    onError: (error) => toast.error(errorMessage(error, 'Paystack could not be reached. Please try again.')),
    onSettled: refresh,
  });

  const left = refundableAmount(payment);
  const canRefund =
    isFinance &&
    left > 0 &&
    (payment.status === 'PAID' || payment.status === 'IN_ESCROW') &&
    !payment.order.payout &&
    payment.refunds.every(({ status }) => status !== 'PENDING');

  if (!canRefund && payment.refunds.length === 0 && payment.refundDue === 0) return <span className="text-gray-600">None</span>;

  return (
    <div className="w-full space-y-3 text-left sm:w-64">
      {payment.refundDue > 0 && (
        <p className="rounded-md bg-accent p-2 font-medium text-text">
          {formatNgn(payment.refundDue)} agreed in a dispute, not sent yet
        </p>
      )}
      {payment.refunds.map((refund) => (
        <div key={refund.id}>
          <p className="font-medium">
            {formatNgn(refund.amount)} · {PROGRESS[refund.status]}
          </p>
          <p className="break-words text-gray-600">
            {refund.reason} ({refund.requestedBy.name}, {formatDate(refund.createdAt)})
          </p>
          {isFinance && refund.status === 'PENDING' && (
            <Button type="button" variant="secondary" size="sm" className="mt-2" loading={check.isPending} onClick={() => check.mutate(refund.id)}>
              Check with Paystack
            </Button>
          )}
        </div>
      ))}
      {canRefund && !isOpen && (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          aria-label={`Refund ${orderRef(payment.order)}`}
          onClick={() => {
            setAmount(String(payment.refundDue || left));
            setIsOpen(true);
          }}
        >
          Refund
        </Button>
      )}
      {canRefund && isOpen && (
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            const effect =
              Number(amount) === left
                ? 'This is all the money left on this payment. If the order is not delivered yet, it will be cancelled.'
                : 'The vendor will be paid what is left, minus 5%.';
            if (window.confirm(`Send ${formatNgn(Number(amount))} back to the buyer? ${effect} This cannot be undone.`)) request.mutate();
          }}
        >
          <div>
            <Label htmlFor={`amount-${payment.id}`}>Amount in naira</Label>
            <Input
              id={`amount-${payment.id}`}
              type="number"
              inputMode="numeric"
              required
              min={1}
              max={left}
              step={1}
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
            <p className="mt-1 text-gray-600">Up to {formatNgn(left)}</p>
          </div>
          <div>
            <Label htmlFor={`reason-${payment.id}`}>Reason</Label>
            <Textarea
              id={`reason-${payment.id}`}
              required
              minLength={5}
              maxLength={500}
              rows={3}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" className="whitespace-nowrap" loading={request.isPending}>
              Send refund
            </Button>
            <Button type="button" variant="secondary" size="sm" className="whitespace-nowrap" disabled={request.isPending} onClick={() => setIsOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
