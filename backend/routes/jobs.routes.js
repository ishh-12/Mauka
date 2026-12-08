import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import {
  listJobs,
  getRecommendedJobs,
  getJobById,
  analyseJob,
  analyseAllJobs,
  discoverLatestJobs,
} from '../controllers/jobs.controller.js';

const router = Router();
router.use(authenticate);

router.get('/', listJobs);
router.get('/recommended', getRecommendedJobs);
router.post('/discover', discoverLatestJobs);
router.post('/analyse-all', analyseAllJobs);
router.get('/:id', getJobById);
router.post('/:id/analyse', analyseJob);

export default router;
