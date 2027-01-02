'use client';

import { useQuery } from '@tanstack/react-query';
import { useParams } from 'next/navigation';
import { Header } from '@/components/layout/header';
import { RequestForm } from '@/components/requests/request-form';
import { Card } from '@/components/ui/card';
import { LoadState } from '@/components/ui/load-state';
import { requestsApi } from '@/lib/queries';
import { canEditRequest } from '@/lib/status';

export default function EditRequestPage() {
  const { id } = useParams<{ id: string }>();
  const { data: request, isLoading, refetch } = useQuery({
    queryKey: ['request-edit', id],
    queryFn: () => requestsApi.get(id),
    // The form takes its first values from this, so they must be fresh when the page opens
    gcTime: 0,
    refetchOnWindowFocus: false,
  });

  return (
    <div className="p-4 sm:p-6 max-w-3xl mx-auto">
      <Header title="Edit Request" action={{ label: 'Back to Request', href: `/requests/${id}` }} />
      {!request ? (
        <LoadState isLoading={isLoading} what="this request" onRetry={refetch} />
      ) : canEditRequest(request.status) ? (
        <RequestForm request={request} />
      ) : (
        <Card className="p-6 mt-6 text-center">
          <p>This request can no longer be changed, because Amana has started to review it.</p>
        </Card>
      )}
    </div>
  );
}
