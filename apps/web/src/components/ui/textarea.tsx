import { cn } from '@amana/ui';

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: string;
}

export function Textarea({ className, error, ...props }: TextareaProps) {
  return (
    <div className="w-full">
      <textarea
        className={cn(
          'w-full rounded-lg border px-3 py-2.5 text-base outline-none transition-colors resize-none',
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
