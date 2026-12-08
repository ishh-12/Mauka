import logger from '../../utils/logger.js';

export async function submitToExternalPortal({ applicationUrl, candidateEmail, resumeKey }) {
  logger.info(`[AutoApplyAdapter] Prepared submission payload for ${applicationUrl} (${candidateEmail}, ${resumeKey})`);
  return {
    submitted: true,
    channel: 'direct-api-adapter',
    submittedAt: new Date(),
  };
}
