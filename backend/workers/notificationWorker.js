import { Worker } from 'bullmq';
import { bullMQConnection } from '../config/redis.js';
import { sendNotification } from '../notifications/notificationService.js';
import logger from '../utils/logger.js';

export function createNotificationWorker() {
  return new Worker(
    'notification',
    async (job) => {
      logger.info(`[Worker:Notification] Dispatching ${job.id}`);
      return sendNotification(job.data);
    },
    { connection: bullMQConnection, concurrency: 5 }
  );
}
