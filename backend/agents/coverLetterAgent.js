import { Document, Packer, Paragraph, TextRun } from 'docx';
import CoverLetter from '../models/CoverLetter.js';
import CandidateProfile from '../models/CandidateProfile.js';
import Job from '../models/Job.js';
import { uploadToS3 } from '../integrations/storage/s3.service.js';
import { getOpenAI } from '../utils/openai.js';
import logger from '../utils/logger.js';

export async function generateCoverLetter(userId, jobId, options = {}) {
  const { tone = 'professional' } = options;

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

  let cl = await CoverLetter.findOne({ userId, jobId });
  if (!cl) {
    cl = await CoverLetter.create({
      userId, jobId,
      targetRole: job.title, targetCompany: job.company,
      tone, status: 'generating',
    });
  } else {
    cl.status = 'generating';
    cl.version += 1;
    await cl.save();
  }

  try {
    const content = await generateContent(profile, job, tone);

    const docBuffer = await buildDocx(profile, job, content);
    const docxKey = `documents/${userId}/cover-letters/${cl._id}/v${cl.version}.docx`;
    await uploadToS3(docxKey, docBuffer, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');

    cl.body = content.body;
    cl.subject = content.subject;
    cl.docxKey = docxKey;
    cl.status = 'ready';
    cl.generatedAt = new Date();
    cl.modelUsed = process.env.OPENAI_MODEL || 'gpt-4o';
    await cl.save();

    return cl;
  } catch (error) {
    cl.status = 'failed';
    await cl.save();
    throw error;
  }
}

async function generateContent(profile, job, tone) {
  try {
    const openai = getOpenAI();

    const response = await openai.chat.completions.create({
      model: process.env.OPENAI_MODEL || 'gpt-4o',
      temperature: 0.4,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content: `Write a ${tone} cover letter for the candidate.
Rules:
- Maximum 300 words
- Do not use generic AI phrases like "I am writing to express my interest"
- Reference specific projects or experiences from the profile
- Connect the candidate's actual skills to the job requirements
- Be specific about why this company appeals to the candidate
- Do not invent facts, metrics, or experiences
Return JSON: { "subject": string, "body": string }`,
        },
        {
          role: 'user',
          content: `Job: ${job.title} at ${job.company}
Location: ${job.location}
Key Requirements: ${job.requiredSkills?.slice(0, 10).join(', ')}
Description: ${job.description?.slice(0, 1000)}

Candidate:
Name: ${profile.firstName} ${profile.lastName}
Skills: ${profile.skills?.map((s) => s.name).join(', ')}
Key Projects: ${profile.projects?.map((p) => p.name).join(', ')}
Experience: ${profile.experience?.map((e) => `${e.title} at ${e.company}`).join(', ')}
Summary: ${profile.summary || ''}`,
        },
      ],
    });

    return JSON.parse(response.choices[0].message.content);
  } catch (err) {
    logger.warn(`[CoverLetterAgent] Falling back to structured template: ${err.message}`);
    const skillsList = (profile.skills || []).map((s) => s.name).filter(Boolean).slice(0, 5);
    const matchedSkills = (job.requiredSkills || []).slice(0, 4);
    const name = `${profile.firstName || 'Candidate'} ${profile.lastName || ''}`.trim();
    return {
      subject: `Application for ${job.title} — ${name}`,
      body: `Dear ${job.company} Hiring Team,\n\nYour opening for ${job.title} (${job.location || job.workMode || 'Open Location'}) aligns closely with my engineering background${skillsList.length ? ` in ${skillsList.join(', ')}` : ''}.\n\n${profile.experience?.[0] ? `Most recently as ${profile.experience[0].title} at ${profile.experience[0].company}, I delivered production systems and collaborated across cross-functional teams.` : 'I have built full-stack applications focused on reliability, clean architecture, and measurable user impact.'}${matchedSkills.length ? ` I am eager to bring hands-on experience with ${matchedSkills.join(', ')} to ${job.company}.` : ''}\n\nThank you for your time and consideration.\n\nBest regards,\n${name}`,
    };
  }
}

async function buildDocx(profile, job, content) {
  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            children: [new TextRun({ text: `${profile.firstName} ${profile.lastName}`, bold: true, size: 24 })],
            spacing: { after: 60 },
          }),
          new Paragraph({
            children: [new TextRun({ text: profile.email || '', size: 20 })],
            spacing: { after: 240 },
          }),
          new Paragraph({
            children: [new TextRun({ text: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }), size: 20 })],
            spacing: { after: 240 },
          }),
          new Paragraph({
            children: [new TextRun({ text: 'Hiring Manager', bold: true, size: 20 })],
            spacing: { after: 20 },
          }),
          new Paragraph({
            children: [new TextRun({ text: job.company, size: 20 })],
            spacing: { after: 240 },
          }),
          new Paragraph({
            children: [new TextRun({ text: `Re: ${job.title}`, bold: true, size: 20 })],
            spacing: { after: 240 },
          }),
          ...content.body.split('\n\n').map((para) =>
            new Paragraph({
              children: [new TextRun({ text: para, size: 20 })],
              spacing: { after: 160 },
            })
          ),
          new Paragraph({
            children: [new TextRun({ text: 'Sincerely,', size: 20 })],
            spacing: { before: 240, after: 60 },
          }),
          new Paragraph({
            children: [new TextRun({ text: `${profile.firstName} ${profile.lastName}`, bold: true, size: 20 })],
            spacing: { after: 20 },
          }),
        ],
      },
    ],
  });

  return Packer.toBuffer(doc);
}
