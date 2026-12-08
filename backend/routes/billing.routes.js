import { Router } from 'express';
import { authenticate, optionalAuth } from '../middleware/auth.js';
import { getPlans, subscribePlan } from '../controllers/billing.controller.js';

const router = Router();

router.get('/plans', optionalAuth, getPlans);
router.post('/subscribe', authenticate, subscribePlan);

export default router;
