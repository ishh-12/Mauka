import mongoose from 'mongoose';

// Sub-schemas
const educationSchema = new mongoose.Schema({
  institution: { type: String, default: '' },
  degree: { type: String, default: '' },
  field: { type: String, default: '' },
  startDate: { type: Date },
  endDate: { type: Date },
  graduationYear: { type: Number },
  currentSemester: { type: Number },
  gpa: { type: String },
  achievements: [String],
  isVerified: { type: Boolean, default: false },
  source: { type: String, enum: ['user', 'resume', 'ai'], default: 'user' },
});

const experienceSchema = new mongoose.Schema({
  company: { type: String, default: '' },
  title: { type: String, default: '' },
  type: { type: String, enum: ['full-time', 'part-time', 'internship', 'contract', 'freelance'], default: 'full-time' },
  location: { type: String },
  startDate: { type: Date },
  endDate: { type: Date },
  isCurrent: { type: Boolean, default: false },
  description: { type: String },
  achievements: [String],
  skills: [String],
  isVerified: { type: Boolean, default: false },
  source: { type: String, enum: ['user', 'resume', 'ai'], default: 'user' },
});

const projectSchema = new mongoose.Schema({
  name: { type: String, default: '' },
  description: { type: String },
  techStack: [String],
  url: { type: String },
  githubUrl: { type: String },
  startDate: { type: Date },
  endDate: { type: Date },
  highlights: [String],
  isVerified: { type: Boolean, default: false },
  source: { type: String, enum: ['user', 'resume', 'ai'], default: 'user' },
});

const skillSchema = new mongoose.Schema({
  name: { type: String, default: '' },
  category: {
    type: String,
    enum: ['programming-language', 'framework', 'database', 'cloud', 'tool', 'soft-skill', 'other'],
    default: 'other',
  },
  proficiency: { type: String, enum: ['beginner', 'intermediate', 'advanced', 'expert'], default: 'intermediate' },
  yearsOfExperience: { type: Number },
  isVerified: { type: Boolean, default: false },
  source: { type: String, enum: ['user', 'resume', 'ai'], default: 'user' },
});

const achievementSchema = new mongoose.Schema({
  title: { type: String, default: '' },
  description: { type: String },
  date: { type: Date },
  url: { type: String },
  isVerified: { type: Boolean, default: false },
  source: { type: String, enum: ['user', 'resume', 'ai'], default: 'user' },
});

const certificationSchema = new mongoose.Schema({
  name: { type: String, default: '' },
  issuer: { type: String },
  issueDate: { type: Date },
  expiryDate: { type: Date },
  credentialId: { type: String },
  credentialUrl: { type: String },
  isVerified: { type: Boolean, default: false },
  source: { type: String, enum: ['user', 'resume', 'ai'], default: 'user' },
});

const candidateProfileSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },

    // Personal
    firstName: { type: String },
    lastName: { type: String },
    email: { type: String },
    phone: { type: String },
    location: { type: String },
    country: { type: String },
    summary: { type: String },
    headline: { type: String },

    // Links
    linkedinUrl: { type: String },
    githubUrl: { type: String },
    portfolioUrl: { type: String },
    websiteUrl: { type: String },

    // Academic
    education: [educationSchema],

    // Professional
    experience: [experienceSchema],

    // Portfolio
    projects: [projectSchema],

    // Skills
    skills: [skillSchema],

    // Achievements
    achievements: [achievementSchema],

    // Certifications
    certifications: [certificationSchema],

    // Leadership
    leadership: [
      {
        role: String,
        organisation: String,
        description: String,
        startDate: Date,
        endDate: Date,
        isVerified: { type: Boolean, default: false },
      },
    ],

    // Career preferences
    preferences: {
      targetRoles: [String],
      targetCompanies: [String],
      preferredLocations: [String],
      workMode: { type: String, enum: ['remote', 'hybrid', 'onsite', 'any'], default: 'any' },
      jobTypes: [{ type: String, enum: ['full-time', 'part-time', 'internship', 'contract'] }],
      salaryMin: { type: Number },
      salaryMax: { type: Number },
      salaryCurrency: { type: String, default: 'USD' },
      careerGoal: { type: String },
      openToRelocation: { type: Boolean, default: false },
      workAuthorisation: {
        country: String,
        status: { type: String, enum: ['citizen', 'permanent-resident', 'work-visa', 'student-visa', 'requires-sponsorship', 'unknown'] },
      },
      noticePeriod: { type: String },
      availability: { type: String },
    },

    // Master resume
    masterResume: {
      fileKey: String,          // S3 key
      originalName: String,
      mimeType: String,
      rawText: String,          // Extracted full text from uploaded PDF/DOCX
      uploadedAt: Date,
      parsedAt: Date,
      parseStatus: { type: String, enum: ['pending', 'processing', 'completed', 'failed'], default: 'pending' },
      parseError: String,
    },

    // Profile completeness (0–100)
    completenessScore: { type: Number, default: 0 },
    missingFields: [String],

    // Version tracking
    version: { type: Number, default: 1 },
    lastUpdatedSection: { type: String },

    // AI-generated suggestions (pending review)
    aiSuggestions: [
      {
        section: String,
        field: String,
        currentValue: mongoose.Schema.Types.Mixed,
        suggestedValue: mongoose.Schema.Types.Mixed,
        reason: String,
        status: { type: String, enum: ['pending', 'accepted', 'rejected'], default: 'pending' },
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

candidateProfileSchema.index({ 'preferences.targetRoles': 1 });
candidateProfileSchema.index({ 'skills.name': 1 });

// Calculate completeness
candidateProfileSchema.methods.calculateCompleteness = function () {
  const checks = {
    firstName: !!this.firstName,
    lastName: !!this.lastName,
    email: !!this.email,
    summary: !!this.summary,
    education: this.education.length > 0,
    skills: this.skills.length >= 3,
    experience: this.experience.length > 0,
    projects: this.projects.length > 0,
    preferences: !!(this.preferences?.targetRoles?.length > 0),
    masterResume: !!(this.masterResume?.fileKey),
    linkedin: !!this.linkedinUrl,
    github: !!this.githubUrl,
  };

  const completed = Object.values(checks).filter(Boolean).length;
  this.completenessScore = Math.round((completed / Object.keys(checks).length) * 100);

  this.missingFields = Object.entries(checks)
    .filter(([, v]) => !v)
    .map(([k]) => k);

  return this.completenessScore;
};

const CandidateProfile = mongoose.model('CandidateProfile', candidateProfileSchema);
export default CandidateProfile;
