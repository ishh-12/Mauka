/**
 * Background Worker Entry Point
 * Runs independently of the web server.
 * Start with: node src/workers/index.js
 */
import 'dotenv/config';
import { Worker } from 'bullmq';
import { bullMQConnection } from '../config/redis.js';
import { connectDatabase } from '../config/database.js';
import { runJobDiscovery } from '../agents/jobDiscoveryAgent.js';
import { runFullCycle } from '../orchestrator/careerAgentOrchestrator.js';
import { parseResume } from '../services/resumeParser.service.js';
import { generateTailoredResume } from '../agents/resumeAgent.js';
import { generateCoverLetter } from '../agents/coverLetterAgent.js';
import { calculateMatch } from '../agents/jobMatchingAgent.js';
import logger from '../utils/logger.js';

await connectDatabase();
logger.info('[Workers] Connected to database');

const CONCURRENCY = parseInt(process.env.WORKER_CONCURRENCY) || 5;

// ── Discovery + Full Cycle Worker ─────────────────────────────────────────
const discoveryWorker = new Worker(
  'job-discovery',
  async (job) => {
    logger.info(`[Worker:Discovery] Processing job ${job.id}: ${job.name}`);

    if (job.name === 'full-cycle') {
      await runFullCycle(job.data.userId);
    } else {
      await runJobDiscovery(job.data.userId, job.data);
    }
  },
  { connection: bullMQConnection, concurrency: 2 }
);

// ── Resume Parse Worker ────────────────────────────────────────────────────
const resumeParseWorker = new Worker(
  'resume-parse',
  async (job) => {
    logger.info(`[Worker:ResumeParse] Processing ${job.id}`);
    const { userId, fileKey, mimeType } = job.data;
    await parseResume(userId, fileKey, mimeType);
  },
  { connection: bullMQConnection, concurrency: 3 }
);

// ── Resume Generation Worker ───────────────────────────────────────────────
const resumeWorker = new Worker(
  'resume-generation',
  async (job) => {
    logger.info(`[Worker:Resume] Processing ${job.id}`);
    const { userId, jobId } = job.data;
    await generateTailoredResume(userId, jobId);
  },
  { connection: bullMQConnection, concurrency: CONCURRENCY }
);

// ── Cover Letter Worker ────────────────────────────────────────────────────
const coverLetterWorker = new Worker(
  'cover-letter-generation',
  async (job) => {
    logger.info(`[Worker:CoverLetter] Processing ${job.id}`);
    const { userId, jobId, options } = job.data;
    await generateCoverLetter(userId, jobId, options);
  },
  { connection: bullMQConnection, concurrency: CONCURRENCY }
);

// ── Match Worker ───────────────────────────────────────────────────────────
const matchWorker = new Worker(
  'job-matching',
  async (job) => {
    logger.info(`[Worker:Match] Processing ${job.id}`);
    const { userId, jobId } = job.data;
    await calculateMatch(userId, jobId);
  },
  { connection: bullMQConnection, concurrency: CONCURRENCY }
);

// ── Error & event handlers ─────────────────────────────────────────────────
const workers = [discoveryWorker, resumeParseWorker, resumeWorker, coverLetterWorker, matchWorker];

for (const worker of workers) {
  worker.on('completed', (job) => logger.info(`[Worker] Job completed: ${job.id}`));
  worker.on('failed', (job, err) => logger.error(`[Worker] Job failed: ${job?.id}`, err.message));
  worker.on('error', (err) => logger.error('[Worker] Worker error:', err.message));
}

logger.info(`[Workers] All workers started (concurrency=${CONCURRENCY})`);

// Graceful shutdown
async function shutdown() {
  logger.info('[Workers] Shutting down gracefully...');
  await Promise.all(workers.map((w) => w.close()));
  process.exit(0);
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
