import mongoose from 'mongoose';
import Application from '../models/Application.js';
import Job from '../models/Job.js';
import { sendSuccess, sendPaginated, buildPagination } from '../utils/response.js';
import { createError } from '../utils/errors.js';

const VALID_STATUSES = [
  'discovered',
  'preparing',
  'awaiting-permission',
  'ready',
  'submitted',
  'under-review',
  'interview',
  'offer',
  'rejected',
  'withdrawn',
];

export async function listApplications(req, res) {
  const { page = 1, limit = 20, status, search } = req.query;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));

  const query = { userId: req.userId };
  if (status) query.status = status;
  if (search) {
    const regex = new RegExp(search, 'i');
    query.$or = [{ jobTitle: regex }, { company: regex }];
  }

  const [applications, total] = await Promise.all([
    Application.find(query)
      .sort({ updatedAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum)
      .populate('jobId', 'title company location workMode type')
      .populate('resumeId', 'currentVersion status')
      .populate('coverLetterId', 'status'),
    Application.countDocuments(query),
  ]);

  sendPaginated(res, applications, buildPagination(pageNum, limitNum, total));
}

export async function createApplication(req, res, next) {
  const { jobId, notes } = req.body;
  if (!jobId || !mongoose.Types.ObjectId.isValid(jobId)) {
    return next(createError(400, 'Valid jobId is required', 'INVALID_ID'));
  }

  const job = await Job.findById(jobId);
  if (!job) return next(createError(404, 'Job not found'));

  const existing = await Application.findOne({ userId: req.userId, jobId });
  if (existing) {
    return sendSuccess(res, { application: existing }, 'Application already exists');
  }

  const application = await Application.create({
    userId: req.userId,
    jobId: job._id,
    jobTitle: job.title,
    company: job.company,
    status: 'preparing',
    userNotes: notes || '',
    statusHistory: [{ status: 'preparing', note: 'Created by user', changedBy: 'user', changedAt: new Date() }],
  });

  sendSuccess(res, { application }, 'Application created', 201);
}

export async function getApplicationStats(req, res) {
  const [stats, total] = await Promise.all([
    Application.aggregate([
      { $match: { userId: req.user._id } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Application.countDocuments({ userId: req.userId }),
  ]);

  const result = { total };
  for (const s of stats) result[s._id] = s.count;
  sendSuccess(res, result);
}

export async function getApplicationById(req, res, next) {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return next(createError(400, 'Invalid application ID', 'INVALID_ID'));
  }

  const app = await Application.findOne({ _id: req.params.id, userId: req.userId })
    .populate('jobId')
    .populate('resumeId')
    .populate('coverLetterId');

  if (!app) return next(createError(404, 'Application not found'));
  sendSuccess(res, { application: app });
}

export async function updateApplicationStatus(req, res, next) {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return next(createError(400, 'Invalid application ID', 'INVALID_ID'));
  }

  const { status, note } = req.body;
  if (!status || !VALID_STATUSES.includes(status)) {
    return next(createError(400, `Invalid status. Must be one of: ${VALID_STATUSES.join(', ')}`));
  }

  const app = await Application.findOne({ _id: req.params.id, userId: req.userId });
  if (!app) return next(createError(404, 'Application not found'));

  app.status = status;
  if (status === 'submitted' && !app.submittedAt) {
    app.submittedAt = new Date();
  }
  app.statusHistory.push({
    status,
    note: note || `Updated to ${status}`,
    changedBy: 'user',
    changedAt: new Date(),
  });
  await app.save();

  sendSuccess(res, { application: app }, 'Status updated');
}

export async function updateApplicationNotes(req, res, next) {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return next(createError(400, 'Invalid application ID', 'INVALID_ID'));
  }

  const app = await Application.findOneAndUpdate(
    { _id: req.params.id, userId: req.userId },
    { userNotes: req.body.notes ?? '' },
    { new: true }
  );

  if (!app) return next(createError(404, 'Application not found'));
  sendSuccess(res, { application: app }, 'Notes updated');
}

export async function toggleStarApplication(req, res, next) {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return next(createError(400, 'Invalid application ID', 'INVALID_ID'));
  }

  const app = await Application.findOne({ _id: req.params.id, userId: req.userId });
  if (!app) return next(createError(404, 'Application not found'));

  app.isStarred = !app.isStarred;
  await app.save();
  sendSuccess(res, { isStarred: app.isStarred });
}

export async function quickApply(req, res, next) {
  const { jobId, resumeId, coverLetterId } = req.body;
  if (!jobId || !mongoose.Types.ObjectId.isValid(jobId)) {
    return next(createError(400, 'Valid jobId is required', 'INVALID_ID'));
  }

  const job = await Job.findById(jobId);
  if (!job) return next(createError(404, 'Job not found'));

  const [{ default: Resume }, { default: CoverLetter }, { default: JobMatch }] = await Promise.all([
    import('../models/Resume.js'),
    import('../models/CoverLetter.js'),
    import('../models/JobMatch.js'),
  ]);

  const [resolvedResume, resolvedCoverLetter, match] = await Promise.all([
    resumeId ? Resume.findOne({ _id: resumeId, userId: req.userId }) : Resume.findOne({ userId: req.userId, jobId }).sort({ createdAt: -1 }),
    coverLetterId ? CoverLetter.findOne({ _id: coverLetterId, userId: req.userId }) : CoverLetter.findOne({ userId: req.userId, jobId }).sort({ createdAt: -1 }),
    JobMatch.findOne({ userId: req.userId, jobId }),
  ]);

  let app = await Application.findOne({ userId: req.userId, jobId });
  if (!app) {
    app = await Application.create({
      userId: req.userId,
      jobId: job._id,
      jobTitle: job.title,
      company: job.company,
      resumeId: resolvedResume?._id,
      coverLetterId: resolvedCoverLetter?._id,
      matchScore: match?.overallScore,
      status: 'submitted',
      submittedAt: new Date(),
      statusHistory: [
        { status: 'submitted', note: 'Applied directly via Mauka', changedBy: 'user', changedAt: new Date() },
      ],
    });
  } else {
    if (resolvedResume) app.resumeId = resolvedResume._id;
    if (resolvedCoverLetter) app.coverLetterId = resolvedCoverLetter._id;
    if (typeof match?.overallScore === 'number') app.matchScore = match.overallScore;
    app.status = 'submitted';
    app.submittedAt = app.submittedAt || new Date();
    app.statusHistory.push({
      status: 'submitted',
      note: 'Applied directly via Mauka',
      changedBy: 'user',
      changedAt: new Date(),
    });
    await app.save();
  }

  sendSuccess(
    res,
    { application: app, applicationUrl: job.applicationUrl || job.sourceUrl },
    `Applied to ${job.title} at ${job.company}`,
    201
  );
}
