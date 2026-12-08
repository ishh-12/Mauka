/**
 * Lazy OpenAI client factory.
 * Returns the real OpenAI client when OPENAI_API_KEY is set.
 * Returns a mock client in development when the key is missing/placeholder.
 */
import OpenAI from 'openai';

let _client = null;

export function hasRealOpenAIKey() {
  const key = process.env.OPENAI_API_KEY;
  return Boolean(key && key.startsWith('sk-') && !key.includes('placeholder'));
}

export function getOpenAI() {
  if (_client) return _client;

  if (hasRealOpenAIKey()) {
    _client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    return _client;
  }

  // Dev fallback — returns structured mock so the app still runs without a key
  return createMockClient();
}

function createMockClient() {
  const mockContent = JSON.stringify({
    overallScore: 70,
    analysis: 'Mock response — add a real OPENAI_API_KEY to .env for live AI analysis.',
    relevantProjects: [],
    experienceGaps: ['Real key required'],
    strengthAreas: ['Profile loaded'],
    matchedKeywords: [],
    headlines: [
      'Software Engineer | Full-Stack Developer | React & Node.js',
      'Backend Engineer | Building Scalable APIs',
      'CS Graduate | Seeking SWE Opportunities at Top Companies',
    ],
    about: 'Add your OPENAI_API_KEY to generate a personalised LinkedIn About section.',
    skills: [],
    featuredSuggestions: [],
    tips: ['Add your OpenAI API key to enable AI-powered content generation'],
    summary: 'Motivated software engineer with strong technical skills and a passion for building impactful products.',
    experienceBullets: {},
    projectHighlights: {},
    relevantSkills: [],
    keywordsUsed: [],
    subject: 'Application — configure OPENAI_API_KEY for personalised letters',
    body: 'Dear Hiring Manager,\n\nI am excited to apply for this role. Please configure your OpenAI API key to generate a fully personalised cover letter.\n\nSincerely,\nCandidate',
  });

  return {
    chat: {
      completions: {
        create: async () => ({
          choices: [{ message: { content: mockContent } }],
          usage: { total_tokens: 0 },
        }),
      },
    },
  };
}

export default getOpenAI;
