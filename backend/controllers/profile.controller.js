import CandidateProfile from '../models/CandidateProfile.js';
import { sendSuccess } from '../utils/response.js';
import { createError } from '../utils/errors.js';
import { parseResume } from '../services/resumeParser.service.js';
import { uploadToS3, getSignedUrl } from '../integrations/storage/s3.service.js';
import logger from '../utils/logger.js';

// GET /api/profile
export async function getProfile(req, res, next) {
  try {
    let profile = await CandidateProfile.findOne({ userId: req.userId });
    if (!profile) {
      profile = await CandidateProfile.create({ userId: req.userId });
    }
    profile.calculateCompleteness();
    await profile.save();
    sendSuccess(res, { profile });
  } catch (error) {
    next(error);
  }
}

// PATCH /api/profile
export async function updateProfile(req, res, next) {
  try {
    const allowedFields = [
      'firstName', 'lastName', 'phone', 'location', 'country',
      'summary', 'headline', 'linkedinUrl', 'githubUrl',
      'portfolioUrl', 'websiteUrl',
    ];

    const updates = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    }

    const profile = await CandidateProfile.findOneAndUpdate(
      { userId: req.userId },
      { $set: updates },
      { new: true, upsert: true }
    );

    profile.calculateCompleteness();
    await profile.save();

    sendSuccess(res, { profile }, 'Profile updated');
  } catch (error) {
    next(error);
  }
}

// PATCH /api/profile/preferences
export async function updatePreferences(req, res, next) {
  try {
    const profile = await CandidateProfile.findOneAndUpdate(
      { userId: req.userId },
      { $set: { preferences: req.body } },
      { new: true, upsert: true }
    );

    // Mark onboarding as complete on first preferences save
    const { default: User } = await import('../models/User.js');
    await User.findByIdAndUpdate(req.userId, { onboardingCompleted: true });

    sendSuccess(res, { preferences: profile.preferences }, 'Preferences updated');
  } catch (error) {
    next(error);
  }
}

// POST /api/profile/education
export async function addEducation(req, res, next) {
  try {
    const edu = req.body;
    // Skip empty entries that arrive from onboarding with no data filled in
    if (!edu.institution && !edu.degree && !edu.field) {
      return sendSuccess(res, {}, 'No education data provided — skipped', 200);
    }
    const profile = await CandidateProfile.findOneAndUpdate(
      { userId: req.userId },
      { $push: { education: { ...edu, source: 'user', isVerified: true } } },
      { new: true, upsert: true }
    );
    sendSuccess(res, { education: profile.education }, 'Education added', 201);
  } catch (error) {
    next(error);
  }
}

// PUT /api/profile/education/:id
export async function updateEducation(req, res, next) {
  try {
    const profile = await CandidateProfile.findOne({ userId: req.userId });
    if (!profile) return next(createError(404, 'Profile not found'));
    const edu = profile.education.id(req.params.id);
    if (!edu) return next(createError(404, 'Education record not found'));
    Object.assign(edu, req.body);
    await profile.save();
    sendSuccess(res, { education: profile.education });
  } catch (error) {
    next(error);
  }
}

// DELETE /api/profile/education/:id
export async function deleteEducation(req, res, next) {
  try {
    await CandidateProfile.findOneAndUpdate(
      { userId: req.userId },
      { $pull: { education: { _id: req.params.id } } }
    );
    sendSuccess(res, {}, 'Education removed');
  } catch (error) {
    next(error);
  }
}

// POST /api/profile/experience
export async function addExperience(req, res, next) {
  try {
    const exp = req.body;
    if (!exp.company && !exp.title) {
      return sendSuccess(res, {}, 'No experience data provided — skipped', 200);
    }
    const profile = await CandidateProfile.findOneAndUpdate(
      { userId: req.userId },
      { $push: { experience: { ...exp, source: 'user', isVerified: true } } },
      { new: true, upsert: true }
    );
    sendSuccess(res, { experience: profile.experience }, 'Experience added', 201);
  } catch (error) {
    next(error);
  }
}

// PUT /api/profile/experience/:id
export async function updateExperience(req, res, next) {
  try {
    const profile = await CandidateProfile.findOne({ userId: req.userId });
    if (!profile) return next(createError(404, 'Profile not found'));
    const exp = profile.experience.id(req.params.id);
    if (!exp) return next(createError(404, 'Experience record not found'));
    Object.assign(exp, req.body);
    await profile.save();
    sendSuccess(res, { experience: profile.experience });
  } catch (error) {
    next(error);
  }
}

// DELETE /api/profile/experience/:id
export async function deleteExperience(req, res, next) {
  try {
    await CandidateProfile.findOneAndUpdate(
      { userId: req.userId },
      { $pull: { experience: { _id: req.params.id } } }
    );
    sendSuccess(res, {}, 'Experience removed');
  } catch (error) {
    next(error);
  }
}

// POST /api/profile/projects
export async function addProject(req, res, next) {
  try {
    const proj = req.body;
    if (!proj.name) {
      return sendSuccess(res, {}, 'No project name provided — skipped', 200);
    }
    const profile = await CandidateProfile.findOneAndUpdate(
      { userId: req.userId },
      { $push: { projects: { ...proj, source: 'user', isVerified: true } } },
      { new: true, upsert: true }
    );
    sendSuccess(res, { projects: profile.projects }, 'Project added', 201);
  } catch (error) {
    next(error);
  }
}

// PUT /api/profile/projects/:id
export async function updateProject(req, res, next) {
  try {
    const profile = await CandidateProfile.findOne({ userId: req.userId });
    if (!profile) return next(createError(404, 'Profile not found'));
    const proj = profile.projects.id(req.params.id);
    if (!proj) return next(createError(404, 'Project not found'));
    Object.assign(proj, req.body);
    await profile.save();
    sendSuccess(res, { projects: profile.projects });
  } catch (error) {
    next(error);
  }
}

// DELETE /api/profile/projects/:id
export async function deleteProject(req, res, next) {
  try {
    await CandidateProfile.findOneAndUpdate(
      { userId: req.userId },
      { $pull: { projects: { _id: req.params.id } } }
    );
    sendSuccess(res, {}, 'Project removed');
  } catch (error) {
    next(error);
  }
}

// POST /api/profile/skills
export async function addSkill(req, res, next) {
  try {
    const skill = req.body;
    if (!skill.name) {
      return sendSuccess(res, {}, 'No skill name provided — skipped', 200);
    }
    const profile = await CandidateProfile.findOneAndUpdate(
      { userId: req.userId },
      { $push: { skills: { ...skill, source: 'user', isVerified: true } } },
      { new: true, upsert: true }
    );
    sendSuccess(res, { skills: profile.skills }, 'Skill added', 201);
  } catch (error) {
    next(error);
  }
}

// DELETE /api/profile/skills/:id
export async function deleteSkill(req, res, next) {
  try {
    await CandidateProfile.findOneAndUpdate(
      { userId: req.userId },
      { $pull: { skills: { _id: req.params.id } } }
    );
    sendSuccess(res, {}, 'Skill removed');
  } catch (error) {
    next(error);
  }
}

// POST /api/profile/resume/upload — master resume upload
export async function uploadMasterResume(req, res, next) {
  try {
    if (!req.file) return next(createError(400, 'No file uploaded'));

    const { originalname, mimetype, buffer, size } = req.file;

    // Validate type
    const allowed = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ];
    if (!allowed.includes(mimetype)) {
      return next(createError(400, 'Only PDF and DOCX files are accepted'));
    }

    if (size > 10 * 1024 * 1024) return next(createError(400, 'File exceeds 10 MB limit'));

    // Upload to S3
    const fileKey = `resumes/${req.userId}/master-${Date.now()}-${originalname}`;
    await uploadToS3(fileKey, buffer, mimetype);

    // Update profile
    await CandidateProfile.findOneAndUpdate(
      { userId: req.userId },
      {
        $set: {
          'masterResume.fileKey': fileKey,
          'masterResume.originalName': originalname,
          'masterResume.mimeType': mimetype,
          'masterResume.uploadedAt': new Date(),
          'masterResume.parseStatus': 'processing',
        },
      },
      { upsert: true }
    );

    // Parse synchronously so uploaded resume content is immediately available for tailoring
    const { parseResume } = await import('../services/resumeParser.service.js');
    let parseStatus = 'completed';
    let parseError = '';
    try {
      await parseResume(req.userId, fileKey, mimetype);
    } catch (parseErr) {
      parseStatus = 'failed';
      parseError = parseErr.message;
      logger.warn(`Immediate resume parse failed for user ${req.userId}: ${parseErr.message}`);
    }

    const updatedProfile = await CandidateProfile.findOne({ userId: req.userId });
    logger.info(`Master resume uploaded & parsed for user ${req.userId}: ${fileKey} (${parseStatus})`);

    sendSuccess(
      res,
      {
        fileKey,
        parseStatus,
        parseError: parseError || undefined,
        profile: updatedProfile,
      },
      parseStatus === 'completed'
        ? 'Resume uploaded and parsed successfully'
        : 'Resume uploaded, but text extraction encountered an issue'
    );
  } catch (error) {
    next(error);
  }
}

// GET /api/profile/resume/url
export async function getMasterResumeUrl(req, res, next) {
  try {
    const profile = await CandidateProfile.findOne({ userId: req.userId });
    if (!profile?.masterResume?.fileKey) return next(createError(404, 'No master resume uploaded'));

    const url = await getSignedUrl(profile.masterResume.fileKey);
    sendSuccess(res, { url, originalName: profile.masterResume.originalName });
  } catch (error) {
    next(error);
  }
}
