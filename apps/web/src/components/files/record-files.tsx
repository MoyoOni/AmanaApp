'use client';

import type { ReactNode } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { FileList } from '@/components/files/file-list';
import { FilePicker } from '@/components/files/file-picker';
import { errorMessage } from '@/lib/api';
import { addFiles, filesApi, type FileOwner, type SharedFile } from '@/lib/files-api';
import { formatDate } from '@/lib/status';

async function openFile(id: string) {
  // Opened before the link is known, because browsers block a new tab that comes later
  const tab = window.open('', '_blank');
  try {
    const url = await filesApi.link(id);
    if (tab) {
      tab.opener = null;
      tab.location.href = url;
    } else {
      window.location.assign(url);
    }
  } catch (error) {
    tab?.close();
    toast.error(errorMessage(error, 'This file could not be opened. Please try again.'));
  }
}

interface RecordFilesProps<T extends SharedFile> {
  owner: FileOwner;
  ownerId: string;
  files: T[];
  canAdd?: boolean;
  canRemove?: boolean;
  empty: string;
  // Who added a file, where more than one side can
  addedBy?: (file: T) => string;
  control?: (file: T) => ReactNode;
}

export function RecordFiles<T extends SharedFile>({ owner, ownerId, files, canAdd, canRemove, empty, addedBy, control }: RecordFilesProps<T>) {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries();
  const add = useMutation({
    mutationFn: (picked: File[]) => addFiles(owner, ownerId, picked),
    onSuccess: (failed, picked) => {
      if (failed.length > 0) toast.error(`Not added: ${failed.join(', ')}. Please try again.`);
      else toast.success(picked.length === 1 ? 'File added.' : 'Files added.');
    },
    onSettled: refresh,
  });
  const remove = useMutation({
    mutationFn: filesApi.remove,
    onError: (error) => toast.error(errorMessage(error, 'This file could not be removed. Please try again.')),
    onSettled: refresh,
  });

  return (
    <div className="space-y-4">
      {files.length === 0 ? (
        <p className="text-sm text-gray-600">{empty}</p>
      ) : (
        <FileList
          disabled={remove.isPending}
          files={files.map((file) => ({
            key: file.id,
            name: file.fileName,
            size: file.sizeBytes,
            note: [formatDate(file.createdAt), addedBy?.(file)].filter(Boolean).join(' · '),
            onOpen: () => void openFile(file.id),
            control: control?.(file),
            onRemove: canRemove ? () => window.confirm(`Remove ${file.fileName}?`) && remove.mutate(file.id) : undefined,
          }))}
        />
      )}
      {canAdd && <FilePicker count={files.length} busy={add.isPending} onPick={(picked) => add.mutate(picked)} />}
    </div>
  );
}
