'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import { cn } from '@amana/ui';
import { RequestStatus } from '@amana/core';
import { Header } from '@/components/layout/header';
import { ProjectList, ProjectRow } from '@/components/projects/project-row';
import { Card } from '@/components/ui/card';
import { LoadState } from '@/components/ui/load-state';
import { adminApi } from '@/lib/admin-api';
import { disputesApi } from '@/lib/disputes-api';
import { requestStage } from '@/lib/stages';
import { categoryLabel, formatDate, requestRef, requestStatusLabel, requestTitle } from '@/lib/status';

const RECENT = 5;

const countRequests = (status: RequestStatus) => adminApi.getAllRequests({ status, limit: 1 }).then(({ pagination }) => pagination.total);

async function loadWork() {
  const [submitted, reviewing, sourcing, disputes, recent] = await Promise.all([
    countRequests(RequestStatus.SUBMITTED),
    countRequests(RequestStatus.UNDER_REVIEW),
    countRequests(RequestStatus.SOURCING),
    disputesApi.getDisputeStats(),
    adminApi.getRecentRequests(RECENT),
  ]);
  return {
    queues: [
      { title: 'New requests to review', count: submitted, href: `/admin/requests?status=${RequestStatus.SUBMITTED}` },
      { title: 'Open disputes', count: disputes.open, href: '/admin/disputes' },
      { title: 'Reviews to finish', count: reviewing, href: `/admin/requests?status=${RequestStatus.UNDER_REVIEW}` },
      { title: 'Requests being sourced', count: sourcing, href: `/admin/requests?status=${RequestStatus.SOURCING}` },
    ],
    recent,
  };
}

export default function AdminDashboardPage() {
  const { data, isLoading, refetch } = useQuery({ queryKey: ['admin', 'work'], queryFn: loadWork, refetchOnMount: 'always' });

  if (!data) return <LoadState isLoading={isLoading} what="your work" onRetry={refetch} />;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Header title="What needs you" subtitle="Work waiting for Amana staff." />

      <ul className="divide-y-2 divide-surface overflow-hidden rounded-lg bg-white">
        {data.queues.map(({ title, count, href }, index) => (
          <li key={title}>
            <Link href={href} className="group flex items-stretch -outline-offset-4">
              <span
                className={cn(
                  'flex w-28 shrink-0 items-center justify-center py-3 font-display text-5xl font-extrabold leading-none',
                  // The first two hold somebody up until staff act
                  count === 0 ? 'bg-surface-alt text-primary-dark' : index < 2 ? 'bg-signal text-white' : 'bg-primary text-white',
                )}
              >
                {count}
              </span>
              <span className="flex flex-1 items-center justify-between gap-4 px-4 font-semibold group-hover:underline lg:px-6">
                {title}
                <ChevronRight className="h-5 w-5 shrink-0" aria-hidden="true" />
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <section aria-labelledby="recent">
        <h2 id="recent" className="mb-2 pt-2 text-2xl font-bold">
          Latest requests
        </h2>
        {data.recent.length === 0 ? (
          <Card className="p-6 text-gray-600">No requests yet.</Card>
        ) : (
          <ProjectList>
            {data.recent.map((request) => (
              <ProjectRow
                key={request.id}
                href={`/admin/requests/${request.id}`}
                title={requestTitle(request.description)}
                stage={requestStage(request.status)}
                details={`${requestRef(request)} · ${categoryLabel(request.category)} · ${requestStatusLabel(request.status)}`}
                aside={
                  <>
                    <span className="font-semibold text-gray-900 md:block">{request.buyer.name}</span>{' '}
                    <span>{formatDate(request.createdAt)}</span>
                  </>
                }
              />
            ))}
          </ProjectList>
        )}
      </section>
    </div>
  );
}
