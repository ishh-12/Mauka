import CandidateProfile from '../models/CandidateProfile.js';
import User from '../models/User.js';
import { getOpenAI } from '../utils/openai.js';
import logger from '../utils/logger.js';

/**
 * LinkedIn Optimisation Agent
 * Generates copy-ready LinkedIn profile content for the candidate to paste manually.
 */
export async function generateLinkedInContent(userId) {
  let profile = await CandidateProfile.findOne({ userId });
  if (!profile) {
    const user = await User.findById(userId);
    profile = await CandidateProfile.create({
      userId,
      firstName: user?.firstName || 'Candidate',
      lastName: user?.lastName || '',
      email: user?.email || '',
    });
  }

  logger.info(`[LinkedIn] Generating content for user ${userId}`);

  let content;
  try {
    const openai = getOpenAI();
    const response = await openai.chat.completions.create({
      model: process.env.OPENAI_MODEL || 'gpt-4o',
      temperature: 0.4,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content: `You are a LinkedIn profile expert. Generate optimised LinkedIn profile content.
Rules:
- Use only information from the provided profile — do not invent anything
- Optimise for recruiter readability and ATS keyword coverage
- Keep headline under 220 characters
- Keep About section under 2600 characters
- Use natural, human-sounding language
Return JSON:
{
  "headlines": [3 headline options, each different tone],
  "about": string,
  "experienceDescriptions": { "companyTitle": string },
  "skills": [top 15 skill suggestions based on profile],
  "featuredSuggestions": [string],
  "tips": [string]
}`,
        },
        {
          role: 'user',
          content: `Target roles: ${profile.preferences?.targetRoles?.join(', ') || 'Software Engineering'}
Skills: ${profile.skills?.map((s) => s.name).join(', ')}
Experience: ${profile.experience?.map((e) => `${e.title} at ${e.company}`).join(', ')}
Projects: ${profile.projects?.map((p) => `${p.name}: ${p.description?.slice(0, 100)}`).join('; ')}
Education: ${profile.education?.map((e) => `${e.degree} in ${e.field}, ${e.institution}`).join('; ')}
Achievements: ${profile.achievements?.map((a) => a.title).join(', ')}
Summary: ${profile.summary || 'Not provided'}`,
        },
      ],
    });
    content = JSON.parse(response.choices[0].message.content);
  } catch (err) {
    logger.warn(`[LinkedIn] AI fallback triggered (${err.message})`);
    content = buildFallbackLinkedInContent(profile);
  }

  const suggestions = [
    { section: 'linkedin', field: 'headline', suggestedValue: content.headlines, reason: 'Optimised for recruiter visibility' },
    { section: 'linkedin', field: 'about', suggestedValue: content.about, reason: 'Optimised for keyword coverage' },
  ];

  for (const s of suggestions) {
    const existing = profile.aiSuggestions.find((a) => a.section === s.section && a.field === s.field);
    if (existing) {
      existing.suggestedValue = s.suggestedValue;
      existing.status = 'pending';
    } else {
      profile.aiSuggestions.push(s);
    }
  }

  await profile.save();
  logger.info(`[LinkedIn] Content generated for user ${userId}`);
  return content;
}

function buildFallbackLinkedInContent(profile) {
  const name = `${profile.firstName || ''} ${profile.lastName || ''}`.trim() || 'Software Engineer';
  const targetRole = profile.preferences?.targetRoles?.[0] || 'Full-Stack Software Engineer';
  const topSkills = (profile.skills || []).map((s) => s.name).filter(Boolean);
  const skillStack = topSkills.length ? topSkills.slice(0, 5).join(' · ') : 'React · Node.js · TypeScript · MongoDB';
  const latestExp = profile.experience?.[0];
  const edu = profile.education?.[0];
  const topProjects = (profile.projects || []).slice(0, 2);

  return {
    headlines: [
      `${targetRole} | ${skillStack} | Building Scalable Web Products`,
      `${latestExp ? `${latestExp.title} @ ${latestExp.company}` : targetRole} • Focused on ${topSkills.slice(0, 3).join(', ') || 'Modern Web & Cloud Systems'}`,
      `Product-Minded Engineer | ${skillStack} | Open to High-Impact Roles`,
    ],
    about: [
      `Hi, I'm ${name} — a ${targetRole.toLowerCase()} focused on shipping reliable, user-centric software.`,
      latestExp
        ? `Currently/most recently as ${latestExp.title} at ${latestExp.company}, I worked on production engineering workflows and cross-functional product delivery.`
        : `I specialize in end-to-end product engineering across frontend interfaces, resilient backend APIs, and database architecture.`,
      topSkills.length
        ? `Core Stack: ${topSkills.join(', ')}.`
        : `Core Stack: JavaScript, TypeScript, React, Node.js, MongoDB, REST APIs.`,
      topProjects.length
        ? `Selected Work:\n${topProjects.map((p) => `• ${p.name}${p.description ? ` — ${p.description.slice(0, 120)}` : ''}`).join('\n')}`
        : '',
      edu ? `Education: ${edu.degree || 'B.Tech'}${edu.field ? ` in ${edu.field}` : ''} — ${edu.institution || ''}.` : '',
      `Always open to connecting with engineering leaders, founders, and builders.`,
    ]
      .filter(Boolean)
      .join('\n\n'),
    skills: topSkills.length
      ? topSkills
      : ['JavaScript', 'TypeScript', 'React', 'Node.js', 'MongoDB', 'Express.js', 'REST APIs', 'Git', 'Docker', 'System Design'],
    featuredSuggestions: topProjects.length
      ? topProjects.map((p) => `Pin "${p.name}" with a live demo link and 2-line architecture summary`)
      : ['Pin your top GitHub repository with a live deployment link', 'Add your tailored PDF/DOCX resume to Featured'],
    tips: [
      'Use Headline #1 if you are actively applying — it puts your core stack in the first 80 characters for recruiter search.',
      'Add at least 10–15 verified skills in your LinkedIn Skills section to match ATS keyword filters.',
      'Turn on "Open to Work" for Bengaluru, India Remote, and Global Remote roles if applicable.',
    ],
  };
}
