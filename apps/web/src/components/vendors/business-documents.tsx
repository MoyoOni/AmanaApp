'use client';

import { useQuery } from '@tanstack/react-query';
import { Card } from '@/components/ui/card';
import { LoadState } from '@/components/ui/load-state';
import { applicationKey, VendorDocuments } from '@/components/vendors/vendor-documents';
import { applicationApi } from '@/lib/vendor-application-api';

// On the vendor's own profile, so that renewed licences and insurance can be added
export function BusinessDocuments() {
  const { data: application, isLoading, refetch } = useQuery({ queryKey: applicationKey, queryFn: applicationApi.get, refetchOnMount: 'always' });

  if (application === undefined) return <LoadState isLoading={isLoading} what="your documents" onRetry={refetch} />;
  if (!application) return null;
  return (
    <Card className="p-4 sm:p-6">
      <h2 className="text-2xl font-bold">{application.legalName}</h2>
      <p className="mb-4 text-gray-600">Your business documents. To change your business details, please write to us.</p>
      <VendorDocuments application={application} />
    </Card>
  );
}
