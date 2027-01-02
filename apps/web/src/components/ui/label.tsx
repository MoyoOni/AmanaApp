import { cn } from '@amana/ui';

interface LabelProps extends React.LabelHTMLAttributes<HTMLLabelElement> {
  required?: boolean;
}

export function Label({ className, children, required, ...props }: LabelProps) {
  return (
    <label className={cn('block text-sm font-medium text-text mb-1', className)} {...props}>
      {children}
      {required && <span className="text-signal ml-0.5">*</span>}
    </label>
  );
}
