import mongoose from 'mongoose';

const resumeVersionSchema = new mongoose.Schema({
  version: { type: Number, required: true },
  docxKey: { type: String },   // S3 key
  pdfKey: { type: String },    // S3 key
  generatedAt: { type: Date, default: Date.now },
  generationPromptHash: { type: String },
  modelUsed: { type: String },
  tokenCount: { type: Number },
  changesSummary: { type: String },
  isActive: { type: Boolean, default: true },
});

const resumeSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    jobId: { type: mongoose.Schema.Types.ObjectId, ref: 'Job' },
    jobMatchId: { type: mongoose.Schema.Types.ObjectId, ref: 'JobMatch' },

    // Type
    type: {
      type: String,
      enum: ['master', 'tailored', 'generic'],
      default: 'tailored',
    },

    // Template used
    templateId: { type: String, default: 'professional' },

    // Content (snapshot at generation time)
    targetRole: { type: String },
    targetCompany: { type: String },
    matchScore: { type: Number },

    // Customisations
    emphasisedSkills: [String],
    includedProjects: [String],
    includedExperience: [String],
    summaryVariant: { type: String },
    previewContent: {
      header: {
        name: { type: String },
        contactLine: { type: String },
        linksLine: { type: String },
      },
      summary: { type: String },
      relevantSkills: [String],
      keywordsUsed: [String],
      experienceHighlights: [String],
      projectHighlights: [String],
      experience: [
        {
          title: String,
          company: String,
          location: String,
          dateRange: String,
          bullets: [String],
        },
      ],
      projects: [
        {
          name: String,
          techStack: [String],
          bullets: [String],
        },
      ],
      education: [
        {
          degree: String,
          institution: String,
          graduationYear: Number,
          gpa: String,
        },
      ],
      certifications: [String],
      achievements: [String],
      tailoringNotes: [String],
    },

    // Documents
    currentVersion: { type: Number, default: 1 },
    versions: [resumeVersionSchema],

    // Status
    status: {
      type: String,
      enum: ['generating', 'ready', 'failed', 'outdated'],
      default: 'generating',
    },
    generationError: { type: String },

    // Quality
    atsScore: { type: Number },
    keywordCoverage: { type: Number },
    formattingScore: { type: Number },

    // User edits
    userEditedAt: { type: Date },
    isUserCustomised: { type: Boolean, default: false },
  },
  { timestamps: true }
);

resumeSchema.index({ userId: 1, jobId: 1 });
resumeSchema.index({ userId: 1, type: 1 });
resumeSchema.index({ userId: 1, createdAt: -1 });

const Resume = mongoose.model('Resume', resumeSchema);
export default Resume;
