import type { Order } from '@/lib/orders-api';
import { orderStage, requestStage } from '@/lib/stages';
import { categoryLabel, formatBudget, formatDate, formatNgn, orderRef, requestRef, requestStatusLabel, requestTitle } from '@/lib/status';
import type { RequestDetail } from '@/types';

import { ProjectRow } from './project-row';

// Once a request has an order, the row follows the order
export function RequestRow({ request, order }: { request: RequestDetail; order?: Order }) {
  const current = order ?? request;
  const hasBudget = request.budgetMin != null || request.budgetMax != null;
  return (
    <ProjectRow
      href={order ? `/dashboard/orders/${order.id}` : `/requests/${request.id}`}
      title={requestTitle(request.description)}
      stage={order ? orderStage(order.status) : requestStage(request.status)}
      details={`${order ? orderRef(order) : requestRef(request)} · ${categoryLabel(request.category)} · ${requestStatusLabel(current.status)}`}
      aside={
        <>
          {(order || hasBudget) && (
            <span className="font-semibold text-gray-900 md:block">
              {order ? formatNgn(order.totalAmount) : `Budget ${formatBudget(request.budgetMin, request.budgetMax)}`}
            </span>
          )}
          <span className="hidden md:block">{formatDate(request.createdAt)}</span>
        </>
      }
    />
  );
}
