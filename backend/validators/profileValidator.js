import { z } from 'zod';

export const updateProfileSchema = z.object({
  firstName: z.string().trim().min(1).max(60).optional(),
  lastName: z.string().trim().max(60).optional(),
  phone: z.string().trim().max(30).optional(),
  location: z.string().trim().max(120).optional(),
  summary: z.string().trim().max(2500).optional(),
  headline: z.string().trim().max(200).optional(),
  linkedinUrl: z.string().trim().max(300).optional(),
  githubUrl: z.string().trim().max(300).optional(),
  portfolioUrl: z.string().trim().max(300).optional(),
});
