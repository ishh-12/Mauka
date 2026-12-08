import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import {
  listApplications,
  createApplication,
  quickApply,
  getApplicationStats,
  getApplicationById,
  updateApplicationStatus,
  updateApplicationNotes,
  toggleStarApplication,
} from '../controllers/applications.controller.js';

const router = Router();
router.use(authenticate);

router.get('/', listApplications);
router.post('/', createApplication);
router.post('/quick-apply', quickApply);
router.get('/stats', getApplicationStats);
router.get('/:id', getApplicationById);
router.patch('/:id/status', updateApplicationStatus);
router.patch('/:id/notes', updateApplicationNotes);
router.patch('/:id/star', toggleStarApplication);

export default router;
