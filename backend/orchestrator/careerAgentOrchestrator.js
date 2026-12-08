import { runJobDiscovery } from '../agents/jobDiscoveryAgent.js';
import { checkEligibility } from '../agents/eligibilityAgent.js';
import { calculateMatch } from '../agents/jobMatchingAgent.js';
import { generateTailoredResume } from '../agents/resumeAgent.js';
import { generateCoverLetter } from '../agents/coverLetterAgent.js';
import { generateApplicationAnswers } from '../agents/applicationAnswerAgent.js';
import { checkPermission } from '../permissions/permissionService.js';
import { createNotification } from '../notifications/notificationService.js';
import AgentTask from '../models/AgentTask.js';
import Job from '../models/Job.js';
import JobMatch from '../models/JobMatch.js';
import Application from '../models/Application.js';
import User from '../models/User.js';
import { generateIdempotencyKey } from '../utils/crypto.js';
import logger from '../utils/logger.js';

/**
 * Career Agent Orchestrator
 * Central coordinator for all autonomous agent tasks.
 * Runs the full pipeline: discover → eligibility → match → resume → cover letter → apply
 */
export async function runFullCycle(userId) {
  logger.info(`[Orchestrator] Starting full cycle for user ${userId}`);

  const task = await AgentTask.create({
    userId,
    type: 'discover-jobs',
    status: 'running',
    startedAt: new Date(),
  });

  try {
    await task.addEvent('worker-started', 'Career agent cycle started');

    // 1. Discover jobs
    const discoveryAllowed = await checkPermission(userId, 'job-discovery');
    if (discoveryAllowed) {
      await task.addEvent('discovery-started', 'Searching company career pages and job boards');
      const discoveryResults = await runJobDiscovery(userId);
      await task.addEvent('discovery-completed',
        `Found ${discoveryResults.discovered} new jobs, updated ${discoveryResults.updated}`,
        discoveryResults, 'success'
      );
    }

    // 2. Process jobs — eligibility, match, documents
    const user = await User.findById(userId);
    const minScore = user?.preferences?.minMatchScore || 60;

    const newJobs = await Job.find({ status: 'active' }).sort({ discoveredAt: -1 }).limit(50);

    for (const job of newJobs) {
      await processJob(userId, job, task, minScore);
    }

    // Update user agent timestamps
    await User.findByIdAndUpdate(userId, {
      agentLastRun: new Date(),
      agentNextRun: new Date(Date.now() + (parseInt(process.env.DISCOVERY_INTERVAL_HOURS) || 3) * 60 * 60 * 1000),
      agentStatus: 'running',
    });

    task.status = 'completed';
    task.completedAt = new Date();
    await task.addEvent('worker-stopped', 'Career agent cycle completed successfully', {}, 'success');
    await task.save();

    logger.info(`[Orchestrator] Full cycle completed for user ${userId}`);
  } catch (error) {
    task.status = 'failed';
    task.lastError = error.message;
    task.completedAt = new Date();
    await task.addEvent('task-failed', `Cycle failed: ${error.message}`, {}, 'error');
    await task.save();
    logger.error(`[Orchestrator] Cycle failed for user ${userId}:`, error.message);
    throw error;
  }
}

async function processJob(userId, job, task, minScore) {
  try {
    // Skip if already processed
    const existing = await Application.findOne({ userId, jobId: job._id });
    if (existing) return;

    await task.addEvent('eligibility-checked', `Checking eligibility for ${job.title} at ${job.company}`, { jobId: job._id });

    // Eligibility
    const matchRecord = await checkEligibility(userId, job._id);
    if (matchRecord.eligibilityStatus === 'not-eligible') {
      logger.info(`[Orchestrator] Skipping ${job.title} — not eligible`);
      return;
    }

    // Match score
    await task.addEvent('match-calculated', `Calculating match score for ${job.title}`);
    const match = await calculateMatch(userId, job._id);

    if (match.overallScore < minScore) {
      logger.info(`[Orchestrator] Skipping ${job.title} — score ${match.overallScore} below threshold ${minScore}`);
      return;
    }

    await task.addEvent('job-found', `${match.overallScore}% match — ${job.title} at ${job.company}`, {
      jobId: job._id, score: match.overallScore,
    }, 'success');

    // Create application record
    const idempotencyKey = generateIdempotencyKey(userId, 'application', job._id.toString());
    let application = await Application.findOne({ idempotencyKey });
    if (!application) {
      application = await Application.create({
        userId,
        jobId: job._id,
        jobMatchId: match._id,
        jobTitle: job.title,
        company: job.company,
        applicationUrl: job.applicationUrl || job.sourceUrl,
        matchScore: match.overallScore,
        status: 'matched',
        mode: 'autonomous',
        idempotencyKey,
      });
    }

    // Generate resume
    const resumeAllowed = await checkPermission(userId, 'resume-generation');
    if (resumeAllowed) {
      await task.addEvent('resume-generating', `Generating tailored resume for ${job.title}`);
      const resume = await generateTailoredResume(userId, job._id);
      application.resumeId = resume._id;
      application.status = 'resume-generated';
      await application.save();
      await task.addEvent('resume-generated', `Resume ready for ${job.title}`, {}, 'success');
    }

    // Generate cover letter
    const clAllowed = await checkPermission(userId, 'cover-letter-generation');
    if (clAllowed) {
      await task.addEvent('cover-letter-generating', `Generating cover letter for ${job.title}`);
      const cl = await generateCoverLetter(userId, job._id);
      application.coverLetterId = cl._id;
      application.status = 'application-prepared';
      await application.save();
      await task.addEvent('cover-letter-generated', `Cover letter ready for ${job.title}`, {}, 'success');
    }

    // Notify user of high-match jobs
    if (match.overallScore >= 75) {
      await createNotification(userId, {
        type: 'new-job-match',
        title: `${match.overallScore}% match — ${job.title} at ${job.company}`,
        message: `Your career agent found a strong match. Resume and cover letter are ready.`,
        data: { jobId: job._id, applicationId: application._id, score: match.overallScore },
        severity: 'success',
        link: `/applications`,
      });
    }

  } catch (err) {
    logger.error(`[Orchestrator] Failed to process job ${job._id}:`, err.message);
    await task.addEvent('task-failed', `Error processing ${job.title}: ${err.message}`, {}, 'error');
  }
}
