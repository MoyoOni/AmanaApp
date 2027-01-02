import { cn } from '@amana/ui';

import { STAGES } from '@/lib/stages';

export function StageTrack({ done }: { done: number }) {
  return (
    <ol className="grid grid-cols-4 gap-1.5" aria-label="Progress">
      {STAGES.map((stage, index) => (
        <li key={stage} aria-current={index === done ? 'step' : undefined}>
          <span className={cn('block h-3 border-2 border-primary', index < done && 'bg-primary')} aria-hidden="true" />
          <span className={cn('mt-1.5 block text-sm leading-tight', index < done ? 'font-semibold' : 'text-gray-600')}>
            {stage}
            <span className="sr-only">{index < done ? ' (done)' : ' (not yet)'}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
