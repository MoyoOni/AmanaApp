import Link from 'next/link';
import type { ComponentProps } from 'react';
import { cn } from '@amana/ui';

const VARIANTS = {
  // For the one leading action on a page
  accent: 'bg-accent text-text hover:bg-accent-dark',
  primary: 'bg-primary text-white hover:bg-primary-dark',
  secondary: 'border-2 border-primary text-primary hover:bg-surface-alt',
};

interface LinkButtonProps extends ComponentProps<typeof Link> {
  variant?: keyof typeof VARIANTS;
}

export function LinkButton({ variant = 'primary', className, ...props }: LinkButtonProps) {
  return (
    <Link
      className={cn(
        'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 py-2 text-center font-semibold transition-colors',
        VARIANTS[variant],
        className,
      )}
      {...props}
    />
  );
}
