'use client';

import { useId, useRef } from 'react';
import { toast } from 'sonner';
import { Button } from '@amana/ui';
import { MAX_FILES_PER_RECORD, MAX_UPLOAD_MB, UPLOAD_TYPES_TEXT } from '@amana/core';
import { ACCEPTED_FILES, findFileProblem } from '@/lib/files-api';

interface FilePickerProps {
  // How many files are there already
  count: number;
  busy?: boolean;
  onPick: (files: File[]) => void;
}

export function FilePicker({ count, busy, onPick }: FilePickerProps) {
  const input = useRef<HTMLInputElement>(null);
  const hintId = useId();

  const pick = (picked: File[]) => {
    const problems = picked.map(findFileProblem).filter((problem) => problem !== null);
    if (problems.length > 0) toast.error(problems.join(' '));
    const usable = picked.filter((file) => !findFileProblem(file));
    if (count + usable.length > MAX_FILES_PER_RECORD) return toast.error(`You can add at most ${MAX_FILES_PER_RECORD} files.`);
    if (usable.length > 0) onPick(usable);
  };

  return (
    <div>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        aria-label="Choose files"
        accept={ACCEPTED_FILES}
        onChange={(event) => {
          pick([...(event.target.files ?? [])]);
          // So that the same file can be picked again after a problem
          event.target.value = '';
        }}
      />
      <Button type="button" variant="secondary" loading={busy} aria-describedby={hintId} onClick={() => input.current?.click()}>
        Add files
      </Button>
      <p id={hintId} className="mt-2 text-sm text-gray-600">
        {UPLOAD_TYPES_TEXT}, up to {MAX_UPLOAD_MB} MB each.
      </p>
    </div>
  );
}
