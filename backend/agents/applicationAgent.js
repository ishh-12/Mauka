import Application from '../models/Application.js';
import Job from '../models/Job.js';
import { generateTailoredResume } from './resumeAgent.js';
import { generateCoverLetter } from './coverLetterAgent.js';

export async function prepareAndSubmitApplication(userId, jobId, options = {}) {
  const job = await Job.findById(jobId);
  if (!job) throw new Error('Job not found');

  let resumeId = options.resumeId;
  if (!resumeId) {
    const resume = await generateTailoredResume(userId, jobId);
    resumeId = resume._id;
  }

  let coverLetterId = options.coverLetterId;
  if (!coverLetterId && options.includeCoverLetter) {
    const cl = await generateCoverLetter(userId, jobId, { tone: 'professional' });
    coverLetterId = cl._id;
  }

  const application = await Application.findOneAndUpdate(
    { userId, jobId },
    {
      $set: {
        resumeId,
        coverLetterId,
        status: 'submitted',
        submittedAt: new Date(),
        submissionMethod: 'auto-apply',
        company: job.company,
        roleTitle: job.title,
      },
    },
    { new: true, upsert: true }
  );

  return application;
}
