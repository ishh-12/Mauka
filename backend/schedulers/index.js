/**
 * Persistent Scheduler
 * Runs independently — enqueues discovery cycles for all active users on schedule.
 * Start with: node src/schedulers/index.js
 */
import 'dotenv/config';
import cron from 'node-cron';
import { createServer } from 'http';
import { connectDatabase } from '../config/database.js';
import { connectRedis } from '../config/redis.js';
import { queueFullCycle } from '../queues/queues.js';
import User from '../models/User.js';
import logger from '../utils/logger.js';

await connectDatabase();
await connectRedis();
logger.info('[Scheduler] Started');

const INTERVAL_HOURS = parseInt(process.env.DISCOVERY_INTERVAL_HOURS) || 3;
// Convert hours to cron expression (every N hours)
const cronExpression = `0 */${INTERVAL_HOURS} * * *`;

logger.info(`[Scheduler] Discovery cycle scheduled: every ${INTERVAL_HOURS} hours (${cronExpression})`);

cron.schedule(cronExpression, async () => {
  logger.info('[Scheduler] Running scheduled discovery cycle...');

  try {
    const activeUsers = await User.find({
      isActive: true,
      agentStatus: 'running',
      onboardingCompleted: true,
    }).select('_id');

    logger.info(`[Scheduler] Queuing cycles for ${activeUsers.length} active users`);

    for (const user of activeUsers) {
      try {
        await queueFullCycle(user._id.toString());
      } catch (err) {
        logger.error(`[Scheduler] Failed to queue cycle for user ${user._id}:`, err.message);
      }
    }
  } catch (err) {
    logger.error('[Scheduler] Scheduled run failed:', err.message);
  }
});

// Health ping every minute
cron.schedule('* * * * *', async () => {
  const count = await User.countDocuments({ isActive: true, agentStatus: 'running' });
  logger.info(`[Scheduler] Heartbeat — ${count} active agents`);
});

const healthServer = createServer((req, res) => {
  if (req.url !== '/health') {
    res.writeHead(404);
    return res.end();
  }
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({
    status: 'ok',
    service: 'mauka-scheduler',
    timestamp: new Date().toISOString(),
  }));
});
healthServer.listen(parseInt(process.env.SCHEDULER_HEALTH_PORT, 10) || 5102, '0.0.0.0');

process.on('SIGTERM', () => { logger.info('[Scheduler] Stopping'); process.exit(0); });
process.on('SIGINT', () => { logger.info('[Scheduler] Stopping'); process.exit(0); });
