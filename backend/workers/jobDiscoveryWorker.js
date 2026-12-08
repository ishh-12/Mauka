import { Worker } from 'bullmq';
import { bullMQConnection } from '../config/redis.js';
import { runJobDiscovery } from '../agents/jobDiscoveryAgent.js';
import { runFullCycle } from '../orchestrator/careerAgentOrchestrator.js';
import logger from '../utils/logger.js';

export function createJobDiscoveryWorker() {
  return new Worker(
    'job-discovery',
    async (job) => {
      logger.info(`[Worker:Discovery] Processing ${job.id} (${job.name})`);
      if (job.name === 'full-cycle') {
        return runFullCycle(job.data.userId);
      }
      return runJobDiscovery(job.data.userId, job.data);
    },
    { connection: bullMQConnection, concurrency: 2 }
  );
}
