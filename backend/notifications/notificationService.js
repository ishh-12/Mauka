import Notification from '../models/Notification.js';
import { sendEmail, sendSMS } from '../integrations/email/emailService.js';
import User from '../models/User.js';
import CandidateProfile from '../models/CandidateProfile.js';
import logger from '../utils/logger.js';

let io = null; // Socket.IO instance — injected at startup

export function setSocketIO(socketInstance) {
  io = socketInstance;
}

export async function createNotification(userId, {
  type, title, message, data = {}, severity = 'info', link = null,
}) {
  const notification = await Notification.create({
    userId, type, title, message, data, severity, link,
    expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
  });

  // ── Real-time push via Socket.IO ──────────────────────────────────────
  if (io) {
    io.to(`user:${userId}`).emit('notification', {
      id: notification._id,
      type, title, message, data, severity, link,
      createdAt: notification.createdAt,
    });
  }

  // ── Email via Twilio ──────────────────────────────────────────────────
  try {
    const user = await User.findById(userId);
    if (user?.notificationPreferences?.email) {
      const emailTemplateMap = {
        'application-submitted': 'application-submitted',
        'new-job-match': 'new-job-match',
      };
      const template = emailTemplateMap[type] || 'generic';

      await sendEmail({
        to: user.email,
        template,
        data: { ...data, subject: title, message, firstName: user.firstName },
      });

      notification.isEmailSent = true;
      notification.emailSentAt = new Date();
      await notification.save();
    }

    // ── SMS via Twilio for high-priority events ───────────────────────
    const smsEvents = ['application-submitted', 'interview-update', 'offer'];
    if (smsEvents.includes(type)) {
      const profile = await CandidateProfile.findOne({ userId });
      if (profile?.phone) {
        await sendSMS({
          to: profile.phone,
          message: `Career Copilot: ${title}`,
        });
      }
    }
  } catch (err) {
    logger.warn(`[Notification] Delivery failed for user ${userId}:`, err.message);
  }

  return notification;
}

export async function getNotifications(userId, { page = 1, limit = 20, unreadOnly = false } = {}) {
  const query = { userId, ...(unreadOnly ? { isRead: false } : {}) };
  const [notifications, total] = await Promise.all([
    Notification.find(query).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Notification.countDocuments(query),
  ]);
  return { notifications, total };
}

export async function markAsRead(userId, notificationIds) {
  await Notification.updateMany(
    { _id: { $in: notificationIds }, userId },
    { isRead: true, readAt: new Date() }
  );
}

export async function markAllAsRead(userId) {
  await Notification.updateMany({ userId, isRead: false }, { isRead: true, readAt: new Date() });
}

export async function getUnreadCount(userId) {
  return Notification.countDocuments({ userId, isRead: false });
}
