import { Worker } from 'bullmq';
import { bullMQConnection } from '../config/redis.js';
import Application from '../models/Application.js';
import logger from '../utils/logger.js';

export function createApplicationWorker() {
  return new Worker(
    'application-submit',
    async (job) => {
      const { applicationId } = job.data;
      logger.info(`[Worker:Application] Processing ${applicationId}`);
      await Application.findByIdAndUpdate(applicationId, {
        $set: { status: 'submitted', submittedAt: new Date() },
      });
      return { applicationId, status: 'submitted' };
    },
    { connection: bullMQConnection, concurrency: 3 }
  );
}
