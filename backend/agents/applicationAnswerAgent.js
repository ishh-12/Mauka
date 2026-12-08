import CandidateProfile from '../models/CandidateProfile.js';
import Job from '../models/Job.js';
import { getOpenAI } from '../utils/openai.js';
import logger from '../utils/logger.js';

const SENSITIVE_TOPICS = [
  'work authorisation', 'sponsorship', 'visa', 'salary history',
  'disability', 'veteran status', 'demographic', 'race', 'ethnicity',
  'gender', 'legal declaration', 'criminal', 'background check',
];

export async function generateApplicationAnswers(userId, jobId, questions) {
  const [profile, job] = await Promise.all([
    CandidateProfile.findOne({ userId }),
    Job.findById(jobId),
  ]);

  if (!profile || !job) throw new Error('Profile or job not found');

  const answers = [];

  for (const question of questions) {
    const isSensitive = SENSITIVE_TOPICS.some((t) => question.text?.toLowerCase().includes(t));

    if (isSensitive) {
      answers.push({
        question: question.text,
        answer: null,
        requiresUserInput: true,
        isSensitive: true,
        status: 'needs-input',
        reason: 'This question involves sensitive personal information that requires your direct answer',
      });
      continue;
    }

    try {
      const answer = await generateSingleAnswer(profile, job, question);
      answers.push({
        question: question.text,
        answer,
        requiresUserInput: false,
        isSensitive: false,
        status: 'ready',
      });
    } catch (err) {
      logger.warn(`[AppAnswers] Failed to answer: "${question.text}":`, err.message);
      answers.push({
        question: question.text,
        answer: null,
        requiresUserInput: true,
        status: 'needs-input',
        reason: 'Could not generate answer — please provide manually',
      });
    }
  }

  return answers;
}

async function generateSingleAnswer(profile, job, question) {
  const openai = getOpenAI();
  const response = await openai.chat.completions.create({
    model: process.env.OPENAI_MODEL || 'gpt-4o',
    temperature: 0.3,
    messages: [
      {
        role: 'system',
        content: `Answer the application question on behalf of the candidate. 
Rules:
- Use only verified information from the profile
- Do not fabricate experience, skills or achievements
- Keep answers under 200 words unless the question clearly requires more
- Be specific and professional
- If the information is not in the profile, say you need to check and return null`,
      },
      {
        role: 'user',
        content: `Job: ${job.title} at ${job.company}
Question: ${question.text}

Candidate profile:
Skills: ${profile.skills?.map((s) => s.name).join(', ')}
Experience: ${profile.experience?.map((e) => `${e.title} at ${e.company}`).join('; ')}
Projects: ${profile.projects?.map((p) => p.name).join(', ')}
Summary: ${profile.summary || ''}
Location: ${profile.location || ''}
Target roles: ${profile.preferences?.targetRoles?.join(', ') || ''}`,
      },
    ],
  });

  const content = response.choices[0].message.content.trim();
  if (content.toLowerCase() === 'null' || content.includes('need to check')) return null;
  return content;
}
