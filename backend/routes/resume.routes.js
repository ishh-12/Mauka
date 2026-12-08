import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimiter.js';
import {
  listResumes,
  getResumeById,
  downloadResumeVersion,
  generateResume,
  regenerateResume,
  listCoverLetters,
  generateCoverLetter,
  downloadCoverLetter,
} from '../controllers/resume.controller.js';

const router = Router();
router.use(authenticate);

// Cover letter routes (defined before /:id so they don't collide)
router.get('/cover-letters', listCoverLetters);
router.post('/cover-letters/generate', aiLimiter, generateCoverLetter);
router.get('/cover-letters/:id/download', downloadCoverLetter);

// Resume routes
router.get('/', listResumes);
router.post('/generate', aiLimiter, generateResume);
router.get('/:id', getResumeById);
router.get('/:id/download/:version', downloadResumeVersion);
router.post('/:id/regenerate', aiLimiter, regenerateResume);

export default router;
