import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimiter.js';
import {
  startAgent,
  pauseAgent,
  stopAgent,
  runAgentNow,
  getAgentStatus,
  getAgentEvents,
  getAgentTasks,
  optimiseLinkedIn,
} from '../controllers/agent.controller.js';

const router = Router();
router.use(authenticate);

router.post('/start', startAgent);
router.post('/pause', pauseAgent);
router.post('/stop', stopAgent);
router.post('/run-now', runAgentNow);
router.get('/status', getAgentStatus);
router.get('/events', getAgentEvents);
router.get('/tasks', getAgentTasks);
router.post('/linkedin/optimise', aiLimiter, optimiseLinkedIn);

export default router;
