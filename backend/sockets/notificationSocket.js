import logger from '../utils/logger.js';

export function registerNotificationSocket(io, socket) {
  const userId = socket.userId;

  socket.on('notifications:unreadCount', async () => {
    try {
      const { default: Notification } = await import('../models/Notification.js');
      const count = await Notification.countDocuments({ userId, isRead: false });
      socket.emit('notifications:unreadCount', { count });
    } catch (err) {
      logger.warn(`[NotificationSocket] Failed count for ${userId}: ${err.message}`);
    }
  });
}
