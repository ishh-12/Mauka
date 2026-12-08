import cron from 'node-cron';
import AgentTask from '../models/AgentTask.js';
import logger from '../utils/logger.js';

export function startCleanupScheduler() {
  cron.schedule('0 3 * * 0', async () => {
    try {
      const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const res = await AgentTask.deleteMany({ status: 'completed', createdAt: { $lt: cutoff } });
      if (res.deletedCount > 0) {
        logger.info(`[CleanupScheduler] Pruned ${res.deletedCount} old agent tasks`);
      }
    } catch (err) {
      logger.warn(`[CleanupScheduler] Cleanup skipped: ${err.message}`);
    }
  });
}
