'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@amana/ui';
import { VENDOR_DOCUMENT_KINDS, VENDOR_DOCUMENTS } from '@amana/core';
import { BuyerPage } from '@/components/layout/buyer-page';
import { Card } from '@/components/ui/card';
import { LoadState } from '@/components/ui/load-state';
import { ApplicationForm } from '@/components/vendors/application-form';
import { applicationKey, VendorDocuments } from '@/components/vendors/vendor-documents';
import { errorMessage } from '@/lib/api';
import { categoryLabel, formatDate } from '@/lib/status';
import { applicationApi, type VendorApplication } from '@/lib/vendor-application-api';
import { useAuthStore } from '@/store/auth';

export default function ApplyPage() {
  const role = useAuthStore((state) => state.user?.role);
  const canApply = role === 'BUYER' || role === 'VENDOR';
  const { data: application, isLoading, refetch } = useQuery({
    queryKey: applicationKey,
    queryFn: applicationApi.get,
    refetchOnMount: 'always',
    enabled: canApply,
  });

  return (
    <BuyerPage title="Become an Amana vendor" intro="Apply once. We check every business before it can quote.">
      {role && !canApply ? (
        <Card className="p-4 sm:p-6">Staff accounts cannot apply. Please use a separate account.</Card>
      ) : application === undefined ? (
        <LoadState isLoading={isLoading || !role} what="your application" onRetry={refetch} />
      ) : (
        <Application application={application} />
      )}
    </BuyerPage>
  );
}

function Application({ application }: { application: VendorApplication | null }) {
  if (application?.status === 'APPROVED') {
    return (
      <Card className="p-4 sm:p-6">
        <h2 className="text-2xl font-bold">You are an approved vendor</h2>
        <p className="mt-2 max-w-[65ch]">Next, add the bank account we should pay you into. We will invite you when a request fits your business.</p>
        {/* A full page load, because this account was a buyer's when the page was opened */}
        <a
          href="/vendor/profile"
          className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-primary px-5 py-2 font-semibold text-white hover:bg-primary-dark"
        >
          Open my vendor pages
        </a>
      </Card>
    );
  }
  if (application && (application.status === 'SUSPENDED' || application.status === 'DEACTIVATED')) {
    return (
      <Card className="p-4 sm:p-6">
        <h2 className="text-2xl font-bold">{application.legalName}</h2>
        <p className="mt-2 max-w-[65ch]">
          {application.status === 'SUSPENDED' ? 'This vendor account is on hold. You cannot quote for now.' : 'This vendor account is closed.'}
        </p>
      </Card>
    );
  }
  return <OpenApplication application={application} />;
}

function OpenApplication({ application }: { application: VendorApplication | null }) {
  const queryClient = useQueryClient();
  const [isEditing, setIsEditing] = useState(false);
  const submit = useMutation({
    mutationFn: applicationApi.submit,
    onSuccess: () => toast.success('Your application is with us.'),
    onError: (error) => toast.error(errorMessage(error, 'Your application could not be sent. Please try again.')),
    onSettled: () => queryClient.invalidateQueries({ queryKey: applicationKey }),
  });
  const missing = VENDOR_DOCUMENT_KINDS.filter(
    (kind) => VENDOR_DOCUMENTS[kind].isRequired && !application?.documents.some(({ label }) => label === kind),
  ).map((kind) => VENDOR_DOCUMENTS[kind].name);
  const isWaiting = Boolean(application?.submittedAt) && !application?.vettingNote;

  return (
    <>
      {application?.vettingNote ? (
        <Card className="bg-accent p-4 text-text sm:p-6">
          <h2 className="text-2xl font-bold">We need something more</h2>
          <p className="mt-2 max-w-[65ch] whitespace-pre-line break-words">{application.vettingNote}</p>
        </Card>
      ) : isWaiting && application?.submittedAt ? (
        <Card className="p-4 sm:p-6">
          <h2 className="text-2xl font-bold">We are checking your application</h2>
          <p className="mt-2 max-w-[65ch]">
            You sent it on {formatDate(application.submittedAt)}. We will call you and your references, and tell you here when there is a decision.
          </p>
        </Card>
      ) : (
        <Card className="p-4 sm:p-6">
          <h2 className="text-2xl font-bold">Before you start</h2>
          <p className="mt-2 max-w-[65ch]">
            When we approve you, this account becomes a vendor account and can no longer buy. If you also buy through Amana, please{' '}
            apply with a separate account. Have your CAC certificate and the contact person&rsquo;s ID ready.
          </p>
        </Card>
      )}

      <Card className="p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-bold">1. Your business</h2>
          {application && !isEditing && (
            <Button variant="secondary" className="min-h-11" onClick={() => setIsEditing(true)}>
              Change
            </Button>
          )}
        </div>
        {application && !isEditing ? (
          <dl className="divide-y-2 divide-surface border-t-2 border-surface">
            {[
              ['Name', application.legalName],
              ['CAC number', application.cacNumber],
              ['Tax number', application.tin],
              ['Supplies', application.categories.map(categoryLabel).join(', ')],
              ['Delivers to', application.regions.join(', ')],
              ['Contact', [application.contactName, application.contactPhone, application.contactEmail].join(', ')],
              ['References', application.references],
            ].map(([label, value]) => (
              <div key={label} className="grid grid-cols-[6.5rem_1fr] gap-3 py-3">
                <dt className="text-gray-600">{label}</dt>
                <dd className="min-w-0 whitespace-pre-line break-words font-medium">{value || 'Not given'}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <ApplicationForm application={application} onSaved={() => setIsEditing(false)} />
        )}
      </Card>

      {application && (
        <Card className="p-4 sm:p-6">
          <h2 className="mb-2 text-2xl font-bold">2. Your documents</h2>
          <VendorDocuments application={application} />
        </Card>
      )}

      {application && !isWaiting && (
        <Card className="p-4 sm:p-6">
          <h2 className="text-2xl font-bold">3. Send it to us</h2>
          <p className="mt-2">{missing.length > 0 ? `Still missing: ${missing.join(', ')}.` : 'Everything we need is here.'}</p>
          <Button
            variant="accent"
            className="mt-4 min-h-12 w-full font-display text-2xl font-bold sm:w-auto sm:px-10"
            loading={submit.isPending}
            disabled={missing.length > 0 || isEditing}
            onClick={() => submit.mutate()}
          >
            Send application
          </Button>
        </Card>
      )}
    </>
  );
}
