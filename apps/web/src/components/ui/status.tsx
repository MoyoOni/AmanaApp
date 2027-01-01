import { Badge } from '@amana/ui';
import { requestStatusVariant, requestStatusLabel } from '@/lib/status';

interface RequestStatusBadgeProps {
  status: string;
}

export function RequestStatusBadge({ status }: RequestStatusBadgeProps) {
  return (
    <Badge variant={requestStatusVariant(status)}>
      {requestStatusLabel(status)}
    </Badge>
  );
}