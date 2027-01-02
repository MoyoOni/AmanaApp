import { LinkButton } from '@/components/ui/link-button';

interface NeedsYouCardProps {
  count?: number;
  mark: string;
  title: string;
  amount: string;
  details: string;
  action: { label: string; href: string };
}

// The one job on the page that only the buyer can do
export function NeedsYouCard({ count, mark, title, amount, details, action }: NeedsYouCardProps) {
  return (
    <div className="flex items-stretch overflow-hidden rounded-lg bg-white">
      <div className="flex w-28 shrink-0 flex-col items-center justify-center bg-signal px-2 py-3 font-display uppercase text-white lg:w-40">
        {count !== undefined && <span className="text-7xl font-extrabold leading-[0.8]">{count}</span>}
        <span className={count === undefined ? 'text-4xl font-extrabold leading-none lg:text-5xl lg:leading-none' : 'mt-2 text-xl font-bold leading-none'}>{mark}</span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between lg:p-6">
        <div className="min-w-0">
          <h2 className="break-words font-sans text-base font-semibold leading-snug">{title}</h2>
          <p className="mt-1 font-display text-3xl font-extrabold leading-none lg:text-4xl lg:leading-none">{amount}</p>
          <p className="mt-1.5 text-sm text-gray-600">{details}</p>
        </div>
        <LinkButton href={action.href} className="shrink-0">
          {action.label}
        </LinkButton>
      </div>
    </div>
  );
}
