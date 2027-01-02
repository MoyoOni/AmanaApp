import { MAX_UPLOAD_MB, UPLOAD_TYPES } from '@amana/core';

import { api } from './api';

export interface SavedFile {
  id: string;
  fileName: string;
  sizeBytes: number;
  uploadedBy: string;
  createdAt: string;
  fileType: string;
  sharedWithVendors: boolean;
  isDeliveryProof: boolean;
}

// What a vendor gets of a file that staff shared
export type SharedFile = Pick<SavedFile, 'id' | 'fileName' | 'sizeBytes' | 'createdAt'>;

export type FileOwner = 'requests' | 'orders' | 'disputes';

// 10 MB takes minutes on a slow phone connection
export const UPLOAD_TIMEOUT_MS = 5 * 60_000;

export const filesApi = {
  add: (owner: FileOwner, ownerId: string, file: File) => {
    const body = new FormData();
    body.append('file', file);
    return api.post<SavedFile>(`/files/${owner}/${ownerId}`, body, { timeout: UPLOAD_TIMEOUT_MS }).then((r) => r.data);
  },

  link: (id: string) => api.get<{ url: string }>(`/files/${id}/link`).then((r) => r.data.url),

  share: (id: string, shared: boolean) => api.put(`/files/${id}/sharing`, { shared }),

  remove: (id: string) => api.delete(`/files/${id}`),
};

export const ACCEPTED_FILES = Object.keys(UPLOAD_TYPES)
  .map((extension) => `.${extension}`)
  .join(',');

export const formatSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

// Says why a file cannot be used, before it is sent over a slow connection
export function findFileProblem({ name, size }: File): string | null {
  const extension = name.split('.').pop()?.toLowerCase() ?? '';
  if (!Object.hasOwn(UPLOAD_TYPES, extension)) return `${name} is a type of file we cannot use.`;
  if (size > MAX_UPLOAD_MB * 1024 * 1024) return `${name} is larger than ${MAX_UPLOAD_MB} MB.`;
  if (size === 0) return `${name} is empty.`;
  return null;
}

// Sends them one by one and returns the names of those that failed
export async function addFiles(owner: FileOwner, ownerId: string, files: File[]): Promise<string[]> {
  const failed: string[] = [];
  for (const file of files) {
    try {
      await filesApi.add(owner, ownerId, file);
    } catch {
      failed.push(file.name);
    }
  }
  return failed;
}
