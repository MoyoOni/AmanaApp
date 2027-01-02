import { Header } from '@/components/layout/header';
import { QuoteForm } from '@/components/quotes/quote-form';

export default function CreateQuotePage() {
  return (
    <div className="max-w-4xl mx-auto">
      <Header title="New quote" action={{ label: 'Back to Quotes', href: '/vendor/quotes' }} />
      <QuoteForm />
    </div>
  );
}
