import mongoose from 'mongoose';
import Job from '../models/Job.js';
import JobMatch from '../models/JobMatch.js';
import { checkEligibility } from '../agents/eligibilityAgent.js';
import { calculateMatch } from '../agents/jobMatchingAgent.js';
import { runJobDiscovery, getDiscoveryStatus } from '../agents/jobDiscoveryAgent.js';
import { sendSuccess, sendPaginated, buildPagination } from '../utils/response.js';
import { createError } from '../utils/errors.js';

function buildCategoryClause(category) {
  if (!category || category === 'all') return null;
  if (category === 'fresher') {
    return {
      $or: [
        { level: { $in: ['intern', 'entry', 'junior'] } },
        { type: { $in: ['internship', 'graduate', 'apprenticeship'] } },
      ],
    };
  }
  if (category === 'startup') {
    return {
      $or: [
        { companyTier: 'startup' },
        { sourceSystem: { $in: ['useastra', 'ycombinator', 'wellfound'] } },
      ],
    };
  }
  if (category === 'product') {
    return {
      $or: [
        { companyTier: { $in: ['unicorn', 'big-tech', 'faang', 'enterprise'] } },
        { industry: { $in: ['product', 'saas', 'devtools'] } },
      ],
    };
  }
  if (category === 'fintech') {
    return { industry: 'fintech' };
  }
  if (category === 'ai') {
    return { industry: 'ai-ml' };
  }
  return null;
}

export async function listJobs(req, res) {
  const { page = 1, limit = 20, type, status = 'active', search, company, workMode, location, source, category } = req.query;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));

  const query = {};
  if (status && status !== 'all') query.status = status;
  if (type) query.type = type;
  if (workMode && workMode !== 'all') query.workMode = workMode;
  if (company) query.company = new RegExp(company, 'i');

  const andClauses = [];
  if (location && location !== 'all') {
    if (location.toLowerCase() === 'abroad') {
      andClauses.push({
        $or: [
          { country: /^abroad$/i },
          { country: { $nin: ['India', 'india'] } },
        ],
      });
    } else {
      const locRegex = new RegExp(location, 'i');
      andClauses.push({
        $or: [{ location: locRegex }, { city: locRegex }, { country: locRegex }],
      });
    }
  }

  if (source && source !== 'all') {
    if (source === 'official') {
      andClauses.push({ sourceSystem: { $in: ['company-site', 'greenhouse', 'lever', 'ashby', 'workday'] } });
    } else if (source === 'startups') {
      andClauses.push({
        $or: [
          { companyTier: 'startup' },
          { sourceSystem: { $in: ['useastra', 'ycombinator', 'wellfound'] } },
        ],
      });
    } else {
      andClauses.push({ sourceSystem: source });
    }
  }

  if (search) {
    const regex = new RegExp(search, 'i');
    andClauses.push({
      $or: [
        { title: regex },
        { company: regex },
        { location: regex },
        { requiredSkills: regex },
        { sourceLabel: regex },
      ],
    });
  }

  const categoryClause = buildCategoryClause(category);
  if (categoryClause) andClauses.push(categoryClause);

  if (andClauses.length > 0) {
    query.$and = andClauses;
  }

  const [jobs, total] = await Promise.all([
    Job.find(query).sort({ postedAt: -1, discoveredAt: -1 }).skip((pageNum - 1) * limitNum).limit(limitNum).lean(),
    Job.countDocuments(query),
  ]);

  // Attach user's matchScore if already scored
  const jobIds = jobs.map((j) => j._id);
  const matches = await JobMatch.find({ userId: req.userId, jobId: { $in: jobIds } })
    .select('jobId overallScore eligibilityStatus')
    .lean();
  const matchMap = new Map(matches.map((m) => [String(m.jobId), m]));

  const enriched = jobs.map((j) => {
    const m = matchMap.get(String(j._id));
    return m ? { ...j, matchScore: m.overallScore, eligibilityStatus: m.eligibilityStatus } : j;
  });

  sendPaginated(res, enriched, buildPagination(pageNum, limitNum, total));
}

export async function getRecommendedJobs(req, res) {
  const { page = 1, limit = 20, minScore = 0, workMode, location, type, search, source, category } = req.query;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const min = parseInt(minScore, 10) || 0;

  let allMatches = await JobMatch.find({
    userId: req.userId,
    overallScore: { $gte: min },
    eligibilityStatus: { $in: ['eligible', 'potentially-eligible'] },
  })
    .sort({ overallScore: -1 })
    .populate('jobId');

  if (allMatches.length === 0) {
    allMatches = await JobMatch.find({ userId: req.userId, overallScore: { $gte: min } })
      .sort({ overallScore: -1 })
      .populate('jobId');
  }

  const filtered = allMatches.filter((m) => {
    const job = m.jobId;
    if (!job || job.status !== 'active') return false;
    if (workMode && workMode !== 'all' && job.workMode !== workMode) return false;
    if (type && job.type !== type) return false;
    if (source && source !== 'all') {
      if (source === 'official' && !['company-site', 'greenhouse', 'lever', 'ashby', 'workday'].includes(job.sourceSystem)) return false;
      else if (source === 'startups' && job.companyTier !== 'startup' && !['useastra', 'ycombinator', 'wellfound'].includes(job.sourceSystem)) return false;
      else if (!['official', 'startups'].includes(source) && job.sourceSystem !== source) return false;
    }
    if (location && location !== 'all') {
      if (location.toLowerCase() === 'abroad') {
        if ((job.country || '').toLowerCase() === 'india') return false;
      } else {
        const locRegex = new RegExp(location, 'i');
        if (!locRegex.test(job.location || '') && !locRegex.test(job.city || '') && !locRegex.test(job.country || '')) {
          return false;
        }
      }
    }
    if (search) {
      const sRegex = new RegExp(search, 'i');
      if (!sRegex.test(job.title || '') && !sRegex.test(job.company || '') && !sRegex.test(job.location || '')) {
        return false;
      }
    }
    if (category && category !== 'all') {
      if (category === 'fresher' && !['intern', 'entry', 'junior'].includes(job.level) && !['internship', 'graduate', 'apprenticeship'].includes(job.type)) return false;
      if (category === 'startup' && job.companyTier !== 'startup' && !['useastra', 'ycombinator', 'wellfound'].includes(job.sourceSystem)) return false;
      if (category === 'product' && !['unicorn', 'big-tech', 'faang', 'enterprise'].includes(job.companyTier) && !['product', 'saas', 'devtools'].includes(job.industry)) return false;
      if (category === 'fintech' && job.industry !== 'fintech') return false;
      if (category === 'ai' && job.industry !== 'ai-ml') return false;
    }
    return true;
  });

  const total = filtered.length;
  const paged = filtered.slice((pageNum - 1) * limitNum, pageNum * limitNum);

  sendPaginated(res, paged, buildPagination(pageNum, limitNum, total));
}

export async function getJobById(req, res, next) {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return next(createError(400, 'Invalid job ID', 'INVALID_ID'));
  }

  const job = await Job.findById(req.params.id);
  if (!job) return next(createError(404, 'Job not found'));

  const match = await JobMatch.findOne({ userId: req.userId, jobId: job._id });
  sendSuccess(res, { job, match });
}

export async function analyseJob(req, res, next) {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return next(createError(400, 'Invalid job ID', 'INVALID_ID'));
  }

  const job = await Job.findById(req.params.id);
  if (!job) return next(createError(404, 'Job not found'));

  const eligibility = await checkEligibility(req.userId, req.params.id);
  const match = await calculateMatch(req.userId, req.params.id);
  sendSuccess(res, { eligibility, match });
}

export async function analyseAllJobs(req, res) {
  const jobs = await Job.find({ status: 'active' }).sort({ postedAt: -1, discoveredAt: -1 }).limit(30);
  let analysed = 0;

  await Promise.all(
    jobs.map(async (job) => {
      try {
        await checkEligibility(req.userId, job._id);
        await calculateMatch(req.userId, job._id);
        analysed += 1;
      } catch {
        // Continue scoring remaining jobs
      }
    })
  );

  sendSuccess(res, { analysed, total: jobs.length }, `Scored ${analysed} jobs`);
}

export async function discoverLatestJobs(req, res) {
  const discovery = await runJobDiscovery(req.userId);
  const jobs = await Job.find({ status: 'active' }).sort({ postedAt: -1, discoveredAt: -1 }).limit(20);
  let scored = 0;
  await Promise.all(
    jobs.map(async (job) => {
      try {
        await checkEligibility(req.userId, job._id);
        await calculateMatch(req.userId, job._id);
        scored += 1;
      } catch {
        // non-blocking
      }
    })
  );

  sendSuccess(
    res,
    { ...discovery, scored, discoveryStatus: getDiscoveryStatus() },
    `Synced ${discovery.discovered} new roles and scored ${scored} jobs`
  );
}
