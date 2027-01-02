import type { ReactNode } from 'react';
import { Button } from '@amana/ui';
import { formatSize } from '@/lib/files-api';

interface FileRow {
  key: string;
  name: string;
  size: number;
  note?: string;
  onOpen?: () => void;
  onRemove?: () => void;
  control?: ReactNode;
}

export function FileList({ files, disabled }: { files: FileRow[]; disabled?: boolean }) {
  return (
    <ul className="divide-y-2 divide-surface border-y-2 border-surface">
      {files.map(({ key, name, size, note, onOpen, onRemove, control }) => (
        <li key={key} className="flex flex-wrap items-center justify-between gap-3 py-2">
          <div className="min-w-0">
            {onOpen ? (
              <button
                type="button"
                onClick={onOpen}
                className="min-h-11 max-w-full break-words text-left font-medium text-primary underline underline-offset-4 hover:no-underline"
              >
                {name}
              </button>
            ) : (
              <p className="break-words font-medium">{name}</p>
            )}
            <p className="text-sm text-gray-600">{[formatSize(size), note].filter(Boolean).join(' · ')}</p>
          </div>
          {control}
          {onRemove && (
            <Button type="button" variant="ghost" size="sm" disabled={disabled} onClick={onRemove} aria-label={`Remove ${name}`}>
              Remove
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}
