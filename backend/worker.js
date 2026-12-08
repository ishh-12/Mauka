/**
 * Standalone Background Worker & Scheduler Process
 * Runs independently of the Express API & frontend.
 * Start with: npm run worker
 */
import 'dotenv/config';
import { connectDatabase } from './config/db.js';
import { connectRedis, isRedisAvailable } from './config/redis.js';
import { startJobDiscoveryScheduler } from './schedulers/jobDiscoveryScheduler.js';
import { startDeadlineScheduler } from './schedulers/deadlineScheduler.js';
import { startCleanupScheduler } from './schedulers/cleanupScheduler.js';
import logger from './utils/logger.js';

async function startWorkerProcess() {
  await connectDatabase();
  logger.info('[Worker] Database connected');

  try {
    await connectRedis();
  } catch (err) {
    logger.warn(`[Worker] Redis unavailable (${err.message}) — running cron schedulers in-process`);
  }

  if (isRedisAvailable()) {
    await import('./workers/index.js');
    logger.info('[Worker] BullMQ workers active');
  }

  startJobDiscoveryScheduler();
  startDeadlineScheduler();
  startCleanupScheduler();
  logger.info('[Worker] Standalone worker & schedulers running');
}

startWorkerProcess().catch((err) => {
  logger.error('[Worker] Fatal startup error:', err.message);
  process.exit(1);
});

process.on('SIGTERM', () => {
  logger.info('[Worker] Stopping gracefully');
  process.exit(0);
});
process.on('SIGINT', () => {
  logger.info('[Worker] Stopping gracefully');
  process.exit(0);
});
