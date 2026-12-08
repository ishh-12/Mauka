import { Queue } from 'bullmq';
import { bullMQConnection, isRedisAvailable } from '../config/redis.js';
import logger from '../utils/logger.js';

let _queues = null;

function getQueues() {
  if (_queues) return _queues;
  _queues = {
    discoveryQueue: new Queue('job-discovery', { connection: bullMQConnection }),
    resumeQueue: new Queue('resume-generation', { connection: bullMQConnection }),
    coverLetterQueue: new Queue('cover-letter-generation', { connection: bullMQConnection }),
    matchQueue: new Queue('job-matching', { connection: bullMQConnection }),
    notificationQueue: new Queue('notifications', { connection: bullMQConnection }),
    resumeParseQueue: new Queue('resume-parse', { connection: bullMQConnection }),
    applicationQueue: new Queue('applications', { connection: bullMQConnection }),
  };
  return _queues;
}

const DEFAULT_JOB_OPTIONS = {
  attempts: 3,
  backoff: { type: 'exponential', delay: 5000 },
  removeOnComplete: { count: 100 },
  removeOnFail: { count: 50 },
};

// Track in-process fallback runs so callers get a consistent job object
function runInProcess(jobId, taskName, fn) {
  setImmediate(async () => {
    try {
      await fn();
    } catch (err) {
      logger.error(`[InProcess:${taskName}] ${jobId} failed:`, err.message);
    }
  });
  return { id: jobId, mode: 'in-process' };
}

export async function queueDiscovery(userId, options = {}) {
  const jobId = `discovery:${userId}:${Date.now()}`;
  if (isRedisAvailable() && process.env.USE_EXTERNAL_WORKER === 'true') {
    const { discoveryQueue } = getQueues();
    const job = await discoveryQueue.add('run-discovery', { userId, ...options }, { ...DEFAULT_JOB_OPTIONS, jobId });
    logger.info(`[Queue] Discovery job queued: ${job.id}`);
    return job;
  }

  return runInProcess(jobId, 'discovery', async () => {
    const { runJobDiscovery } = await import('../agents/jobDiscoveryAgent.js');
    await runJobDiscovery(userId, options);
  });
}

export async function queueFullCycle(userId) {
  const jobId = `cycle:${userId}:${Date.now()}`;
  if (isRedisAvailable() && process.env.USE_EXTERNAL_WORKER === 'true') {
    const { discoveryQueue } = getQueues();
    const job = await discoveryQueue.add('full-cycle', { userId }, { ...DEFAULT_JOB_OPTIONS, jobId, priority: 1 });
    logger.info(`[Queue] Full cycle queued: ${job.id}`);
    return job;
  }

  return runInProcess(jobId, 'full-cycle', async () => {
    const { runFullCycle } = await import('../orchestrator/careerAgentOrchestrator.js');
    await runFullCycle(userId);
  });
}

export async function queueResumeGeneration(userId, jobId) {
  const qJobId = `resume:${userId}:${jobId}`;
  if (isRedisAvailable() && process.env.USE_EXTERNAL_WORKER === 'true') {
    const { resumeQueue } = getQueues();
    const job = await resumeQueue.add('generate-resume', { userId, jobId }, { ...DEFAULT_JOB_OPTIONS, jobId: qJobId });
    logger.info(`[Queue] Resume generation queued: ${job.id}`);
    return job;
  }

  return runInProcess(qJobId, 'resume-generation', async () => {
    const { generateTailoredResume } = await import('../agents/resumeAgent.js');
    await generateTailoredResume(userId, jobId);
  });
}

export async function queueResumeparse(userId, fileKey, mimeType) {
  const jobId = `parse:${userId}:${Date.now()}`;
  if (isRedisAvailable() && process.env.USE_EXTERNAL_WORKER === 'true') {
    const { resumeParseQueue } = getQueues();
    const job = await resumeParseQueue.add('parse-resume', { userId, fileKey, mimeType }, { ...DEFAULT_JOB_OPTIONS, priority: 1, jobId });
    logger.info(`[Queue] Resume parse queued: ${job.id}`);
    return job;
  }

  return runInProcess(jobId, 'resume-parse', async () => {
    const { parseResume } = await import('../services/resumeParser.service.js');
    await parseResume(userId, fileKey, mimeType);
  });
}

export async function queueMatchCalculation(userId, jobId) {
  const qJobId = `match:${userId}:${jobId}`;
  if (isRedisAvailable() && process.env.USE_EXTERNAL_WORKER === 'true') {
    const { matchQueue } = getQueues();
    return matchQueue.add('calculate-match', { userId, jobId }, { ...DEFAULT_JOB_OPTIONS, jobId: qJobId });
  }

  return runInProcess(qJobId, 'job-matching', async () => {
    const { calculateMatch } = await import('../agents/jobMatchingAgent.js');
    await calculateMatch(userId, jobId);
  });
}

export async function getQueueStats() {
  const empty = { active: 0, completed: 0, delayed: 0, failed: 0, waiting: 0 };
  if (!isRedisAvailable()) {
    return { discovery: empty, resume: empty, matching: empty, coverLetter: empty, mode: 'in-process' };
  }

  try {
    const { discoveryQueue, resumeQueue, matchQueue, coverLetterQueue } = getQueues();
    const [d, r, m, cl] = await Promise.all([
      discoveryQueue.getJobCounts(),
      resumeQueue.getJobCounts(),
      matchQueue.getJobCounts(),
      coverLetterQueue.getJobCounts(),
    ]);
    return { discovery: d, resume: r, matching: m, coverLetter: cl, mode: 'redis' };
  } catch (err) {
    logger.warn('getQueueStats fallback:', err.message);
    return { discovery: empty, resume: empty, matching: empty, coverLetter: empty, mode: 'in-process' };
  }
}
