import { formatDate, formatNgn } from '@/lib/status';
import type { Quote } from '@/types';

type QuoteTerms = Pick<
  Quote,
  'totalAmount' | 'deliveryWindowStart' | 'deliveryWindowEnd' | 'paymentTerms' | 'buyerNotes' | 'lineItems'
>;

export function deliveryWindow({ deliveryWindowStart: start, deliveryWindowEnd: end }: Pick<Quote, 'deliveryWindowStart' | 'deliveryWindowEnd'>) {
  if (start && end) return `${formatDate(start)} to ${formatDate(end)}`;
  if (start) return `From ${formatDate(start)}`;
  if (end) return `By ${formatDate(end)}`;
  return 'Not specified';
}

export function QuoteItems({ quote }: { quote: Pick<Quote, 'lineItems' | 'totalAmount' | 'buyerNotes'> }) {
  return (
    <>
      <ul className="divide-y divide-gray-200 border-t border-gray-200">
        {quote.lineItems.map((item) => (
          <li key={item.id} className="py-3 flex justify-between gap-4 text-sm">
            <div className="min-w-0">
              <p className="font-medium text-gray-900 break-words">{item.description}</p>
              <p className="text-gray-500">
                {item.quantity} {item.unit} × {formatNgn(item.unitPrice)}
              </p>
              {item.notes && <p className="text-gray-500 break-words">{item.notes}</p>}
            </div>
            <p className="font-medium text-gray-900 whitespace-nowrap">{formatNgn(item.totalPrice)}</p>
          </li>
        ))}
        <li className="py-3 flex justify-between font-semibold text-gray-900">
          <span>Total</span>
          <span>{formatNgn(quote.totalAmount)}</span>
        </li>
      </ul>
      {quote.buyerNotes && (
        <div className="border-t border-gray-200 py-3 text-sm">
          <p className="text-gray-600">Notes from the vendor</p>
          <p className="whitespace-pre-line break-words">{quote.buyerNotes}</p>
        </div>
      )}
    </>
  );
}

export function QuoteSummary({ quote }: { quote: QuoteTerms }) {
  return (
    <div className="space-y-4">
      <QuoteItems quote={quote} />
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
        <div>
          <dt className="text-gray-500">Delivery window</dt>
          <dd className="text-gray-900">{deliveryWindow(quote)}</dd>
        </div>
        <div>
          <dt className="text-gray-500">Payment terms</dt>
          <dd className="text-gray-900 break-words">{quote.paymentTerms || 'Not specified'}</dd>
        </div>
      </dl>
    </div>
  );
}
