/**
 * Standalone Background Worker & Scheduler Process
 * Runs independently of the Express API & frontend.
 * Start with: npm run worker
 */
import 'dotenv/config';
import { createServer } from 'http';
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

  if (process.env.DISABLE_INTERNAL_SCHEDULERS === 'true') {
    logger.info('[Worker] Internal schedulers disabled; external scheduler process owns cron jobs');
  } else {
    startJobDiscoveryScheduler();
    startDeadlineScheduler();
    startCleanupScheduler();
    logger.info('[Worker] Standalone worker & schedulers running');
  }

  const healthServer = createServer((req, res) => {
    if (req.url !== '/health') {
      res.writeHead(404);
      return res.end();
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      status: 'ok',
      service: 'mauka-worker',
      redis: isRedisAvailable() ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString(),
    }));
  });
  healthServer.listen(parseInt(process.env.WORKER_HEALTH_PORT, 10) || 5101, '0.0.0.0');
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
