import { cn } from '@amana/ui';

import { STAGES, type Stage, type StageTone } from '@/lib/stages';

const TONES: Record<StageTone, string> = {
  'needs-you': 'bg-signal text-white',
  active: 'bg-primary text-white',
  waiting: 'bg-surface-alt text-primary-dark',
  stopped: 'bg-gray-200 text-gray-700',
};

interface StageBarsProps {
  done: number;
  total?: number;
}

export function StageBars({ done, total = STAGES.length }: StageBarsProps) {
  return (
    <span className="flex gap-1" aria-hidden="true">
      {Array.from({ length: total }, (_, index) => (
        <span key={index} className={cn('h-2 w-4 border-2 border-current', index < done && 'bg-current')} />
      ))}
    </span>
  );
}

// The printed block at the start of a row. The status is also written out beside it.
export function StageMark({ stage }: { stage: Stage }) {
  return (
    <span className={cn('flex w-28 shrink-0 flex-col items-center justify-center gap-1.5 px-1.5 py-3', TONES[stage.tone])} aria-hidden="true">
      <span className="font-display text-[1.375rem] font-bold uppercase leading-none">{stage.mark}</span>
      <StageBars done={stage.done} />
    </span>
  );
}
