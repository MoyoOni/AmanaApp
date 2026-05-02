import { Badge } from '@amana/ui';
import { requestStatusVariant, requestStatusLabel } from '@/lib/status';
import type { RequestStatus } from '@/types';

interface RequestStatusBadgeProps {
  status: RequestStatus;
}

export function RequestStatusBadge({ status }: RequestStatusBadgeProps) {
  return (
    <Badge variant={requestStatusVariant(status)}>
      {requestStatusLabel(status)}
    </Badge>
  );
}