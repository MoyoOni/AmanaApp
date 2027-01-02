'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@amana/ui';
import { Card } from '@/components/ui/card';
import { LoadState } from '@/components/ui/load-state';
import { errorMessage } from '@/lib/api';
import { financeApi, type BankChange } from '@/lib/finance-api';
import { formatDate } from '@/lib/status';
import { useAuthStore } from '@/store/auth';

export function BankChanges() {
  const { data: changes, isLoading, refetch } = useQuery({
    queryKey: ['finance', 'bank-changes'],
    queryFn: financeApi.getBankChanges,
    refetchOnMount: 'always',
  });

  if (!changes) return <LoadState isLoading={isLoading} what="the bank details to confirm" onRetry={refetch} />;
  if (changes.length === 0) return null;

  return (
    <section aria-labelledby="bank-changes" className="mb-8">
      <h2 id="bank-changes" className="mb-1 text-2xl font-bold">
        Bank details to confirm
      </h2>
      <p className="mb-4 text-gray-600">Vendors are not paid until you have called them and confirmed the account.</p>
      <div className="space-y-4">
        {changes.map((change) => (
          <ChangeCard key={change.id} change={change} />
        ))}
      </div>
    </section>
  );
}

function ChangeCard({ change }: { change: BankChange }) {
  const isFinance = useAuthStore((state) => state.user?.role === 'FINANCE');
  const queryClient = useQueryClient();
  const confirm = useMutation({
    mutationFn: () => financeApi.confirmBankChange(change.id),
    onSuccess: () => toast.success(`The bank details of ${change.vendorName} are confirmed.`),
    onError: (error) => toast.error(errorMessage(error, 'The details could not be confirmed. Please try again.')),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['finance'] }),
  });
  const facts = [
    ['Bank', change.bankName],
    ['Account number', change.bankAccountNo],
    ['Account name', change.bankAccountName],
    ['Before', change.previousBankAccountNo ? `${change.previousBankName}, ${change.previousBankAccountNo}` : 'None recorded'],
    ['Saved on', formatDate(change.createdAt)],
  ];

  return (
    <Card className="p-4 sm:p-6">
      <h3 className="text-lg font-semibold">{change.vendorName}</h3>
      <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3 lg:grid-cols-5">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-gray-600">{label}</dt>
            <dd className="break-words font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t-2 border-surface pt-4">
        <p className="min-w-0">
          {change.callPhone ? (
            <>
              Call {change.callName} on{' '}
              <a href={`tel:${change.callPhone}`} className="font-semibold underline">
                {change.callPhone}
              </a>{' '}
              and ask them to read the account number to you.
            </>
          ) : (
            'No one signs in for this vendor, so there is no phone number to call.'
          )}
        </p>
        {isFinance && (
          <Button
            loading={confirm.isPending}
            onClick={() =>
              window.confirm(`Did ${change.vendorName} confirm account ${change.bankAccountNo} by phone?`) && confirm.mutate()
            }
          >
            Confirm details
          </Button>
        )}
      </div>
    </Card>
  );
}
