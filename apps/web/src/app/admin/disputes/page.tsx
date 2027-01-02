'use client';

import Link from 'next/link';
import { DisputeSeverity, DisputeStatus, DisputeType } from '@amana/core';
import { Card } from '@/components/ui/card';
import { LoadState } from '@/components/ui/load-state';
import { Pager } from '@/components/ui/pager';
import { RequestStatusBadge } from '@/components/ui/status';
import { disputesApi, PROBLEMS } from '@/lib/disputes-api';
import { formatDate, orderRef, readableCode } from '@/lib/status';
import { usePagedList } from '@/lib/use-paged-list';

const HEADINGS = ['Order', 'Problem', 'Severity', 'Reported by', 'Date', 'Status'];

export default function AdminDisputesPage() {
  const { rows: disputes, filters, setFilters, refresh, isLoading, loadFailed, pager } = usePagedList('disputes', disputesApi.getAll, {
    status: 'all',
    type: 'all',
    severity: 'all',
  });

  if (isLoading || loadFailed) return <LoadState isLoading={isLoading} what="the disputes" onRetry={refresh} />;

  const choices = [
    { name: 'status', all: 'All Statuses', values: Object.values(DisputeStatus), label: readableCode },
    { name: 'type', all: 'All Problems', values: Object.values(DisputeType), label: (type: string) => PROBLEMS[type as keyof typeof PROBLEMS] },
    { name: 'severity', all: 'All Severities', values: Object.values(DisputeSeverity), label: readableCode },
  ] as const;

  return (
    <>
      <div className="mb-6">
        <h1 className="text-4xl font-extrabold leading-none">Disputes</h1>
        <p className="mt-2 text-gray-600">An order and its money are on hold while a dispute is open</p>
      </div>

      <Card className="p-6">
        <div className="mb-6 flex flex-wrap gap-3">
          {choices.map(({ name, all, values, label }) => (
            <select
              key={name}
              aria-label={`Filter by ${name}`}
              value={filters[name]}
              onChange={(event) => setFilters({ ...filters, [name]: event.target.value })}
              className="rounded-md border border-gray-300 px-3 py-2 text-sm"
            >
              <option value="all">{all}</option>
              {values.map((value) => (
                <option key={value} value={value}>
                  {label(value)}
                </option>
              ))}
            </select>
          ))}
        </div>

        <div className="overflow-x-auto">
          <table className="phone-cards min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                {HEADINGS.map((heading) => (
                  <th key={heading} className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 bg-white text-sm">
              {disputes.map((dispute) => (
                <tr key={dispute.id} className="hover:bg-gray-50">
                  <td data-label="Order" className="whitespace-nowrap px-6 py-4 font-medium">
                    <Link href={`/admin/disputes/${dispute.id}`} className="inline-flex min-h-11 items-center text-primary hover:underline">
                      {orderRef(dispute.order)}
                    </Link>
                  </td>
                  <td data-label="Problem" className="px-6 py-4">{PROBLEMS[dispute.type]}</td>
                  <td data-label="Severity" className="whitespace-nowrap px-6 py-4">{readableCode(dispute.severity)}</td>
                  <td data-label="Reported by" className="whitespace-nowrap px-6 py-4">
                    {dispute.raisedBy.name} ({readableCode(dispute.raisedBy.role)})
                  </td>
                  <td data-label="Date" className="whitespace-nowrap px-6 py-4">{formatDate(dispute.createdAt)}</td>
                  <td data-label="Status" className="whitespace-nowrap px-6 py-4">
                    <RequestStatusBadge status={dispute.status} />
                  </td>
                </tr>
              ))}
              {disputes.length === 0 && (
                <tr>
                  <td colSpan={HEADINGS.length} className="px-6 py-4 text-center text-gray-500">
                    No disputes found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Pager {...pager} />
      </Card>
    </>
  );
}
