import { isAxiosError } from 'axios';
import { create } from 'zustand';
import { z } from 'zod';
import { ProcurementCategory, RequestUrgency } from '@amana/core';

import { errorMessage } from '@/lib/api';
import { requestsApi } from '@/lib/queries';
import type { RequestDetail } from '@/types';

const STORAGE_KEY = 'waiting_requests';

const waitingRequestSchema = z.object({
  // Chosen on this device, so that sending twice cannot create two requests
  id: z.string(),
  ownerId: z.string(),
  isNew: z.boolean(),
  isDraft: z.boolean(),
  bundleId: z.string().optional(),
  refusedBecause: z.string().optional(),
  values: z.object({
    category: z.nativeEnum(ProcurementCategory),
    subCategory: z.string().optional(),
    description: z.string(),
    deliveryAddress: z.string(),
    deliveryCity: z.string(),
    deliveryLga: z.string(),
    urgency: z.nativeEnum(RequestUrgency),
    budgetMin: z.number().optional(),
    budgetMax: z.number().optional(),
  }),
});

export type WaitingRequest = z.infer<typeof waitingRequestSchema>;

function parseStored<T>(schema: z.ZodType<T>, text: string): T | null {
  try {
    return schema.safeParse(JSON.parse(text)).data ?? null;
  } catch {
    return null;
  }
}

// Read from the token, because the user's details cannot be fetched offline
export function signedInUserId(): string | null {
  const payload = localStorage.getItem('access_token')?.split('.')[1];
  if (!payload) return null;
  return parseStored(z.object({ sub: z.string() }), atob(payload.replace(/-/g, '+').replace(/_/g, '/')))?.sub ?? null;
}

const readAll = () => parseStored(z.array(waitingRequestSchema), localStorage.getItem(STORAGE_KEY) ?? '[]') ?? [];

// Another person who signs in on this device must neither see nor send these
const readOwn = () => {
  const ownerId = signedInUserId();
  return readAll().filter((item) => item.ownerId === ownerId);
};

export const useWaitingRequests = create<{ items: WaitingRequest[]; reload: () => void }>()((set) => ({
  items: [],
  reload: () => set({ items: readOwn() }),
}));

function writeAll(items: WaitingRequest[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  useWaitingRequests.getState().reload();
}

export const findWaiting = (id: string) => readOwn().find((item) => item.id === id);
export const removeWaiting = (id: string) => writeAll(readAll().filter((item) => item.id !== id));
export const keepWaiting = (item: WaitingRequest) => writeAll([...readAll().filter(({ id }) => id !== item.id), item]);

export const isUnreachable = (error: unknown) => isAxiosError(error) && !error.response;

export function sendRequest({ id, isNew, isDraft, bundleId, values }: WaitingRequest): Promise<RequestDetail> {
  if (isNew) return isDraft ? requestsApi.createDraft({ ...values, id, bundleId }) : requestsApi.create({ ...values, id, bundleId });
  return isDraft ? requestsApi.updateDraft(id, values) : requestsApi.update(id, values);
}

// Sign-in problems, too many requests and server faults pass. Anything else would be refused every time.
const isRefused = (error: unknown) => {
  const status = isAxiosError(error) ? error.response?.status : undefined;
  return status !== undefined && status >= 400 && status < 500 && ![401, 408, 429].includes(status);
};

let sending = false;

export async function sendWaitingRequests(onSent: (saved: RequestDetail, item: WaitingRequest) => void): Promise<void> {
  if (sending) return;
  sending = true;
  try {
    for (const item of readOwn().filter(({ refusedBecause }) => !refusedBecause)) {
      try {
        const saved = await sendRequest(item);
        removeWaiting(item.id);
        onSent(saved, item);
      } catch (error) {
        if (!isRefused(error)) return;
        keepWaiting({ ...item, refusedBecause: errorMessage(error, 'Please check the details.') });
      }
    }
  } finally {
    sending = false;
  }
}
