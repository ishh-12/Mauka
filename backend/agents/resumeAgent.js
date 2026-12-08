import { Document, Packer, Paragraph, TextRun, AlignmentType, BorderStyle } from 'docx';
import Resume from '../models/Resume.js';
import CandidateProfile from '../models/CandidateProfile.js';
import Job from '../models/Job.js';
import { uploadToS3 } from '../integrations/storage/s3.service.js';
import { getOpenAI, hasRealOpenAIKey } from '../utils/openai.js';
import logger from '../utils/logger.js';

export async function generateTailoredResume(userId, jobId, options = {}) {
  logger.info(`[ResumeAgent] Generating resume for user=${userId} job=${jobId}`);

  let [profile, job] = await Promise.all([
    CandidateProfile.findOne({ userId }),
    Job.findById(jobId),
  ]);

  if (!job) throw new Error('Job not found');
  if (!profile) {
    const { default: User } = await import('../models/User.js');
    const user = await User.findById(userId);
    profile = await CandidateProfile.create({
      userId,
      firstName: user?.firstName || 'Candidate',
      lastName: user?.lastName || '',
      email: user?.email || '',
    });
  }

  // If the user uploaded a master resume earlier that wasn't parsed yet (e.g. due to prior queue/API failure), parse it now
  if (
    profile.masterResume?.fileKey &&
    (!profile.masterResume?.rawText ||
      (profile.skills?.length === 0 && profile.experience?.length === 0 && profile.projects?.length === 0))
  ) {
    try {
      const { parseResume } = await import('../services/resumeParser.service.js');
      await parseResume(userId, profile.masterResume.fileKey, profile.masterResume.mimeType);
      profile = await CandidateProfile.findOne({ userId });
    } catch (parseErr) {
      logger.warn(`[ResumeAgent] On-demand master resume parse skipped: ${parseErr.message}`);
    }
  }

  let resume = await Resume.findOne({ userId, jobId });
  if (!resume) {
    resume = await Resume.create({
      userId,
      jobId,
      type: 'tailored',
      targetRole: job.title,
      targetCompany: job.company,
      status: 'generating',
      currentVersion: 1,
    });
  } else {
    resume.status = 'generating';
    resume.targetRole = job.title;
    resume.targetCompany = job.company;
    resume.currentVersion += 1;
    await resume.save();
  }

  try {
    const optimised = await optimiseContent(profile, job);
    const structuredPreview = buildStructuredPreview(profile, job, optimised);
    const docBuffer = await buildDocx(profile, job, optimised, structuredPreview);

    const docxKey = `documents/${userId}/resumes/${resume._id}/v${resume.currentVersion}.docx`;
    await uploadToS3(
      docxKey,
      docBuffer,
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );

    resume.versions.push({
      version: resume.currentVersion,
      docxKey,
      generatedAt: new Date(),
      modelUsed: optimised._modelUsed || process.env.OPENAI_MODEL || 'gpt-4o',
      changesSummary: (structuredPreview.tailoringNotes || []).join(' | '),
    });
    resume.summaryVariant = structuredPreview.summary || '';
    resume.emphasisedSkills = structuredPreview.relevantSkills || [];
    resume.previewContent = structuredPreview;
    resume.status = 'ready';
    await resume.save();

    logger.info(`[ResumeAgent] Resume generated: ${docxKey}`);
    return resume;
  } catch (error) {
    resume.status = 'failed';
    resume.generationError = error.message;
    await resume.save();
    throw error;
  }
}

async function optimiseContent(profile, job) {
  if (!hasRealOpenAIKey()) {
    return buildDeterministicTailoring(profile, job);
  }
  try {
    const openai = getOpenAI();
    const response = await openai.chat.completions.create({
      model: process.env.OPENAI_MODEL || 'gpt-4o',
      temperature: 0.3,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content: `You are an expert ATS resume writer. Optimise the candidate's uploaded resume for this specific job.
Rules:
- Use ALL relevant facts from the candidate's profile and uploaded rawText — never invent employers, degrees, or fake metrics
- Rewrite the Professional Summary specifically targeting the company and role
- Reorder skills so job-relevant skills appear first
- Rewrite experience and project bullet points using strong action verbs and relevant ATS keywords from the job description
- Include a "tailoringNotes" array explaining the exact changes made for this company/role
Return JSON: {
  "summary": string,
  "experienceBullets": { "companyTitle": [string] },
  "projectHighlights": { "projectName": [string] },
  "relevantSkills": [string],
  "keywordsUsed": [string],
  "tailoringNotes": [string]
}`,
        },
        {
          role: 'user',
          content: `Job: ${job.title} at ${job.company}
Job Requirements: ${(job.requiredSkills || []).join(', ')}
Preferred Skills: ${(job.preferredSkills || []).join(', ')}
Job Description: ${(job.description || '').slice(0, 2200)}

Candidate Profile:
${JSON.stringify(
  {
    summary: profile.summary,
    experience: profile.experience,
    projects: profile.projects,
    skills: profile.skills,
    education: profile.education,
    certifications: profile.certifications,
    achievements: profile.achievements,
  },
  null,
  2
).slice(0, 4000)}

Uploaded Master Resume Text:
${(profile.masterResume?.rawText || '').slice(0, 3500)}`,
        },
      ],
    });

    const parsed = JSON.parse(response.choices[0].message.content);
    parsed._modelUsed = process.env.OPENAI_MODEL || 'gpt-4o';
    return parsed;
  } catch (err) {
    logger.warn(`[ResumeAgent] Using deterministic ATS tailoring fallback: ${err.message}`);
    return buildDeterministicTailoring(profile, job);
  }
}

function buildDeterministicTailoring(profile, job) {
  const profileSkills = (profile.skills || []).map((s) => s.name).filter(Boolean);
  const jobSkills = [...(job.requiredSkills || []), ...(job.preferredSkills || [])].filter(Boolean);
  const jobSkillsLower = new Set(jobSkills.map((s) => s.toLowerCase()));

  // Prioritise matched skills first, then remaining candidate skills
  const matchedSkills = profileSkills.filter((s) => jobSkillsLower.has(s.toLowerCase()));
  const otherSkills = profileSkills.filter((s) => !jobSkillsLower.has(s.toLowerCase()));
  const relevantSkills = [...new Set([...matchedSkills, ...otherSkills])].slice(0, 18);

  // Extract ATS keywords from job skills + job description terms present in candidate profile/rawText
  const rawLower = (profile.masterResume?.rawText || '').toLowerCase();
  const matchedFromRaw = jobSkills.filter(
    (s) => rawLower.includes(s.toLowerCase()) || matchedSkills.some((m) => m.toLowerCase() === s.toLowerCase())
  );
  const keywordsUsed = [...new Set([...matchedFromRaw, ...jobSkills])].slice(0, 10);

  // Build rich tailored summary
  const topEdu = profile.education?.[0];
  const eduPhrase = topEdu?.degree
    ? `${topEdu.degree}${topEdu.field ? ` in ${topEdu.field}` : ''}${topEdu.institution ? ` candidate at ${topEdu.institution}` : ''}`
    : 'Software Engineer';

  const topSkillsPhrase = relevantSkills.slice(0, 5).join(', ');
  const targetRolePhrase = `${job.title} at ${job.company}`;

  let summary = '';
  if (profile.summary && profile.summary.length > 40) {
    summary = `${profile.summary.replace(/\.\s*$/, '')}. Tailoring expertise in ${
      topSkillsPhrase || jobSkills.slice(0, 4).join(', ') || 'modern full-stack engineering'
    } to drive impact as ${targetRolePhrase}.`;
  } else {
    const expCount = profile.experience?.length || 0;
    const projCount = profile.projects?.length || 0;
    const backgroundBits = [];
    if (expCount > 0) backgroundBits.push(`${expCount} industry role${expCount > 1 ? 's' : ''}`);
    if (projCount > 0) backgroundBits.push(`${projCount} production-grade project${projCount > 1 ? 's' : ''}`);
    const bgPhrase = backgroundBits.length ? ` with hands-on delivery across ${backgroundBits.join(' and ')}` : '';
    summary = `${eduPhrase}${bgPhrase}, targeting ${targetRolePhrase}. Proficient in ${
      topSkillsPhrase || jobSkills.slice(0, 4).join(', ') || 'software architecture and problem solving'
    }, focused on building scalable, maintainable systems aligned with ${job.company}'s engineering standards.`;
  }

  // Tailor experience bullets
  const experienceBullets = {};
  for (const exp of profile.experience || []) {
    const key = `${exp.title || 'Role'} ${exp.company || ''}`.trim();
    const rawBullets = exp.achievements?.length
      ? exp.achievements
      : exp.description
        ? exp.description.split(/[.\n]+/).map((s) => s.trim()).filter((s) => s.length > 10)
        : [];

    experienceBullets[key] = rawBullets.map((bullet, idx) =>
      tailorBulletForJob(bullet, job, matchedSkills, idx === 0)
    );
  }

  // Tailor project highlights
  const projectHighlights = {};
  for (const proj of profile.projects || []) {
    const rawHighlights = proj.highlights?.length
      ? proj.highlights
      : proj.description
        ? proj.description.split(/[.\n]+/).map((s) => s.trim()).filter((s) => s.length > 10)
        : [];

    projectHighlights[proj.name] = rawHighlights.map((h, idx) =>
      tailorBulletForJob(h, job, matchedSkills, idx === 0)
    );
  }

  const tailoringNotes = [
    `Tailored Professional Summary specifically for ${job.title} at ${job.company}`,
    matchedSkills.length
      ? `Prioritised ${matchedSkills.length} matching skills first: ${matchedSkills.slice(0, 6).join(', ')}`
      : `Aligned skills ordering with ${job.company} role requirements`,
    Object.keys(experienceBullets).length || Object.keys(projectHighlights).length
      ? `Reframed experience & project bullets with ATS action verbs and ${job.company} domain keywords`
      : 'Structured education and core competencies into single-column ATS format',
  ];

  return {
    summary,
    experienceBullets,
    projectHighlights,
    relevantSkills,
    keywordsUsed,
    tailoringNotes,
    _modelUsed: 'ats-deterministic-tailor-v2',
  };
}

function tailorBulletForJob(bullet, job, matchedSkills, emphasiseRole = false) {
  let clean = bullet.replace(/^[•\-*▪◦]+\s*/, '').trim();
  if (!clean) return '';

  // Ensure strong action-verb start
  if (/^(worked on|helped with|did|made|responsible for)\b/i.test(clean)) {
    clean = clean
      .replace(/^worked on\b/i, 'Engineered')
      .replace(/^helped with\b/i, 'Collaborated to deliver')
      .replace(/^did\b/i, 'Executed')
      .replace(/^made\b/i, 'Built')
      .replace(/^responsible for\b/i, 'Owned and delivered');
  }

  // Capitalise first letter
  clean = clean.charAt(0).toUpperCase() + clean.slice(1);
  if (!/[.!?]$/.test(clean)) clean += '.';

  if (emphasiseRole && matchedSkills.length > 0) {
    const hasMatchedKeyword = matchedSkills.some((s) => clean.toLowerCase().includes(s.toLowerCase()));
    if (!hasMatchedKeyword && job.requiredSkills?.length) {
      clean = `${clean.slice(0, -1)}, applying practices relevant to ${job.title}.`;
    }
  }
  return clean;
}

function buildStructuredPreview(profile, job, optimised) {
  const name = `${profile.firstName || ''} ${profile.lastName || ''}`.trim() || 'Candidate';
  const contactLine = [profile.email, profile.phone, profile.location].filter(Boolean).join('  |  ');
  const linksLine = [profile.linkedinUrl, profile.githubUrl, profile.portfolioUrl].filter(Boolean).join('  |  ');

  const experience = (profile.experience || []).map((exp) => {
    const key = `${exp.title || 'Role'} ${exp.company || ''}`.trim();
    const bullets =
      optimised.experienceBullets?.[key]?.length
        ? optimised.experienceBullets[key]
        : exp.achievements?.length
          ? exp.achievements
          : exp.description
            ? [exp.description]
            : [];
    return {
      title: exp.title || '',
      company: exp.company || '',
      location: exp.location || '',
      dateRange: formatDateRange(exp.startDate, exp.endDate, exp.isCurrent),
      bullets,
    };
  });

  const projects = (profile.projects || []).map((proj) => {
    const bullets =
      optimised.projectHighlights?.[proj.name]?.length
        ? optimised.projectHighlights[proj.name]
        : proj.highlights?.length
          ? proj.highlights
          : proj.description
            ? [proj.description]
            : [];
    return {
      name: proj.name || '',
      techStack: proj.techStack || [],
      bullets,
    };
  });

  const education = (profile.education || []).map((edu) => ({
    degree: [edu.degree, edu.field].filter(Boolean).join(' in '),
    institution: edu.institution || '',
    graduationYear: edu.graduationYear,
    gpa: edu.gpa || '',
  }));

  const certifications = (profile.certifications || [])
    .map((c) => [c.name, c.issuer].filter(Boolean).join(' — '))
    .filter(Boolean);

  const achievements = (profile.achievements || [])
    .map((a) => [a.title, a.description].filter(Boolean).join(': '))
    .filter(Boolean);

  const relevantSkills =
    optimised.relevantSkills?.length
      ? optimised.relevantSkills
      : (profile.skills || []).map((s) => s.name).filter(Boolean);

  return {
    header: { name, contactLine, linksLine },
    summary: optimised.summary || profile.summary || '',
    relevantSkills,
    keywordsUsed: optimised.keywordsUsed || [],
    experienceHighlights: experience.flatMap((e) => e.bullets.map((b) => `${e.title || e.company}: ${b}`)),
    projectHighlights: projects.flatMap((p) => p.bullets.map((b) => `${p.name}: ${b}`)),
    experience,
    projects,
    education,
    certifications,
    achievements,
    tailoringNotes: optimised.tailoringNotes || [
      `Tailored for ${job.title} at ${job.company}`,
    ],
  };
}

async function buildDocx(profile, job, optimised, preview) {
  const { name, contactLine, linksLine } = preview.header;

  const doc = new Document({
    styles: {
      default: { document: { run: { font: 'Calibri', size: 21, color: '111827' } } },
    },
    sections: [
      {
        properties: { page: { margin: { top: 680, right: 720, bottom: 680, left: 720 } } },
        children: [
          new Paragraph({
            children: [new TextRun({ text: name, bold: true, size: 34, font: 'Calibri', color: '090B0E' })],
            alignment: AlignmentType.CENTER,
            spacing: { after: 60 },
          }),
          ...(contactLine
            ? [
                new Paragraph({
                  children: [new TextRun({ text: contactLine, size: 19, color: '374151' })],
                  alignment: AlignmentType.CENTER,
                  spacing: { after: 40 },
                }),
              ]
            : []),
          ...(linksLine
            ? [
                new Paragraph({
                  children: [new TextRun({ text: linksLine, size: 18, color: '2563EB' })],
                  alignment: AlignmentType.CENTER,
                  spacing: { after: 180 },
                }),
              ]
            : []),

          sectionHeading('PROFESSIONAL SUMMARY'),
          new Paragraph({
            children: [new TextRun({ text: preview.summary || '', size: 20 })],
            spacing: { after: 140 },
          }),

          ...(preview.relevantSkills?.length
            ? [
                sectionHeading('TECHNICAL SKILLS'),
                new Paragraph({
                  children: [new TextRun({ text: preview.relevantSkills.join('  •  '), size: 20 })],
                  spacing: { after: 140 },
                }),
              ]
            : []),

          ...(preview.experience?.length
            ? [
                sectionHeading('EXPERIENCE'),
                ...preview.experience.flatMap((exp) => [
                  new Paragraph({
                    children: [
                      new TextRun({ text: exp.title, bold: true, size: 21 }),
                      ...(exp.company ? [new TextRun({ text: `  —  ${exp.company}`, size: 21 })] : []),
                      ...(exp.location ? [new TextRun({ text: ` (${exp.location})`, size: 19, color: '4B5563' })] : []),
                      ...(exp.dateRange ? [new TextRun({ text: `  |  ${exp.dateRange}`, size: 19, color: '4B5563' })] : []),
                    ],
                    spacing: { before: 100, after: 40 },
                  }),
                  ...exp.bullets.map(
                    (b) =>
                      new Paragraph({
                        children: [new TextRun({ text: `• ${b}`, size: 20 })],
                        indent: { left: 240 },
                        spacing: { after: 40 },
                      })
                  ),
                ]),
              ]
            : []),

          ...(preview.projects?.length
            ? [
                sectionHeading('PROJECTS'),
                ...preview.projects.flatMap((proj) => [
                  new Paragraph({
                    children: [
                      new TextRun({ text: proj.name, bold: true, size: 21 }),
                      ...(proj.techStack?.length
                        ? [new TextRun({ text: `  |  ${proj.techStack.join(', ')}`, size: 19, color: '2563EB' })]
                        : []),
                    ],
                    spacing: { before: 100, after: 40 },
                  }),
                  ...proj.bullets.map(
                    (h) =>
                      new Paragraph({
                        children: [new TextRun({ text: `• ${h}`, size: 20 })],
                        indent: { left: 240 },
                        spacing: { after: 40 },
                      })
                  ),
                ]),
              ]
            : []),

          ...(preview.education?.length
            ? [
                sectionHeading('EDUCATION'),
                ...preview.education.map(
                  (edu) =>
                    new Paragraph({
                      children: [
                        new TextRun({ text: edu.degree || 'Degree', bold: true, size: 21 }),
                        ...(edu.institution ? [new TextRun({ text: `  —  ${edu.institution}`, size: 21 })] : []),
                        ...(edu.graduationYear
                          ? [new TextRun({ text: `  |  ${edu.graduationYear}`, size: 19, color: '4B5563' })]
                          : []),
                        ...(edu.gpa ? [new TextRun({ text: `  |  GPA: ${edu.gpa}`, size: 19, color: '4B5563' })] : []),
                      ],
                      spacing: { before: 80, after: 60 },
                    })
                ),
              ]
            : []),

          ...(preview.certifications?.length
            ? [
                sectionHeading('CERTIFICATIONS'),
                ...preview.certifications.map(
                  (c) =>
                    new Paragraph({
                      children: [new TextRun({ text: `• ${c}`, size: 20 })],
                      indent: { left: 200 },
                      spacing: { after: 40 },
                    })
                ),
              ]
            : []),

          ...(preview.achievements?.length
            ? [
                sectionHeading('ACHIEVEMENTS'),
                ...preview.achievements.map(
                  (a) =>
                    new Paragraph({
                      children: [new TextRun({ text: `• ${a}`, size: 20 })],
                      indent: { left: 200 },
                      spacing: { after: 40 },
                    })
                ),
              ]
            : []),
        ],
      },
    ],
  });

  return Packer.toBuffer(doc);
}

function sectionHeading(text) {
  return new Paragraph({
    children: [new TextRun({ text, bold: true, size: 22, color: '090B0E' })],
    border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '2563EB' } },
    spacing: { before: 200, after: 100 },
  });
}

function formatDateRange(start, end, isCurrent) {
  const fmt = (d) =>
    d ? new Date(d).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : '';
  const startStr = fmt(start);
  const endStr = isCurrent ? 'Present' : fmt(end);
  if (!startStr && !endStr) return '';
  if (!startStr) return endStr;
  return `${startStr} – ${endStr || 'Present'}`;
}
