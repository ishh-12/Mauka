import pdfParse from 'pdf-parse';
import mammoth from 'mammoth';
import CandidateProfile from '../models/CandidateProfile.js';
import { downloadFromS3 } from '../integrations/storage/s3.service.js';
import { getOpenAI, hasRealOpenAIKey } from '../utils/openai.js';
import logger from '../utils/logger.js';

export async function parseResume(userId, fileKey, mimeType) {
  logger.info(`Starting resume parse for user ${userId}, file ${fileKey}`);

  try {
    const buffer = await downloadFromS3(fileKey);

    let rawText = '';
    if (mimeType === 'application/pdf') {
      const parsed = await pdfParse(buffer);
      rawText = parsed.text || '';
    } else {
      const result = await mammoth.extractRawText({ buffer });
      rawText = result.value || '';
    }

    if (!rawText || rawText.trim().length < 30) {
      throw new Error('Could not extract readable text from resume');
    }

    // Always persist rawText immediately so tailoring can use full resume content
    await CandidateProfile.findOneAndUpdate(
      { userId },
      { $set: { 'masterResume.rawText': rawText } },
      { upsert: true }
    );

    let extraction;
    if (hasRealOpenAIKey()) {
      try {
        extraction = await extractStructuredData(rawText);
        if (
          !extraction?.skills?.length &&
          !extraction?.experience?.length &&
          !extraction?.projects?.length
        ) {
          extraction = extractStructuredDataDeterministic(rawText);
        }
      } catch (aiErr) {
        logger.warn(`AI resume parse unavailable (${aiErr.message}), using deterministic parser`);
        extraction = extractStructuredDataDeterministic(rawText);
      }
    } else {
      extraction = extractStructuredDataDeterministic(rawText);
    }

    await updateProfileFromExtraction(userId, extraction);

    await CandidateProfile.findOneAndUpdate(
      { userId },
      {
        $set: {
          'masterResume.parseStatus': 'completed',
          'masterResume.parsedAt': new Date(),
          'masterResume.parseError': '',
        },
      }
    );

    logger.info(`Resume parse completed for user ${userId}`);
    return extraction;
  } catch (error) {
    await CandidateProfile.findOneAndUpdate(
      { userId },
      {
        $set: {
          'masterResume.parseStatus': 'failed',
          'masterResume.parseError': error.message,
        },
      }
    );
    logger.error(`Resume parse failed for user ${userId}:`, error.message);
    throw error;
  }
}

async function extractStructuredData(rawText) {
  const openai = getOpenAI();
  const response = await openai.chat.completions.create({
    model: process.env.OPENAI_MODEL || 'gpt-4o',
    temperature: 0.1,
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'system',
        content: `You are a professional resume parser. Extract structured information from the resume text below.
Return a JSON object with ONLY information that is explicitly present in the resume — do NOT invent or assume anything.
Mark every extracted field with source: "resume".

Return this exact structure:
{
  "firstName": string,
  "lastName": string,
  "email": string,
  "phone": string,
  "location": string,
  "summary": string,
  "headline": string,
  "linkedinUrl": string,
  "githubUrl": string,
  "portfolioUrl": string,
  "education": [{ "institution", "degree", "field", "graduationYear", "gpa", "achievements": [] }],
  "experience": [{ "company", "title", "type", "location", "startDate", "endDate", "isCurrent", "description", "achievements": [], "skills": [] }],
  "projects": [{ "name", "description", "techStack": [], "url", "githubUrl", "highlights": [] }],
  "skills": [{ "name", "category", "proficiency" }],
  "achievements": [{ "title", "description", "date" }],
  "certifications": [{ "name", "issuer", "issueDate", "credentialId" }],
  "leadership": [{ "role", "organisation", "description" }]
}`,
      },
      {
        role: 'user',
        content: rawText.slice(0, 12000),
      },
    ],
  });

  return JSON.parse(response.choices[0].message.content);
}

const SECTION_PATTERNS = [
  { key: 'summary', regex: /^(professional\s+summary|summary|profile|objective|about\s+me|career\s+objective)\b[:\s]*$/i },
  { key: 'skills', regex: /^(technical\s+skills|skills|core\s+competencies|technologies|tech\s+stack|tools\s*&?\s*technologies)\b[:\s]*$/i },
  { key: 'experience', regex: /^(work\s+experience|professional\s+experience|experience|employment(\s+history)?|internships?)\b[:\s]*$/i },
  { key: 'projects', regex: /^(projects|academic\s+projects|personal\s+projects|key\s+projects|selected\s+projects)\b[:\s]*$/i },
  { key: 'education', regex: /^(education|academic\s+background|academics|qualifications)\b[:\s]*$/i },
  { key: 'certifications', regex: /^(certifications?|licenses?\s*&?\s*certifications?|courses)\b[:\s]*$/i },
  { key: 'achievements', regex: /^(achievements?|awards?|honors?|accomplishments?)\b[:\s]*$/i },
  { key: 'leadership', regex: /^(leadership|extracurricular(\s+activities)?|activities|volunteering)\b[:\s]*$/i },
];

export function extractStructuredDataDeterministic(rawText) {
  const lines = rawText
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const emailMatch = rawText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = rawText.match(/(?:\+?\d{1,3}[\s-]?)?(?:\(?\d{3,5}\)?[\s-]?)?\d{3,5}[\s-]?\d{4,5}/);
  const linkedinMatch = rawText.match(/https?:\/\/(?:www\.)?linkedin\.com\/in\/[^\s|,;)]+/i);
  const githubMatch = rawText.match(/https?:\/\/(?:www\.)?github\.com\/[^\s|,;)]+/i);

  // Split into sections
  const sections = { header: [] };
  let currentSection = 'header';
  for (const line of lines) {
    const cleanHeader = line.replace(/[:\-_]+$/, '').trim();
    const matched = SECTION_PATTERNS.find((p) => p.regex.test(cleanHeader));
    if (matched) {
      currentSection = matched.key;
      if (!sections[currentSection]) sections[currentSection] = [];
      continue;
    }
    if (!sections[currentSection]) sections[currentSection] = [];
    sections[currentSection].push(line);
  }

  // Name from first non-contact line
  let firstName = '';
  let lastName = '';
  const firstLine = (sections.header || [])[0] || '';
  if (firstLine && !firstLine.includes('@') && firstLine.split(/\s+/).length <= 5) {
    const parts = firstLine.replace(/[^a-zA-Z\s.-]/g, '').trim().split(/\s+/);
    firstName = parts[0] || '';
    lastName = parts.slice(1).join(' ');
  }

  // Summary
  const summary = (sections.summary || []).join(' ').trim();

  // Skills
  const skills = [];
  const seenSkills = new Set();
  for (const line of sections.skills || []) {
    const cleaned = line.replace(/^[•\-*▪◦]+\s*/, '');
    const withoutLabel = cleaned.includes(':') ? cleaned.split(':').slice(1).join(':') : cleaned;
    const tokens = withoutLabel
      .split(/[,|•;/]+/)
      .map((t) => t.trim())
      .filter((t) => t.length >= 2 && t.length <= 40);
    for (const token of tokens) {
      const key = token.toLowerCase();
      if (!seenSkills.has(key)) {
        seenSkills.add(key);
        skills.push({ name: token, category: 'other', proficiency: 'intermediate' });
      }
    }
  }

  // Experience
  const experience = parseExperienceSection(sections.experience || []);

  // Projects
  const projects = parseProjectsSection(sections.projects || []);

  // Education
  const education = parseEducationSection(sections.education || []);

  // Certifications
  const certifications = (sections.certifications || []).map((line) => ({
    name: line.replace(/^[•\-*▪◦]+\s*/, ''),
  }));

  // Achievements
  const achievements = (sections.achievements || []).map((line) => ({
    title: line.replace(/^[•\-*▪◦]+\s*/, ''),
  }));

  // Leadership
  const leadership = (sections.leadership || []).map((line) => ({
    role: line.replace(/^[•\-*▪◦]+\s*/, ''),
  }));

  return {
    firstName,
    lastName,
    email: emailMatch ? emailMatch[0] : '',
    phone: phoneMatch ? phoneMatch[0].trim() : '',
    location: '',
    summary,
    headline: '',
    linkedinUrl: linkedinMatch ? linkedinMatch[0] : '',
    githubUrl: githubMatch ? githubMatch[0] : '',
    portfolioUrl: '',
    education,
    experience,
    projects,
    skills,
    achievements,
    certifications,
    leadership,
  };
}

function isBullet(line) {
  return /^[•\-*▪◦●]/.test(line);
}

function cleanBullet(line) {
  return line.replace(/^[•\-*▪◦●]+\s*/, '').trim();
}

function parseExperienceSection(lines) {
  const entries = [];
  let current = null;

  for (const line of lines) {
    if (isBullet(line)) {
      if (!current) {
        current = { title: 'Experience', company: '', type: 'full-time', achievements: [] };
      }
      current.achievements.push(cleanBullet(line));
    } else if (line.includes('—') || line.includes('|') || line.includes(' at ') || /\b(20\d{2}|19\d{2}|present)\b/i.test(line)) {
      if (current && (current.title || current.achievements.length)) entries.push(current);
      const parts = line.split(/\s*[|—–]\s*/);
      current = {
        title: parts[0]?.trim() || line,
        company: parts[1]?.trim() || '',
        location: parts[2]?.trim() || '',
        type: /intern/i.test(line) ? 'internship' : 'full-time',
        isCurrent: /present/i.test(line),
        achievements: [],
      };
    } else if (!current) {
      current = { title: line, company: '', type: 'full-time', achievements: [] };
    } else if (current.achievements.length === 0 && !current.company) {
      current.company = line;
    } else if (current.achievements.length === 0) {
      current.description = current.description ? `${current.description} ${line}` : line;
    } else {
      entries.push(current);
      current = { title: line, company: '', type: 'full-time', achievements: [] };
    }
  }
  if (current && (current.title || current.achievements.length)) entries.push(current);
  return entries;
}

function parseProjectsSection(lines) {
  const entries = [];
  let current = null;

  for (const line of lines) {
    if (isBullet(line)) {
      if (!current) current = { name: 'Project', techStack: [], highlights: [] };
      current.highlights.push(cleanBullet(line));
    } else {
      const hasDivider = line.includes('|') || line.includes('—') || line.includes(':');
      if (!current || current.highlights.length > 0 || hasDivider) {
        if (current) entries.push(current);
        const [rawName, rawTech] = line.split(/\s*[|—]\s*/);
        const techStack = rawTech
          ? rawTech.split(/[,/]+/).map((t) => t.trim()).filter(Boolean)
          : [];
        current = {
          name: rawName?.trim() || line,
          techStack,
          highlights: [],
        };
      } else {
        current.description = current.description ? `${current.description} ${line}` : line;
      }
    }
  }
  if (current) entries.push(current);
  return entries;
}

function parseEducationSection(lines) {
  if (!lines.length) return [];
  const entries = [];
  for (const line of lines) {
    const yearMatch = line.match(/\b(20\d{2}|19\d{2})\b/);
    const gpaMatch = line.match(/(?:CGPA|GPA)[:\s]*([0-9.]+(?:\s*\/\s*[0-9.]+)?)/i);
    const parts = line.split(/\s*[|—–]\s*/);
    if (parts.length >= 2 || yearMatch) {
      entries.push({
        degree: parts[0]?.trim() || line,
        field: '',
        institution: parts[1]?.trim() || '',
        graduationYear: yearMatch ? Number(yearMatch[1]) : undefined,
        gpa: gpaMatch ? gpaMatch[1] : undefined,
      });
    } else if (entries.length > 0 && !entries[entries.length - 1].institution) {
      entries[entries.length - 1].institution = line;
    } else {
      entries.push({ degree: line, field: '', institution: '' });
    }
  }
  return entries;
}

async function updateProfileFromExtraction(userId, data) {
  const profile = await CandidateProfile.findOne({ userId });
  if (!profile) return;

  const stringFields = [
    'firstName', 'lastName', 'email', 'phone', 'location',
    'summary', 'headline', 'linkedinUrl', 'githubUrl', 'portfolioUrl',
  ];

  for (const field of stringFields) {
    if (data[field] && !profile[field]) {
      profile[field] = data[field];
    }
  }

  const arrayFields = ['education', 'experience', 'projects', 'skills', 'achievements', 'certifications', 'leadership'];
  for (const field of arrayFields) {
    if (Array.isArray(data[field]) && data[field].length > 0) {
      const withMeta = data[field].map((item) => ({
        ...item,
        source: 'resume',
        isVerified: false,
      }));
      const userEntered = (profile[field] || []).filter((item) => item.source === 'user');
      if (field === 'skills') {
        const existingNames = new Set(userEntered.map((s) => (s.name || '').toLowerCase()));
        const merged = [...userEntered, ...withMeta.filter((s) => !existingNames.has((s.name || '').toLowerCase()))];
        profile[field] = merged;
      } else if (userEntered.length === 0) {
        // Replace previous resume-parsed entries cleanly on new upload
        profile[field] = withMeta;
      } else {
        profile[field] = [...userEntered, ...withMeta];
      }
    }
  }

  profile.calculateCompleteness();
  await profile.save();
}
