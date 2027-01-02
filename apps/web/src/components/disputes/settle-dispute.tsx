'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@amana/ui';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { errorMessage } from '@/lib/api';
import { disputesApi, OUTCOMES, type Settlement, type StaffDisputeDetail } from '@/lib/disputes-api';
import { formatNgn } from '@/lib/status';

const EFFECTS: Record<Settlement['outcome'], string> = {
  REPLACED: 'The order goes on from where it was. The vendor is paid in full, minus 5%.',
  PARTIAL_REFUND: 'Finance sends the refund. The vendor is then paid what is left, minus 5%.',
  FULL_REFUND: 'Finance sends all the money back. The vendor is paid nothing.',
  NO_FAULT: 'The order goes on from where it was. The vendor is paid in full, minus 5%.',
};

export function SettleDispute({ dispute, onDone }: { dispute: StaffDisputeDetail; onDone: () => void }) {
  const [outcome, setOutcome] = useState<Settlement['outcome'] | null>(null);
  const [amount, setAmount] = useState('');
  const [resolution, setResolution] = useState('');
  const settle = useMutation({
    mutationFn: (data: Settlement) => disputesApi.settle(dispute.id, data),
    onSuccess: () => toast.success('The dispute is settled, and both sides can read your decision.'),
    onError: (error) => toast.error(errorMessage(error, 'The dispute could not be settled. Please try again.')),
    onSettled: onDone,
  });

  return (
    <Card className="p-4 sm:p-6">
      <h2 className="text-2xl font-bold">Settle this dispute</h2>
      <form
        className="mt-4 space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          if (!outcome) return;
          const refund = outcome === 'PARTIAL_REFUND' ? ` Refund: ${formatNgn(Number(amount))}.` : '';
          if (!window.confirm(`${OUTCOMES[outcome]}?${refund} ${EFFECTS[outcome]} This cannot be undone.`)) return;
          settle.mutate({ outcome, resolution, ...(outcome === 'PARTIAL_REFUND' && { refundAmount: Number(amount) }) });
        }}
      >
        <fieldset className="space-y-1">
          <legend className="mb-1 font-medium">What did you find?</legend>
          {(Object.keys(OUTCOMES) as Settlement['outcome'][]).map((value) => (
            <label key={value} className="flex min-h-11 items-start gap-3 py-1.5">
              <input type="radio" name="outcome" required className="mt-1.5" checked={outcome === value} onChange={() => setOutcome(value)} />
              <span>
                <span className="font-medium">{OUTCOMES[value]}</span>
                <span className="block text-sm text-gray-600">{EFFECTS[value]}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {outcome === 'PARTIAL_REFUND' && (
          <div className="max-w-xs">
            <Label htmlFor="refund-amount">Refund in naira</Label>
            <Input
              id="refund-amount"
              type="number"
              inputMode="numeric"
              required
              min={1}
              max={dispute.order.totalAmount - 1}
              step={1}
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
            <p className="mt-1 text-sm text-gray-600">The order is {formatNgn(dispute.order.totalAmount)}</p>
          </div>
        )}
        <div>
          <Label htmlFor="resolution">Explain the decision</Label>
          <Textarea
            id="resolution"
            required
            minLength={10}
            maxLength={2000}
            rows={4}
            value={resolution}
            onChange={(event) => setResolution(event.target.value)}
          />
          <p className="mt-1 text-sm text-gray-600">Both the buyer and the vendor read this. Leave out names and phone numbers.</p>
        </div>
        <div className="flex justify-end">
          <Button type="submit" loading={settle.isPending} disabled={!outcome || resolution.trim().length < 10}>
            Settle dispute
          </Button>
        </div>
      </form>
    </Card>
  );
}
