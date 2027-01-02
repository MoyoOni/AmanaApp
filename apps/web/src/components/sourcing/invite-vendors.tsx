'use client';

import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@amana/ui';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LoadState } from '@/components/ui/load-state';
import { Textarea } from '@/components/ui/textarea';
import { errorMessage } from '@/lib/api';
import { sourcingApi, type Invitation, type SourcingRequest } from '@/lib/sourcing-api';
import { categoryLabel, formatDate, readableCode } from '@/lib/status';

const DAY = 86_400_000;
const inputDate = (days: number) => new Date(Date.now() + days * DAY).toISOString().slice(0, 10);

function replyState({ respondedAt, isLate }: Invitation) {
  if (respondedAt) return `Replied ${formatDate(respondedAt)}${isLate ? ', after the deadline' : ''}`;
  return isLate ? 'No reply, deadline passed' : 'Waiting for a reply';
}

interface InviteVendorsProps {
  request: SourcingRequest;
  isOpen: boolean;
  onDone: () => void;
}

export function InviteVendors({ request, isOpen, onDone }: InviteVendorsProps) {
  const [isChoosing, setIsChoosing] = useState(false);

  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Invited vendors</h2>
        {isOpen && !isChoosing && <Button onClick={() => setIsChoosing(true)}>Invite vendors</Button>}
      </div>

      {request.rfqs.length === 0 ? (
        <p className="mt-3 text-sm text-gray-600">Nobody yet. Only the vendors you invite can see this request.</p>
      ) : (
        <ul className="mt-3 divide-y divide-gray-200 text-sm">
          {request.rfqs.map((rfq) => (
            <li key={rfq.id} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-3">
              <span className="font-medium">{rfq.vendor.legalName}</span>
              <span className={rfq.isLate ? 'text-red-700' : 'text-gray-600'}>
                {replyState(rfq)} · Deadline {formatDate(rfq.deadline)}
              </span>
            </li>
          ))}
        </ul>
      )}

      {isChoosing && (
        <InviteForm
          request={request}
          onCancel={() => setIsChoosing(false)}
          onDone={() => {
            setIsChoosing(false);
            onDone();
          }}
        />
      )}
    </Card>
  );
}

function InviteForm({ request, onCancel, onDone }: { request: SourcingRequest; onCancel: () => void; onDone: () => void }) {
  const [vendorIds, setVendorIds] = useState<string[]>([]);
  const [deadline, setDeadline] = useState(inputDate(3));
  const [notes, setNotes] = useState('');
  const { data: vendors, isLoading, refetch } = useQuery({
    queryKey: ['admin', 'sourcing', request.id, 'vendors'],
    queryFn: () => sourcingApi.getVendors(request.id),
  });
  const invite = useMutation({
    mutationFn: () =>
      sourcingApi.invite(request.id, { vendorIds, deadline: new Date(deadline).toISOString(), notes: notes.trim() || undefined }),
    onSuccess: () => {
      toast.success('Invitations sent. Vendors see them when they sign in.');
      onDone();
    },
    onError: (error) => toast.error(errorMessage(error, 'The vendors could not be invited. Please try again.')),
  });

  if (!vendors) return <LoadState isLoading={isLoading} what="the vendors" onRetry={refetch} />;

  return (
    <form
      className="mt-6 space-y-4 border-t border-gray-200 pt-6"
      onSubmit={(event) => {
        event.preventDefault();
        invite.mutate();
      }}
    >
      <fieldset>
        <legend className="font-medium">Approved vendors for {categoryLabel(request.category)}</legend>
        <p className="text-sm text-gray-600">
          Aim for 2 to 5. Vendors who serve {request.deliveryCity || 'the delivery area'} come first. Inviting a vendor again changes their
          deadline.
        </p>
        {vendors.length === 0 && <p className="mt-3 text-sm">No approved vendor serves this category yet.</p>}
        {vendors.map((vendor) => (
          <label key={vendor.id} className="flex min-h-11 items-start gap-3 py-2 text-sm">
            <input
              type="checkbox"
              className="mt-1"
              disabled={!vendor.canSignIn}
              checked={vendorIds.includes(vendor.id)}
              onChange={(e) => setVendorIds(e.target.checked ? [...vendorIds, vendor.id] : vendorIds.filter((id) => id !== vendor.id))}
            />
            <span>
              <span className="font-medium">{vendor.legalName}</span>
              {request.rfqs.some(({ vendorId }) => vendorId === vendor.id) && ' (already invited)'}
              <span className="block text-gray-600">
                {[
                  readableCode(vendor.tier),
                  vendor.totalOrders > 0 ? `${Math.round(vendor.onTimeRate)}% on time` : 'No orders yet',
                  vendor.servesArea ? 'Serves this area' : `Serves ${vendor.regions.join(', ') || 'no listed area'}`,
                ].join(' · ')}
              </span>
              {!vendor.canSignIn && <span className="block text-red-700">Has no login yet, so cannot be invited</span>}
            </span>
          </label>
        ))}
      </fieldset>

      <div className="max-w-xs">
        <Label htmlFor="deadline">Reply by *</Label>
        <Input id="deadline" type="date" min={inputDate(0)} value={deadline} onChange={(e) => setDeadline(e.target.value)} required />
      </div>
      <div>
        <Label htmlFor="invite-notes">Notes for the vendors</Label>
        <Textarea id="invite-notes" rows={3} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} />
        <p className="mt-1 text-sm text-gray-600">Vendors do not see the buyer&apos;s name, budget or street address.</p>
      </div>

      <div className="flex flex-wrap justify-end gap-3">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={vendorIds.length === 0 || invite.isPending}>
          {vendorIds.length === 1 ? 'Invite 1 vendor' : `Invite ${vendorIds.length} vendors`}
        </Button>
      </div>
    </form>
  );
}
