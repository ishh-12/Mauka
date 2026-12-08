import { Router } from 'express';
import multer from 'multer';
import { authenticate } from '../middleware/auth.js';
import { uploadLimiter } from '../middleware/rateLimiter.js';
import {
  getProfile, updateProfile, updatePreferences,
  addEducation, updateEducation, deleteEducation,
  addExperience, updateExperience, deleteExperience,
  addProject, updateProject, deleteProject,
  addSkill, deleteSkill,
  uploadMasterResume, getMasterResumeUrl,
} from '../controllers/profile.controller.js';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });
const router = Router();

router.use(authenticate);

router.get('/', getProfile);
router.patch('/', updateProfile);
router.patch('/preferences', updatePreferences);

router.post('/education', addEducation);
router.put('/education/:id', updateEducation);
router.delete('/education/:id', deleteEducation);

router.post('/experience', addExperience);
router.put('/experience/:id', updateExperience);
router.delete('/experience/:id', deleteExperience);

router.post('/projects', addProject);
router.put('/projects/:id', updateProject);
router.delete('/projects/:id', deleteProject);

router.post('/skills', addSkill);
router.delete('/skills/:id', deleteSkill);

router.post('/resume/upload', uploadLimiter, upload.single('resume'), uploadMasterResume);
router.get('/resume/url', getMasterResumeUrl);

// Mark onboarding complete (called at end of onboarding flow)
router.post('/complete-onboarding', async (req, res, next) => {
  try {
    const User = (await import('../models/User.js')).default;
    await User.findByIdAndUpdate(req.userId, { onboardingCompleted: true });
    res.json({ success: true, message: 'Onboarding complete' });
  } catch (error) {
    next(error);
  }
});

export default router;
