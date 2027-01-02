'use client';

import { useQuery } from '@tanstack/react-query';
import { BuyerPage } from '@/components/layout/buyer-page';
import { ProjectList } from '@/components/projects/project-row';
import { RequestRow } from '@/components/projects/request-row';
import { WaitingRequests } from '@/components/requests/waiting-requests';
import { Card } from '@/components/ui/card';
import { LinkButton } from '@/components/ui/link-button';
import { LoadState } from '@/components/ui/load-state';
import { ordersApi } from '@/lib/orders-api';
import { requestsApi } from '@/lib/queries';

export default function MyRequestsPage() {
  const { data: requests, isLoading, refetch } = useQuery({
    queryKey: ['my-requests'],
    queryFn: requestsApi.list,
    refetchOnMount: 'always',
  });
  const { data: orders = [] } = useQuery({ queryKey: ['orders'], queryFn: ordersApi.list });

  return (
    <BuyerPage title="Requests" intro="Everything you have asked for, newest first." action={{ label: 'Create Request', href: '/requests/new' }}>
      <WaitingRequests />
      {!requests ? (
        <LoadState isLoading={isLoading} what="your requests" onRetry={refetch} />
      ) : requests.length === 0 ? (
        <Card className="p-6">
          <p>No requests yet. Start by creating your first request or exploring bundles.</p>
          <LinkButton href="/bundles" variant="secondary" className="mt-4">
            Browse bundles
          </LinkButton>
        </Card>
      ) : (
        <ProjectList>
          {requests.map((request) => (
            <RequestRow key={request.id} request={request} order={orders.find((order) => order.request.id === request.id)} />
          ))}
        </ProjectList>
      )}
    </BuyerPage>
  );
}
