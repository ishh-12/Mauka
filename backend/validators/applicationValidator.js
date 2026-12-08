import { z } from 'zod';

export const quickApplySchema = z.object({
  jobId: z.string().min(12),
  resumeId: z.string().min(12).optional(),
  coverLetterId: z.string().min(12).optional(),
});
