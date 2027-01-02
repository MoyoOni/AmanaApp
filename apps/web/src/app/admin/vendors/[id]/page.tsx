'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@amana/ui';
import { OPEN_VENDOR_STATUSES, VENDOR_DOCUMENT_KINDS, VENDOR_DOCUMENTS, VendorCheckKind } from '@amana/core';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { LoadState } from '@/components/ui/load-state';
import { RequestStatusBadge } from '@/components/ui/status';
import { Textarea } from '@/components/ui/textarea';
import { VendorDocumentList } from '@/components/vendors/vendor-documents';
import { adminApi } from '@/lib/admin-api';
import { errorMessage } from '@/lib/api';
import { categoryLabel, formatDate, readableCode } from '@/lib/status';
import { vettingApi, type VendorForVetting } from '@/lib/vendor-application-api';
import { useIsAdmin } from '@/store/auth';

const CHECKS: Record<VendorCheckKind, string> = {
  [VendorCheckKind.CAC_NUMBER]: 'The CAC number matches the business on the CAC website',
  [VendorCheckKind.TAX_NUMBER]: 'The tax number belongs to this business',
  [VendorCheckKind.CONTACT_PHONED]: 'I phoned the contact person, and they match their ID',
  [VendorCheckKind.REFERENCES]: 'Two references confirmed their work',
};

export default function AdminVendorPage() {
  const { id } = useParams<{ id: string }>();
  const isAdmin = useIsAdmin();
  const { data: vendor, isLoading, refetch } = useQuery({
    queryKey: ['admin', 'vendors', 'detail', id],
    queryFn: () => vettingApi.get(id),
    refetchOnMount: 'always',
  });
  const change = useMutation({
    mutationFn: ({ run }: { run: () => Promise<unknown>; done: string }) => run(),
    onSuccess: (_result, { done }) => toast.success(done),
    onError: (error) => toast.error(errorMessage(error, 'This could not be changed. Please try again.')),
    onSettled: () => refetch(),
  });

  if (!vendor) return <LoadState isLoading={isLoading} what="this vendor" onRetry={refetch} />;

  const isUndecided = OPEN_VENDOR_STATUSES.some((status) => status === vendor.status);
  const isReady =
    vendor.checks.length === Object.keys(CHECKS).length &&
    VENDOR_DOCUMENT_KINDS.every((kind) => !VENDOR_DOCUMENTS[kind].isRequired || vendor.documents.some(({ label }) => label === kind));
  const setStatus = (status: string, question: string) => {
    if (window.confirm(question)) change.mutate({ run: () => adminApi.updateVettingStatus(id, status), done: `Changed to ${readableCode(status)}.` });
  };

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/vendors" className="inline-flex min-h-11 items-center text-sm text-primary hover:underline">
          ← All vendors
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="break-words text-4xl font-extrabold leading-none">{vendor.legalName}</h1>
          <RequestStatusBadge status={vendor.status} />
        </div>
        <p className="mt-2 text-gray-600">
          {vendor.submittedAt ? `Application sent ${formatDate(vendor.submittedAt)}` : isUndecided ? 'The application is not sent yet' : `Added ${formatDate(vendor.createdAt)}`}
        </p>
      </div>

      <Card className="p-4 sm:p-6">
        <h2 className="mb-4 text-2xl font-bold">Business</h2>
        <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {[
            ['CAC number', vendor.cacNumber],
            ['Tax number', vendor.tin],
            ['Supplies', vendor.categories.map(categoryLabel).join(', ')],
            ['Delivers to', vendor.regions.join(', ')],
            ['Contact person', [vendor.contactName, vendor.contactPhone, vendor.contactEmail].join('\n')],
            ['Amana account', vendor.user && [vendor.user.name, vendor.user.phone, vendor.user.email].join('\n')],
            ['References', vendor.references],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-gray-600">{label}</dt>
              <dd className="whitespace-pre-line break-words font-medium">{value || 'Not given'}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card className="space-y-5 p-4 sm:p-6">
        <h2 className="text-2xl font-bold">Documents</h2>
        <VendorDocumentList documents={vendor.documents} />
      </Card>

      <Checks
        // Starts again from the saved checks whenever they change
        key={vendor.checks.map(({ kind }) => kind).join()}
        vendor={vendor}
        disabled={!isAdmin || change.isPending}
        onSave={(checks) => change.mutate({ run: () => vettingApi.saveChecks(id, checks), done: 'Checks saved.' })}
      />

      {isAdmin && isUndecided && (
        <AskForInfo
          note={vendor.vettingNote}
          isPending={change.isPending}
          onSend={(note) => change.mutate({ run: () => vettingApi.askForInfo(id, note), done: 'The applicant has been told.' })}
        />
      )}

      {isAdmin && (
        <Card className="p-4 sm:p-6">
          <h2 className="text-2xl font-bold">Decision</h2>
          {vendor.status !== 'APPROVED' && !isReady && (
            <p className="mt-2 text-sm text-gray-600">You can approve this vendor once both required documents are here and all four checks are saved.</p>
          )}
          <div className="mt-4 flex flex-wrap gap-3">
            {vendor.status !== 'APPROVED' && (
              <Button
                className="min-h-11"
                disabled={!isReady || change.isPending}
                onClick={() => setStatus('APPROVED', `Approve ${vendor.legalName}? They can then be invited to quote, and their account becomes a vendor account.`)}
              >
                Approve vendor
              </Button>
            )}
            {vendor.status === 'APPROVED' && (
              <Button
                variant="secondary"
                className="min-h-11"
                disabled={change.isPending}
                onClick={() => setStatus('SUSPENDED', `Suspend ${vendor.legalName}? They cannot quote until you approve them again.`)}
              >
                Suspend
              </Button>
            )}
            {vendor.status !== 'DEACTIVATED' && (
              <Button
                variant="danger"
                className="min-h-11"
                disabled={change.isPending}
                onClick={() =>
                  setStatus('DEACTIVATED', isUndecided ? `Turn down ${vendor.legalName}?` : `Close the vendor account of ${vendor.legalName}?`)
                }
              >
                {isUndecided ? 'Turn down' : 'Close account'}
              </Button>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}

function Checks({ vendor, disabled, onSave }: { vendor: VendorForVetting; disabled: boolean; onSave: (checks: string[]) => void }) {
  const saved = vendor.checks.map(({ kind }) => kind);
  const [chosen, setChosen] = useState<VendorCheckKind[]>(Object.values(VendorCheckKind).filter((kind) => saved.includes(kind)));
  const isChanged = chosen.length !== saved.length || chosen.some((kind) => !saved.includes(kind));

  return (
    <Card className="p-4 sm:p-6">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onSave(chosen);
        }}
      >
        <fieldset disabled={disabled}>
          <legend className="font-display text-2xl font-bold">Checks</legend>
          {Object.values(VendorCheckKind).map((kind) => {
            const check = vendor.checks.find((done) => done.kind === kind);
            return (
              <label key={kind} className="flex min-h-11 items-start gap-3 py-2">
                <input
                  type="checkbox"
                  className="mt-1.5"
                  checked={chosen.includes(kind)}
                  onChange={(event) => setChosen(event.target.checked ? [...chosen, kind] : chosen.filter((other) => other !== kind))}
                />
                <span>
                  {CHECKS[kind]}
                  {check && (
                    <span className="block text-sm text-gray-600">
                      {check.checkedBy.name}, {formatDate(check.checkedAt)}
                    </span>
                  )}
                </span>
              </label>
            );
          })}
          {isChanged && (
            <Button type="submit" className="mt-3 min-h-11">
              Save checks
            </Button>
          )}
        </fieldset>
      </form>
    </Card>
  );
}

function AskForInfo({ note, isPending, onSend }: { note: string | null; isPending: boolean; onSend: (note: string) => void }) {
  const [text, setText] = useState('');
  return (
    <Card className="p-4 sm:p-6">
      <h2 className="text-2xl font-bold">Ask for something more</h2>
      {note && (
        <p className="mt-2 max-w-[70ch] whitespace-pre-line break-words text-sm">
          <span className="font-medium">Waiting for the applicant:</span> {note}
        </p>
      )}
      <form
        className="mt-3 space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          onSend(text);
          setText('');
        }}
      >
        <div>
          <Label htmlFor="info-note">What do you need?</Label>
          <Textarea id="info-note" rows={3} required minLength={10} maxLength={1000} value={text} onChange={(event) => setText(event.target.value)} />
          <p className="mt-1 text-sm text-gray-600">The applicant reads this.</p>
        </div>
        <Button type="submit" variant="secondary" className="min-h-11" disabled={isPending || text.trim().length < 10}>
          Send to the applicant
        </Button>
      </form>
    </Card>
  );
}
