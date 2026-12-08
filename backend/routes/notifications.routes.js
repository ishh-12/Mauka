import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import {
  listNotifications,
  getUnreadNotificationCount,
  markNotificationsRead,
  markAllNotificationsRead,
} from '../controllers/notifications.controller.js';

const router = Router();
router.use(authenticate);

router.get('/', listNotifications);
router.get('/unread-count', getUnreadNotificationCount);
router.patch('/read', markNotificationsRead);
router.patch('/read-all', markAllNotificationsRead);

export default router;
