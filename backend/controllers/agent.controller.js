import AgentTask from '../models/AgentTask.js';
import User from '../models/User.js';
import { queueFullCycle, getQueueStats } from '../queues/queues.js';
import { generateLinkedInContent } from '../agents/linkedinOptimisationAgent.js';
import { sendSuccess, sendPaginated, buildPagination } from '../utils/response.js';
import { createError } from '../utils/errors.js';

export async function startAgent(req, res, next) {
  const user = await User.findByIdAndUpdate(
    req.userId,
    { agentStatus: 'running' },
    { new: true }
  );
  if (!user) return next(createError(404, 'User not found'));

  const job = await queueFullCycle(req.userId);
  sendSuccess(res, { status: 'running', jobId: job.id }, 'Agent started');
}

export async function pauseAgent(req, res, next) {
  const user = await User.findByIdAndUpdate(req.userId, { agentStatus: 'paused' }, { new: true });
  if (!user) return next(createError(404, 'User not found'));
  sendSuccess(res, { status: 'paused' }, 'Agent paused');
}

export async function stopAgent(req, res, next) {
  const user = await User.findByIdAndUpdate(req.userId, { agentStatus: 'stopped' }, { new: true });
  if (!user) return next(createError(404, 'User not found'));
  sendSuccess(res, { status: 'stopped' }, 'Agent stopped');
}

export async function runAgentNow(req, res) {
  const job = await queueFullCycle(req.userId);
  sendSuccess(res, { jobId: job.id }, 'Discovery cycle started');
}

export async function getAgentStatus(req, res, next) {
  const user = await User.findById(req.userId).select('agentStatus agentLastRun agentNextRun');
  if (!user) return next(createError(404, 'User not found'));

  const [queueStats, activeTasks] = await Promise.all([
    getQueueStats(),
    AgentTask.countDocuments({ userId: req.userId, status: { $in: ['running', 'queued'] } }),
  ]);

  sendSuccess(res, {
    status: user.agentStatus || 'stopped',
    lastRun: user.agentLastRun,
    nextRun: user.agentNextRun,
    activeTasks,
    queueStats,
  });
}

export async function getAgentEvents(req, res) {
  const { page = 1, limit = 50 } = req.query;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));

  const tasks = await AgentTask.find({ userId: req.userId })
    .sort({ createdAt: -1 })
    .skip((pageNum - 1) * limitNum)
    .limit(limitNum);

  const events = tasks
    .flatMap((t) => (t.events || []).map((e) => ({ ...e.toObject(), taskType: t.type, taskId: t._id })))
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
    .slice(0, 100);

  sendSuccess(res, { events });
}

export async function getAgentTasks(req, res) {
  const { page = 1, limit = 20, status } = req.query;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));

  const query = { userId: req.userId };
  if (status) query.status = status;

  const [tasks, total] = await Promise.all([
    AgentTask.find(query).sort({ createdAt: -1 }).skip((pageNum - 1) * limitNum).limit(limitNum),
    AgentTask.countDocuments(query),
  ]);

  sendPaginated(res, tasks, buildPagination(pageNum, limitNum, total));
}

export async function optimiseLinkedIn(req, res) {
  const content = await generateLinkedInContent(req.userId);
  sendSuccess(res, { content }, 'LinkedIn content generated');
}
