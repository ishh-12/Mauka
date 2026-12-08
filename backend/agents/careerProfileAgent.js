import CandidateProfile from '../models/CandidateProfile.js';

export async function evaluateProfileReadiness(userId) {
  const profile = await CandidateProfile.findOne({ userId });
  if (!profile) {
    return { completenessScore: 0, missingFields: ['profile'], readyForAutoApply: false };
  }
  const score = profile.calculateCompleteness();
  return {
    completenessScore: score,
    missingFields: profile.missingFields || [],
    readyForAutoApply: score >= 50 && (profile.skills?.length || 0) >= 3,
  };
}
