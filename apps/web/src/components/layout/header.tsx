import { LinkButton } from '@/components/ui/link-button';

interface HeaderProps {
  title: string;
  subtitle?: string;
  action?: {
    label: string;
    href: string;
  };
}

// The heading of every vendor and staff page. Buyer pages use BuyerPage.
export function Header({ title, subtitle, action }: HeaderProps) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="break-words text-4xl font-extrabold leading-none">{title}</h1>
        {subtitle && <p className="mt-2 text-gray-600">{subtitle}</p>}
      </div>
      {action && <LinkButton href={action.href}>{action.label}</LinkButton>}
    </header>
  );
}
