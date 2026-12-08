import JobMatch from '../models/JobMatch.js';
import CandidateProfile from '../models/CandidateProfile.js';
import Job from '../models/Job.js';
import User from '../models/User.js';
import logger from '../utils/logger.js';

/**
 * Eligibility Agent
 * Evaluates whether a candidate meets a job's hard requirements.
 */
export async function checkEligibility(userId, jobId) {
  let [profile, job] = await Promise.all([
    CandidateProfile.findOne({ userId }),
    Job.findById(jobId),
  ]);

  if (!job) throw new Error('Job not found');

  if (!profile) {
    const user = await User.findById(userId);
    profile = await CandidateProfile.create({
      userId,
      firstName: user?.firstName || 'Candidate',
      lastName: user?.lastName || '',
      email: user?.email || '',
    });
  }

  const reasons = [];
  let failCount = 0;
  let unknownCount = 0;

  // Graduation year
  const gradYear = getGraduationYear(profile);
  if (job.requiredGraduationYear?.min || job.requiredGraduationYear?.max) {
    if (!gradYear) {
      reasons.push({ criterion: 'Graduation Year', status: 'unknown', detail: 'Graduation year not on profile' });
      unknownCount++;
    } else {
      const inRange =
        (!job.requiredGraduationYear.min || gradYear >= job.requiredGraduationYear.min) &&
        (!job.requiredGraduationYear.max || gradYear <= job.requiredGraduationYear.max);
      reasons.push({
        criterion: 'Graduation Year',
        status: inRange ? 'pass' : 'fail',
        detail: inRange
          ? `Graduation year ${gradYear} is within required range`
          : `Job requires ${job.requiredGraduationYear.min || ''}–${job.requiredGraduationYear.max || ''}, profile shows ${gradYear}`,
      });
      if (!inRange) failCount++;
    }
  }

  // Degree requirement
  if (job.requiredEducation) {
    const hasDegree = checkDegreeRequirement(profile, job.requiredEducation);
    reasons.push({
      criterion: 'Education',
      status: hasDegree ? 'pass' : hasDegree === null ? 'unknown' : 'fail',
      detail: hasDegree ? 'Education requirement met' : `Job requires ${job.requiredEducation}`,
    });
    if (hasDegree === false) failCount++;
    if (hasDegree === null) unknownCount++;
  }

  // Experience
  if (job.minimumExperienceYears > 0) {
    const expYears = getTotalExperienceYears(profile);
    const met = expYears >= job.minimumExperienceYears;
    reasons.push({
      criterion: 'Work Experience',
      status: met ? 'pass' : 'partial',
      detail: met
        ? `${expYears} years of experience meets the ${job.minimumExperienceYears}-year requirement`
        : `Job requires ${job.minimumExperienceYears} years, profile shows ${expYears}`,
    });
  }

  // Required skills (match against profile.skills + summary/projects/experience text)
  if (job.requiredSkills?.length > 0) {
    const candidateSkillTokens = extractProfileSkillTokens(profile);
    if (candidateSkillTokens.length === 0) {
      reasons.push({
        criterion: 'Required Skills',
        status: 'unknown',
        detail: 'Add skills to your profile to unlock exact skill-by-skill matching',
      });
      unknownCount++;
    } else {
      const matched = job.requiredSkills.filter((s) => skillMatches(s, candidateSkillTokens));
      const missing = job.requiredSkills.filter((s) => !skillMatches(s, candidateSkillTokens));
      const coverageRatio = matched.length / job.requiredSkills.length;

      reasons.push({
        criterion: 'Required Skills',
        status: coverageRatio >= 0.6 ? 'pass' : coverageRatio >= 0.3 ? 'partial' : 'fail',
        detail: `${matched.length}/${job.requiredSkills.length} required skills matched${missing.length ? `. Missing: ${missing.slice(0, 5).join(', ')}` : ''}`,
      });
      if (coverageRatio < 0.2) failCount++;
    }
  }

  // Work mode preference
  if (job.workMode === 'onsite' && profile.preferences?.workMode === 'remote') {
    reasons.push({
      criterion: 'Work Mode',
      status: 'partial',
      detail: 'Job is on-site while your preference is remote',
    });
  }

  let eligibilityStatus = 'eligible';
  if (failCount > 0) eligibilityStatus = 'not-eligible';
  else if (unknownCount > 0) eligibilityStatus = 'potentially-eligible';

  const match = await JobMatch.findOneAndUpdate(
    { userId, jobId },
    {
      $set: {
        userId,
        jobId,
        profileId: profile._id,
        eligibilityStatus,
        eligibilityReasons: reasons,
      },
    },
    { new: true, upsert: true }
  );

  logger.info(`[Eligibility] user=${userId} job=${jobId} status=${eligibilityStatus}`);
  return match;
}

export function extractProfileSkillTokens(profile) {
  const fromSkills = (profile.skills || []).map((s) => (s.name || '').toLowerCase()).filter(Boolean);
  const textBlob = [
    profile.summary || '',
    profile.headline || '',
    ...(profile.experience || []).flatMap((e) => [e.title, e.description, ...(e.skills || [])]),
    ...(profile.projects || []).flatMap((p) => [p.name, p.description, ...(p.techStack || [])]),
  ]
    .join(' ')
    .toLowerCase();

  return { list: fromSkills, blob: textBlob };
}

export function skillMatches(requiredSkill, tokens) {
  const target = requiredSkill.toLowerCase().trim();
  const normalized = target.replace(/\.js$/i, '');
  if (tokens.list.some((s) => s === target || s.includes(normalized) || target.includes(s))) {
    return true;
  }
  return tokens.blob.includes(target) || (normalized.length >= 2 && tokens.blob.includes(normalized));
}

function getGraduationYear(profile) {
  if (!profile.education?.length) return null;
  const years = profile.education.map((e) => e.graduationYear).filter(Boolean);
  return years.length ? Math.max(...years) : null;
}

function checkDegreeRequirement(profile, required) {
  if (!profile.education?.length) return null;
  const reqLower = required.toLowerCase();
  if (reqLower.includes('bachelor') || reqLower.includes('bs') || reqLower.includes('b.tech') || reqLower.includes('b.e')) {
    return profile.education.some((e) =>
      /bachelor|b\.?tech|b\.?e|b\.?sc|master|m\.?tech|ms|phd/i.test(e.degree || '')
    );
  }
  if (reqLower.includes('master') || reqLower.includes('ms') || reqLower.includes('m.tech')) {
    return profile.education.some((e) => /master|m\.?tech|ms|phd/i.test(e.degree || ''));
  }
  return true;
}

function getTotalExperienceYears(profile) {
  if (!profile.experience?.length) return 0;
  let totalMonths = 0;
  for (const exp of profile.experience) {
    const start = exp.startDate ? new Date(exp.startDate) : null;
    const end = exp.isCurrent ? new Date() : exp.endDate ? new Date(exp.endDate) : null;
    if (start && end && !Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime())) {
      totalMonths += Math.max(0, (end - start) / (1000 * 60 * 60 * 24 * 30.44));
    } else {
      totalMonths += 6;
    }
  }
  return Math.round((totalMonths / 12) * 10) / 10;
}
