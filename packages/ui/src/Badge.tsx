import React from 'react';
import { cn } from './cn';

type BadgeVariant = 'default' | 'success' | 'warning' | 'error' | 'info' | 'muted';

const variantClasses: Record<BadgeVariant, string> = {
  default: 'bg-surface-alt text-primary-dark',
  success: 'bg-primary text-white',
  warning: 'bg-accent text-text',
  error: 'bg-signal text-white',
  info: 'bg-surface-alt text-primary-dark',
  muted: 'bg-gray-100 text-gray-600',
};

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}

export function Badge({ children, variant = 'default', className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold',
        variantClasses[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}
