import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import {
  getDashboardAnalytics,
  getApplicationsTimeline,
} from '../controllers/analytics.controller.js';

const router = Router();
router.use(authenticate);

router.get('/dashboard', getDashboardAnalytics);
router.get('/applications-timeline', getApplicationsTimeline);

export default router;
