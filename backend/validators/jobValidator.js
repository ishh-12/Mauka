import { z } from 'zod';

export const jobFilterSchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  category: z.enum(['all', 'fresher', 'startup', 'product', 'fintech', 'ai']).optional(),
  workMode: z.enum(['all', 'remote', 'hybrid', 'onsite']).optional(),
  location: z.string().trim().max(80).optional(),
  source: z.string().trim().max(50).optional(),
  search: z.string().trim().max(120).optional(),
});
