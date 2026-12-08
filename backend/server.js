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
    const required = ['JWT_SECRET', 'JWT_REFRESH_SECRET'];
    if (env.nodeEnv === 'production') {
      for (const name of required) {
        if (!process.env[name] || /change-this|dev-/i.test(process.env[name])) {
          throw new Error(`Missing production environment variable: ${name}`);
        }
      }
      if (!env.mongodbUri) {
        throw new Error('Missing production environment variable: MONGODB_URI');
      }
    }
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

async function shutdown(signal) {
  logger.info(`[Server] ${signal} received; shutting down gracefully`);
  try {
    httpServer.close();
    await io.close();
  } finally {
    process.exit(0);
  }
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

export { app, httpServer, io };
