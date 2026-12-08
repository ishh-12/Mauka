import { createServer } from 'http';
import env from './config/env.js';
import { connectDatabase } from './config/db.js';
import { connectRedis } from './config/redis.js';
import { createSocketServer } from './sockets/socket.js';
import { startJobDiscoveryScheduler } from './schedulers/jobDiscoveryScheduler.js';
import logger from './utils/logger.js';
import app from './app.js';

const httpServer = createServer(app);
const io = createSocketServer(httpServer);

export async function start() {
  try {
    await connectDatabase();
    logger.info('Database connected');

    try {
      await connectRedis();
      logger.info('Redis connected');
    } catch (redisErr) {
      logger.warn('Redis unavailable — running in-process queue fallback:', redisErr.message);
    }

    const { default: Job } = await import('./models/Job.js');
    const removedSyntheticJobs = await Job.deleteMany({
      externalId: { $exists: false },
      status: 'active',
    });
    if (removedSyntheticJobs.deletedCount > 0) {
      logger.info(`Removed ${removedSyntheticJobs.deletedCount} synthetic or seeded jobs`);
    }

    httpServer.listen(env.port, () => {
      logger.info(`Mauka API server running on port ${env.port} [${env.nodeEnv}]`);
    });

    // The standalone worker/scheduler container can own scheduling in Docker.
    if (process.env.ENABLE_IN_PROCESS_SCHEDULER !== 'false') {
      startJobDiscoveryScheduler();
    }
  } catch (err) {
    logger.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

if (env.nodeEnv !== 'test') {
  start();
}

export { app, httpServer, io };
