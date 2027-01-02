'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@amana/ui';
import { DELIVERY_PROOF_TYPES } from '@amana/core';
import { Card } from '@/components/ui/card';
import { errorMessage } from '@/lib/api';
import { ordersApi, type OrderDetail } from '@/lib/orders-api';

export function ApproveDelivery({ order }: { order: OrderDetail }) {
  const queryClient = useQueryClient();
  const [chosen, setChosen] = useState<string[]>([]);
  const possible = (order.attachments ?? []).filter(({ fileType }) => DELIVERY_PROOF_TYPES.includes(fileType));
  const approve = useMutation({
    mutationFn: () => ordersApi.approveDelivery(order.id, chosen),
    onSuccess: () => toast.success('Delivery approved. Finance can now pay the vendor.'),
    onError: (error) => toast.error(errorMessage(error, 'The delivery could not be approved. Please try again.')),
    onSettled: () => queryClient.invalidateQueries(),
  });

  return (
    <Card className="mt-6 p-4 sm:p-6">
      <h2 className="text-2xl font-bold">Approve the delivery</h2>
      <p className="mt-2 max-w-[70ch]">
        Open the delivery photos and signed notes above and check them against the order. Then choose the ones that prove it. The person who approves
        cannot also release the money.
      </p>
      {possible.length === 0 ? (
        <p className="mt-4 font-medium">Add at least one delivery photo or signed note first (JPG, PNG or PDF).</p>
      ) : (
        <form
          className="mt-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (window.confirm('Approve this delivery? The vendor can then be paid.')) approve.mutate();
          }}
        >
          <fieldset>
            <legend className="font-medium">Proof of delivery</legend>
            {possible.map(({ id, fileName }) => (
              <label key={id} className="flex min-h-11 items-center gap-3">
                <input
                  type="checkbox"
                  checked={chosen.includes(id)}
                  onChange={(event) => setChosen(event.target.checked ? [...chosen, id] : chosen.filter((other) => other !== id))}
                />
                <span className="min-w-0 break-words">{fileName}</span>
              </label>
            ))}
          </fieldset>
          <Button type="submit" className="mt-4" loading={approve.isPending} disabled={chosen.length === 0}>
            Approve delivery
          </Button>
        </form>
      )}
    </Card>
  );
}
