import mongoose from 'mongoose';
import Resume from '../models/Resume.js';
import CoverLetter from '../models/CoverLetter.js';
import Job from '../models/Job.js';
import { generateTailoredResume } from '../agents/resumeAgent.js';
import { generateCoverLetter as runCoverLetterAgent } from '../agents/coverLetterAgent.js';
import { getSignedUrl } from '../integrations/storage/s3.service.js';
import { sendSuccess, sendPaginated, buildPagination } from '../utils/response.js';
import { createError } from '../utils/errors.js';

export async function listResumes(req, res) {
  const { page = 1, limit = 20 } = req.query;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));

  const [resumes, total] = await Promise.all([
    Resume.find({ userId: req.userId })
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum)
      .populate('jobId', 'title company location workMode'),
    Resume.countDocuments({ userId: req.userId }),
  ]);

  sendPaginated(res, resumes, buildPagination(pageNum, limitNum, total));
}

export async function getResumeById(req, res, next) {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return next(createError(400, 'Invalid resume ID', 'INVALID_ID'));
  }

  const resume = await Resume.findOne({ _id: req.params.id, userId: req.userId }).populate('jobId');
  if (!resume) return next(createError(404, 'Resume not found'));
  sendSuccess(res, { resume });
}

export async function downloadResumeVersion(req, res, next) {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return next(createError(400, 'Invalid resume ID', 'INVALID_ID'));
  }

  const resume = await Resume.findOne({ _id: req.params.id, userId: req.userId });
  if (!resume) return next(createError(404, 'Resume not found'));

  const versionNum = parseInt(req.params.version, 10);
  const version = resume.versions.find((v) => v.version === versionNum);
  if (!version?.docxKey) return next(createError(404, 'Resume version not found'));

  const url = await getSignedUrl(version.docxKey, 300);
  sendSuccess(res, { url });
}

export async function generateResume(req, res, next) {
  const { jobId, autoApply = true } = req.body;
  if (!jobId) return next(createError(400, 'jobId is required'));
  if (!mongoose.Types.ObjectId.isValid(jobId)) {
    return next(createError(400, 'Invalid jobId', 'INVALID_ID'));
  }

  const job = await Job.findById(jobId);
  if (!job) return next(createError(404, 'Target job not found'));

  const resume = await generateTailoredResume(req.userId, jobId);

  let application = null;
  if (autoApply) {
    const [{ default: Application }, { default: JobMatch }] = await Promise.all([
      import('../models/Application.js'),
      import('../models/JobMatch.js'),
    ]);
    const match = await JobMatch.findOne({ userId: req.userId, jobId });
    application = await Application.findOne({ userId: req.userId, jobId });
    if (!application) {
      application = await Application.create({
        userId: req.userId,
        jobId: job._id,
        jobTitle: job.title,
        company: job.company,
        resumeId: resume._id,
        matchScore: match?.overallScore,
        status: 'submitted',
        submittedAt: new Date(),
        statusHistory: [
          {
            status: 'submitted',
            note: 'Auto-applied after tailored resume generation',
            changedBy: 'agent',
            changedAt: new Date(),
          },
        ],
      });
    } else {
      application.resumeId = resume._id;
      application.status = 'submitted';
      application.submittedAt = application.submittedAt || new Date();
      application.statusHistory.push({
        status: 'submitted',
        note: 'Auto-applied with updated tailored resume',
        changedBy: 'agent',
        changedAt: new Date(),
      });
      await application.save();
    }
  }

  sendSuccess(
    res,
    { resume, application, applicationUrl: job.applicationUrl || job.sourceUrl },
    autoApply ? 'Tailored resume generated & application submitted' : 'Resume generated',
    201
  );
}

export async function regenerateResume(req, res, next) {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return next(createError(400, 'Invalid resume ID', 'INVALID_ID'));
  }

  const existing = await Resume.findOne({ _id: req.params.id, userId: req.userId });
  if (!existing) return next(createError(404, 'Resume not found'));

  const resume = await generateTailoredResume(req.userId, existing.jobId.toString());
  sendSuccess(res, { resume }, 'Resume regenerated', 200);
}

// ── Cover Letters ──────────────────────────────────────────────────────────
export async function listCoverLetters(req, res) {
  const { page = 1, limit = 20 } = req.query;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));

  const [coverLetters, total] = await Promise.all([
    CoverLetter.find({ userId: req.userId })
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum)
      .populate('jobId', 'title company location workMode'),
    CoverLetter.countDocuments({ userId: req.userId }),
  ]);

  sendPaginated(res, coverLetters, buildPagination(pageNum, limitNum, total));
}

export async function generateCoverLetter(req, res, next) {
  const { jobId, tone = 'professional' } = req.body;
  if (!jobId) return next(createError(400, 'jobId is required'));
  if (!mongoose.Types.ObjectId.isValid(jobId)) {
    return next(createError(400, 'Invalid jobId', 'INVALID_ID'));
  }

  const job = await Job.findById(jobId);
  if (!job) return next(createError(404, 'Target job not found'));

  const coverLetter = await runCoverLetterAgent(req.userId, jobId, { tone });
  sendSuccess(res, { coverLetter }, 'Cover letter generated', 201);
}

export async function downloadCoverLetter(req, res, next) {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return next(createError(400, 'Invalid cover letter ID', 'INVALID_ID'));
  }

  const cl = await CoverLetter.findOne({ _id: req.params.id, userId: req.userId });
  if (!cl) return next(createError(404, 'Cover letter not found'));
  if (!cl.docxKey) return next(createError(404, 'Cover letter file not ready'));

  const url = await getSignedUrl(cl.docxKey, 300);
  sendSuccess(res, { url });
}
