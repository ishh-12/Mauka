import Application from '../models/Application.js';
import Job from '../models/Job.js';
import Resume from '../models/Resume.js';
import JobMatch from '../models/JobMatch.js';
import { sendSuccess } from '../utils/response.js';

export async function getDashboardAnalytics(req, res) {
  const userId = req.user._id;

  const [
    totalJobs,
    eligibleMatches,
    highMatchJobs,
    totalResumes,
    totalApplications,
    appStats,
    recentApps,
  ] = await Promise.all([
    Job.countDocuments({ status: 'active' }),
    JobMatch.countDocuments({ userId, eligibilityStatus: 'eligible' }),
    JobMatch.countDocuments({ userId, overallScore: { $gte: 75 } }),
    Resume.countDocuments({ userId }),
    Application.countDocuments({ userId }),
    Application.aggregate([
      { $match: { userId } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Application.find({ userId })
      .sort({ updatedAt: -1 })
      .limit(5)
      .select('jobTitle company status matchScore updatedAt'),
  ]);

  const statusMap = {};
  for (const s of appStats) statusMap[s._id] = s.count;

  sendSuccess(res, {
    totalJobsDiscovered: totalJobs,
    eligibleJobs: eligibleMatches,
    highMatchOpportunities: highMatchJobs,
    resumesGenerated: totalResumes,
    totalApplications,
    submitted: statusMap.submitted || 0,
    interviews: statusMap.interview || 0,
    offers: statusMap.offer || 0,
    awaiting: statusMap['awaiting-permission'] || 0,
    recentApplications: recentApps,
    applicationsByStatus: statusMap,
  });
}

export async function getApplicationsTimeline(req, res) {
  const { days = 30 } = req.query;
  const daysNum = Math.min(365, Math.max(1, parseInt(days, 10) || 30));
  const since = new Date(Date.now() - daysNum * 24 * 60 * 60 * 1000);

  const data = await Application.aggregate([
    { $match: { userId: req.user._id, createdAt: { $gte: since } } },
    { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
    { $sort: { _id: 1 } },
  ]);

  sendSuccess(res, { timeline: data });
}
