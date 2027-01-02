'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { cn } from '@amana/ui';
import { Card } from '@/components/ui/card';
import { LoadState } from '@/components/ui/load-state';
import { formatDateTime } from '@/lib/status';
import { updatesApi } from '@/lib/updates-api';

export function UpdatesList() {
  const queryClient = useQueryClient();
  const { data: updates, isLoading, refetch } = useQuery({
    queryKey: ['updates', 'list'],
    queryFn: updatesApi.list,
    refetchOnMount: 'always',
  });
  const { mutate: markAllRead } = useMutation({
    mutationFn: updatesApi.markAllRead,
    onSuccess: () => queryClient.setQueryData(['updates', 'unread'], 0),
  });

  // The list keeps its "New" marks until the next visit
  const hasUnread = updates?.some(({ isRead }) => !isRead) ?? false;
  useEffect(() => {
    if (hasUnread) markAllRead();
  }, [hasUnread, markAllRead]);

  if (!updates) return <LoadState isLoading={isLoading} what="your updates" onRetry={refetch} />;
  if (updates.length === 0) return <Card className="p-6 text-gray-600">Nothing yet. We will tell you here when something changes.</Card>;

  return (
    <ul className="divide-y-2 divide-surface rounded-lg bg-white">
      {updates.map(({ id, title, body, href, isRead, createdAt }) => (
        <li key={id}>
          <Link href={href} className="block px-4 py-4 hover:bg-surface-alt sm:px-6">
            <span className="flex items-start justify-between gap-3">
              <span className={cn('min-w-0 break-words text-lg leading-snug', isRead ? 'font-medium' : 'font-bold')}>{title}</span>
              {!isRead && <span className="shrink-0 rounded-md bg-signal px-2 py-0.5 text-sm font-semibold text-white">New</span>}
            </span>
            <span className="mt-1 block text-gray-700">{body}</span>
            <span className="mt-1 block text-sm text-gray-600">{formatDateTime(createdAt)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
