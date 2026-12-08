import {
  getNotifications,
  markAsRead,
  markAllAsRead,
  getUnreadCount,
} from '../notifications/notificationService.js';
import { sendSuccess } from '../utils/response.js';

export async function listNotifications(req, res) {
  const { page = 1, limit = 20, unreadOnly } = req.query;
  const result = await getNotifications(req.userId, {
    page: Math.max(1, parseInt(page, 10) || 1),
    limit: Math.min(100, Math.max(1, parseInt(limit, 10) || 20)),
    unreadOnly: unreadOnly === 'true',
  });
  sendSuccess(res, result);
}

export async function getUnreadNotificationCount(req, res) {
  const count = await getUnreadCount(req.userId);
  sendSuccess(res, { count });
}

export async function markNotificationsRead(req, res) {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids : [];
  await markAsRead(req.userId, ids);
  sendSuccess(res, {}, 'Marked as read');
}

export async function markAllNotificationsRead(req, res) {
  await markAllAsRead(req.userId);
  sendSuccess(res, {}, 'All notifications marked as read');
}
