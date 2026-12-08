import { createServer } from 'http';
import env from './config/env.js';
import { connectDatabase } from './config/db.js';
import { connectRedis } from './config/redis.js';
import { createSocketServer } from './sockets/socket.js';
import { seedCompanies, seedJobs } from './services/seedService.js';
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

    await seedCompanies();
    await seedJobs();

    httpServer.listen(env.port, () => {
      logger.info(`Mauka API server running on port ${env.port} [${env.nodeEnv}]`);
    });

    // Continue scheduled job discovery independently of frontend state
    startJobDiscoveryScheduler();
  } catch (err) {
    logger.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

if (env.nodeEnv !== 'test') {
  start();
}

export { app, httpServer, io };
