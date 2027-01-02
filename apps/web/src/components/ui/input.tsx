import { cn } from '@amana/ui';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: string;
}

export function Input({ className, error, ...props }: InputProps) {
  return (
    <div className="w-full">
      <input
        className={cn(
          'w-full rounded-lg border px-3 py-2.5 text-base outline-none transition-colors',
          'border-gray-400 bg-white placeholder:text-gray-500',
          'focus:border-primary focus:ring-2 focus:ring-primary/20',
          error && 'border-signal focus:border-signal focus:ring-signal/20',
          'disabled:bg-gray-100 disabled:cursor-not-allowed',
          className,
        )}
        {...props}
      />
      {error && <p className="mt-1 text-sm text-signal">{error}</p>}
    </div>
  );
}
