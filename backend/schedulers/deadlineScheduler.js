import cron from 'node-cron';
import Job from '../models/Job.js';
import logger from '../utils/logger.js';

export function startDeadlineScheduler() {
  cron.schedule('0 8 * * *', async () => {
    try {
      const now = new Date();
      const res = await Job.updateMany(
        { status: 'active', closingDate: { $lt: now } },
        { $set: { status: 'expired', isActive: false } }
      );
      if (res.modifiedCount > 0) {
        logger.info(`[DeadlineScheduler] Marked ${res.modifiedCount} expired jobs`);
      }
    } catch (err) {
      logger.warn(`[DeadlineScheduler] Check skipped: ${err.message}`);
    }
  });
}
