import JobMatch from '../models/JobMatch.js';
import CandidateProfile from '../models/CandidateProfile.js';
import Job from '../models/Job.js';
import User from '../models/User.js';
import { getOpenAI } from '../utils/openai.js';
import { extractProfileSkillTokens, skillMatches } from './eligibilityAgent.js';
import logger from '../utils/logger.js';

// Circuit breaker so an exhausted/invalid OpenAI key doesn't stall batch scoring
let aiDisabledUntil = 0;

export async function calculateMatch(userId, jobId) {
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

  const tokens = extractProfileSkillTokens(profile);
  const requiredSkills = job.requiredSkills || [];
  const preferredSkills = job.preferredSkills || [];

  const matchedRequired = requiredSkills.filter((s) => skillMatches(s, tokens));
  const matchedPreferred = preferredSkills.filter((s) => skillMatches(s, tokens));
  const missingSkills = requiredSkills.filter((s) => !skillMatches(s, tokens));

  const hasProfileData =
    tokens.list.length > 0 ||
    (profile.experience?.length || 0) > 0 ||
    (profile.projects?.length || 0) > 0;

  const skillsScore =
    requiredSkills.length > 0
      ? Math.round((matchedRequired.length / requiredSkills.length) * 100)
      : 72;

  // Deterministic multi-factor score
  const preferredBonus = preferredSkills.length > 0
    ? Math.round((matchedPreferred.length / preferredSkills.length) * 15)
    : 8;
  const projectBonus = Math.min(12, (profile.projects?.length || 0) * 4);
  const expBonus = Math.min(13, (profile.experience?.length || 0) * 6);
  const baselineScore = hasProfileData
    ? Math.min(98, Math.max(38, Math.round(skillsScore * 0.65) + preferredBonus + projectBonus + expBonus))
    : 55;

  let aiResult = null;
  if (Date.now() > aiDisabledUntil) {
    try {
      aiResult = await runAIMatch(profile, job);
    } catch (err) {
      logger.warn(`[Matching] AI analysis skipped (${err.message}); using deterministic scoring`);
      if (err.status === 429 || err.status === 401 || /quota|credit|key/i.test(err.message || '')) {
        aiDisabledUntil = Date.now() + 10 * 60 * 1000;
      }
    }
  }

  const overallScore =
    typeof aiResult?.overallScore === 'number' && aiResult.overallScore > 0
      ? Math.min(100, Math.round(aiResult.overallScore))
      : baselineScore;

  const recommendedAction =
    overallScore >= 75 ? 'apply-now' :
    overallScore >= 55 ? 'apply-with-review' :
    overallScore >= 35 ? 'improve-profile' : 'skip';

  const analysisText =
    aiResult?.analysis ||
    (hasProfileData
      ? `Matched ${matchedRequired.length}/${requiredSkills.length || 1} core skills for ${job.title} at ${job.company}.${missingSkills.length ? ` Consider highlighting or learning: ${missingSkills.slice(0, 3).join(', ')}.` : ' Strong technical alignment.'}`
      : `Baseline fit score for ${job.title} at ${job.company}. Add skills, projects, or upload your resume in My Profile for personalised scoring.`);

  const updated = await JobMatch.findOneAndUpdate(
    { userId, jobId },
    {
      $set: {
        userId,
        jobId,
        profileId: profile._id,
        overallScore,
        skillsScore,
        matchedSkills: matchedRequired,
        missingSkills,
        relevantProjects: aiResult?.relevantProjects || (profile.projects || []).slice(0, 2).map((p) => p.name),
        experienceGaps: aiResult?.experienceGaps || missingSkills.slice(0, 3),
        strengthAreas: aiResult?.strengthAreas || matchedRequired.slice(0, 4),
        aiAnalysis: analysisText,
        recommendedAction,
        analysedAt: new Date(),
        modelUsed: aiResult ? (process.env.OPENAI_MODEL || 'gpt-4o') : 'deterministic-scorer',
      },
    },
    { new: true, upsert: true }
  );

  logger.info(`[Matching] user=${userId} job=${jobId} score=${overallScore} action=${recommendedAction}`);
  return updated;
}

async function runAIMatch(profile, job) {
  const openai = getOpenAI();
  const profileSummary = {
    skills: (profile.skills || []).map((s) => s.name),
    education: (profile.education || []).map((e) => `${e.degree} in ${e.field} from ${e.institution} (${e.graduationYear})`),
    experience: (profile.experience || []).map((e) => `${e.title} at ${e.company} (${e.type})`),
    projects: (profile.projects || []).map((p) => `${p.name}: ${p.description?.slice(0, 100)}`),
  };

  const response = await openai.chat.completions.create({
    model: process.env.OPENAI_MODEL || 'gpt-4o',
    temperature: 0.2,
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'system',
        content: `You are a technical recruiter evaluating candidate fit.
Return a JSON object:
{
  "overallScore": 0-100,
  "analysis": "2-3 sentence honest assessment",
  "relevantProjects": ["project names"],
  "experienceGaps": ["specific gaps"],
  "strengthAreas": ["specific strengths"],
  "matchedKeywords": ["keywords from JD found in profile"]
}`,
      },
      {
        role: 'user',
        content: `Job: ${job.title} at ${job.company}
Requirements: ${job.requiredSkills?.join(', ')}
Description summary: ${job.description?.slice(0, 1500)}

Candidate:
${JSON.stringify(profileSummary, null, 2)}`,
      },
    ],
  });

  return JSON.parse(response.choices[0].message.content);
}
