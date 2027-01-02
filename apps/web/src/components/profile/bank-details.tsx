'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@amana/ui';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LoadState } from '@/components/ui/load-state';
import { errorMessage } from '@/lib/api';
import { bankApi } from '@/lib/bank-api';
import { formatDate } from '@/lib/status';

const EMPTY = { bankName: '', bankAccountNo: '', bankAccountName: '', password: '' };

export function BankDetailsCard() {
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const { data: details, isLoading, refetch } = useQuery({ queryKey: ['bank-details'], queryFn: bankApi.get, refetchOnMount: 'always' });
  const save = useMutation({
    mutationFn: () => bankApi.save(form),
    onSuccess: (saved) => {
      queryClient.setQueryData(['bank-details'], saved);
      toast.success('Saved. Amana will call you to confirm these details.');
      close();
    },
    onError: (error) => toast.error(errorMessage(error, 'Your bank details could not be saved. Please try again.')),
  });
  const close = () => {
    setIsOpen(false);
    setForm(EMPTY);
  };

  if (!details) return <LoadState isLoading={isLoading} what="your bank details" onRetry={refetch} />;

  const hasDetails = details.bankAccountNo !== null;
  const field = (name: keyof typeof EMPTY) => ({
    id: name,
    value: form[name],
    required: true,
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [name]: event.target.value }),
  });

  return (
    <Card className="p-4 sm:p-6" id="bank">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-2xl font-bold">Bank details</h2>
          <p className="text-sm text-gray-600">
            {!hasDetails
              ? 'Add the account that Amana should pay you into.'
              : details.isConfirmed
                ? 'Confirmed. Amana pays you into this account.'
                : 'Waiting for Amana to confirm. We will call the phone number on your account before we pay you.'}
          </p>
        </div>
        {!isOpen && (
          <Button variant={hasDetails ? 'secondary' : 'primary'} onClick={() => setIsOpen(true)}>
            {hasDetails ? 'Change' : 'Add bank details'}
          </Button>
        )}
      </div>

      {hasDetails && !isOpen && (
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
          {[
            ['Bank', details.bankName],
            ['Account number', details.bankAccountNo],
            ['Name on the account', details.bankAccountName],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-gray-600">{label}</dt>
              <dd className="break-words font-medium">{value}</dd>
            </div>
          ))}
          {details.changedAt && <p className="text-gray-600 sm:col-span-3">Saved on {formatDate(details.changedAt)}</p>}
        </dl>
      )}

      {isOpen && (
        <form
          className="mt-6 space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate();
          }}
        >
          <div>
            <Label htmlFor="bankName">Bank</Label>
            <Input {...field('bankName')} minLength={2} maxLength={100} />
          </div>
          <div>
            <Label htmlFor="bankAccountNo">Account number (10 digits)</Label>
            <Input {...field('bankAccountNo')} inputMode="numeric" pattern="\d{10}" maxLength={10} title="10 digits" />
          </div>
          <div>
            <Label htmlFor="bankAccountName">Name on the account</Label>
            <Input {...field('bankAccountName')} minLength={2} maxLength={200} />
          </div>
          <div>
            <Label htmlFor="password">Your Amana password</Label>
            <Input {...field('password')} type="password" autoComplete="current-password" />
          </div>
          {hasDetails && <p className="text-sm text-gray-600">Payments to you wait until Amana has confirmed the new account.</p>}
          <div className="flex flex-wrap justify-end gap-3">
            <Button type="button" variant="ghost" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" loading={save.isPending}>
              Save bank details
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}
