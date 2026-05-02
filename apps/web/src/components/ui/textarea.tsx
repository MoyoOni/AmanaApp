import { cn } from '@amana/ui';

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: string;
}

export function Textarea({ className, error, ...props }: TextareaProps) {
  return (
    <div className="w-full">
      <textarea
        className={cn(
          'w-full rounded-lg border px-3 py-2.5 text-sm outline-none transition-colors resize-none',
          'border-[#e2e5ea] bg-white placeholder:text-[#9ca3af]',
          'focus:border-[#0F4C75] focus:ring-2 focus:ring-[#0F4C75]/20',
          error && 'border-red-400 focus:border-red-400 focus:ring-red-400/20',
          'disabled:bg-[#f3f4f6] disabled:cursor-not-allowed',
          className,
        )}
        {...props}
      />
      {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
    </div>
  );
}
