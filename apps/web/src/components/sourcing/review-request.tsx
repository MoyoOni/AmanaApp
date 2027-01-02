'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@amana/ui';
import { REQUEST_REVIEW_STATUSES, RequestCheck, RequestStatus } from '@amana/core';
import { StaffNote } from '@/components/sourcing/staff-note';
import { RecordFiles } from '@/components/files/record-files';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { errorMessage } from '@/lib/api';
import { filesApi } from '@/lib/files-api';
import { sourcingApi, type SourcingRequest } from '@/lib/sourcing-api';
import { useIsAdmin } from '@/store/auth';

const CHECKS: Record<RequestCheck, string> = {
  [RequestCheck.UNITS_AND_QUANTITIES]: 'Units and quantities are confirmed',
  [RequestCheck.SPECIFICATIONS]: 'Specifications are clear',
  [RequestCheck.NOTHING_MISSING]: 'Nothing is missing, or the buyer has filled the gaps',
};

// Quantity stays text while typing, so that "1." and an empty box are possible
interface ItemRow {
  key: number;
  description: string;
  quantity: string;
  unit: string;
  specification: string;
}

let nextKey = 0;
const newRow = (): ItemRow => ({ key: nextKey++, description: '', quantity: '1', unit: '', specification: '' });

interface ReviewRequestProps {
  request: SourcingRequest;
  onDone: () => void;
}

export function ReviewRequest({ request, onDone }: ReviewRequestProps) {
  const isAdmin = useIsAdmin();
  const [rows, setRows] = useState<ItemRow[]>(() =>
    request.items.length > 0
      ? request.items.map((item) => ({ ...newRow(), ...item, quantity: String(item.quantity), specification: item.specification ?? '' }))
      : [newRow()],
  );
  const [checks, setChecks] = useState(request.checks);
  const canEdit = isAdmin && REQUEST_REVIEW_STATUSES.some((status) => status === request.status);
  const isBeforeSourcing = request.status === RequestStatus.SUBMITTED || request.status === RequestStatus.UNDER_REVIEW;

  const share = useMutation({
    mutationFn: ({ id, shared }: { id: string; shared: boolean }) => filesApi.share(id, shared),
    onError: (error) => toast.error(errorMessage(error, 'This could not be changed. Please try again.')),
    onSettled: onDone,
  });
  const save = useMutation({
    mutationFn: async (isReady: boolean) => {
      await sourcingApi.saveReview(request.id, {
        checks,
        items: rows
          .filter(({ description, unit }) => description.trim() || unit.trim())
          .map(({ description, quantity, unit, specification }) => ({
            description: description.trim(),
            quantity: Number(quantity),
            unit: unit.trim(),
            specification: specification.trim() || undefined,
          })),
      });
      if (isReady) await sourcingApi.markReady(request.id);
    },
    onSuccess: (_result, isReady) => toast.success(isReady ? 'Ready. You can invite vendors now.' : 'Review saved.'),
    onError: (error) => toast.error(errorMessage(error, 'The review could not be saved. Please try again.')),
    onSettled: onDone,
  });

  const change = (key: number, field: keyof Omit<ItemRow, 'key'>, value: string) =>
    setRows(rows.map((row) => (row.key === key ? { ...row, [field]: value } : row)));

  return (
    <Card className="space-y-6 p-6">
      <div>
        <h2 className="text-2xl font-bold">Review</h2>
        <p className="text-sm text-gray-600">Turn the request into a clear list. Vendors see this list and price each item.</p>
        {request.status === RequestStatus.SUBMITTED && (
          <p className="text-sm text-gray-600">Once you save, the buyer can no longer change the request.</p>
        )}
        {canEdit && request.rfqs.length > 0 && (
          <p className="mt-2 rounded-lg bg-accent p-3 text-sm text-text">
            Vendors are already invited. Quotes they have sent do not change when you change this list.
          </p>
        )}
      </div>

      <form
        className="space-y-6"
        onSubmit={(event) => {
          event.preventDefault();
          const submitter = (event.nativeEvent as SubmitEvent).submitter;
          save.mutate(submitter?.getAttribute('value') === 'ready');
        }}
      >
        <fieldset disabled={!canEdit} className="space-y-4">
          <legend className="font-medium">Items</legend>
          {rows.map((row, index) => (
            <div key={row.key} className="grid grid-cols-2 gap-2 md:grid-cols-12">
              <div className="col-span-2 md:col-span-4">
                <Input
                  aria-label={`Item ${index + 1}: description`}
                  placeholder="Item"
                  maxLength={500}
                  required={Boolean(row.unit)}
                  value={row.description}
                  onChange={(e) => change(row.key, 'description', e.target.value)}
                />
              </div>
              <div className="md:col-span-1">
                <Input
                  aria-label={`Item ${index + 1}: quantity`}
                  type="number"
                  min="0.001"
                  step="any"
                  required
                  value={row.quantity}
                  onChange={(e) => change(row.key, 'quantity', e.target.value)}
                />
              </div>
              <div className="md:col-span-2">
                <Input
                  aria-label={`Item ${index + 1}: unit`}
                  placeholder="Unit, such as bag"
                  maxLength={50}
                  required={Boolean(row.description)}
                  value={row.unit}
                  onChange={(e) => change(row.key, 'unit', e.target.value)}
                />
              </div>
              <div className="col-span-2 md:col-span-4">
                <Input
                  aria-label={`Item ${index + 1}: specification`}
                  placeholder="Specification, such as brand or size"
                  maxLength={1000}
                  value={row.specification}
                  onChange={(e) => change(row.key, 'specification', e.target.value)}
                />
              </div>
              {canEdit && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="min-h-11 text-signal"
                  aria-label={`Remove item ${index + 1}`}
                  onClick={() => setRows(rows.filter(({ key }) => key !== row.key))}
                >
                  Remove
                </Button>
              )}
            </div>
          ))}
          {canEdit && (
            <Button type="button" variant="secondary" size="sm" className="min-h-11" onClick={() => setRows([...rows, newRow()])}>
              + Add item
            </Button>
          )}
        </fieldset>

        <fieldset disabled={!canEdit}>
          <legend className="font-medium">Checklist</legend>
          {Object.values(RequestCheck).map((check) => (
            <label key={check} className="flex min-h-11 items-center gap-3 text-sm">
              <input
                type="checkbox"
                checked={checks.includes(check)}
                onChange={(e) => setChecks(e.target.checked ? [...checks, check] : checks.filter((other) => other !== check))}
              />
              {CHECKS[check]}
            </label>
          ))}
        </fieldset>

        {canEdit && (
          <div className="flex flex-wrap justify-end gap-3">
            <Button type="submit" variant={isBeforeSourcing ? 'secondary' : 'primary'} disabled={save.isPending}>
              Save review
            </Button>
            {isBeforeSourcing && (
              <Button type="submit" value="ready" disabled={save.isPending}>
                Ready for sourcing
              </Button>
            )}
          </div>
        )}
      </form>

      <div className="border-t border-gray-200 pt-4">
        <StaffNote id="request-notes" text={request.internalNotes} onSave={(text) => sourcingApi.saveRequestNotes(request.id, text)} />
      </div>
      {request.attachments.length > 0 && (
        <div>
          <h3 className="font-medium">Files from the buyer</h3>
          <p className="mb-2 text-sm text-gray-600">
            Vendors see only the files you share. Open each one first, and keep back any that name the buyer or show their phone number.
          </p>
          <RecordFiles
            owner="requests"
            ownerId={request.id}
            files={request.attachments}
            empty="No files."
            control={(file) => (
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={file.sharedWithVendors}
                  disabled={!isAdmin || share.isPending}
                  onChange={(event) => share.mutate({ id: file.id, shared: event.target.checked })}
                />
                Share with invited vendors
              </label>
            )}
          />
        </div>
      )}
    </Card>
  );
}
