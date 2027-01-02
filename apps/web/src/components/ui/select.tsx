import { cn } from '@amana/ui';

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  error?: string;
  placeholder?: string;
  options: Array<{ value: string; label: string }>;
}

export function Select({ className, error, placeholder, options, ...props }: SelectProps) {
  return (
    <div className="w-full">
      <select
        className={cn(
          'w-full rounded-lg border px-3 py-2.5 text-base outline-none transition-colors appearance-none bg-white',
          'border-gray-400 text-text',
          'focus:border-primary focus:ring-2 focus:ring-primary/20',
          error && 'border-signal focus:border-signal focus:ring-signal/20',
          'disabled:bg-gray-100 disabled:cursor-not-allowed',
          className,
        )}
        {...props}
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {error && <p className="mt-1 text-sm text-signal">{error}</p>}
    </div>
  );
}
