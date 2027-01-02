import Link from 'next/link';
import type { ReactNode } from 'react';

import type { Stage } from '@/lib/stages';

import { StageMark } from './stage-mark';

interface ProjectRowProps {
  href: string;
  title: string;
  stage: Stage;
  details: string;
  // Shown at the end of the row on a wide screen and under the details on a phone
  aside?: ReactNode;
}

export function ProjectList({ children }: { children: ReactNode }) {
  return <ul className="divide-y-2 divide-surface overflow-hidden rounded-lg bg-white">{children}</ul>;
}

export function ProjectRow({ href, title, stage, details, aside }: ProjectRowProps) {
  return (
    <li>
      <Link href={href} className="group flex min-h-18 items-stretch -outline-offset-4">
        <StageMark stage={stage} />
        <span className="flex min-w-0 flex-1 flex-col justify-center gap-x-6 gap-y-0.5 px-4 py-3 md:flex-row md:items-center md:justify-between">
          <span className="min-w-0">
            <span className="block break-words font-semibold leading-snug group-hover:underline">{title}</span>
            <span className="mt-0.5 block text-sm text-gray-600">{details}</span>
          </span>
          {aside && <span className="shrink-0 text-sm text-gray-600 md:text-right">{aside}</span>}
        </span>
      </Link>
    </li>
  );
}
