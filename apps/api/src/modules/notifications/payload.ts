import { z } from 'zod';

export const payloadSchema = z.object({ title: z.string(), body: z.string(), href: z.string() });
