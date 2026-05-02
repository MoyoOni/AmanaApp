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
          'w-full rounded-lg border px-3 py-2.5 text-sm outline-none transition-colors appearance-none bg-white',
          'border-[#e2e5ea] text-[#1a1a2e]',
          'focus:border-[#0F4C75] focus:ring-2 focus:ring-[#0F4C75]/20',
          error && 'border-red-400 focus:border-red-400 focus:ring-red-400/20',
          'disabled:bg-[#f3f4f6] disabled:cursor-not-allowed',
          !props.value && 'text-[#9ca3af]',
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
      {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
    </div>
  );
}
