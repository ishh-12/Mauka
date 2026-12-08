import mongoose from 'mongoose';

const jobMatchSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    jobId: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', required: true },
    profileId: { type: mongoose.Schema.Types.ObjectId, ref: 'CandidateProfile', required: true },

    // Eligibility
    eligibilityStatus: {
      type: String,
      enum: ['eligible', 'potentially-eligible', 'not-eligible', 'insufficient-info'],
      required: true,
    },
    eligibilityReasons: [
      {
        criterion: String,
        status: { type: String, enum: ['pass', 'fail', 'partial', 'unknown'] },
        detail: String,
      },
    ],

    // Match score breakdown (0–100)
    overallScore: { type: Number, min: 0, max: 100 },
    skillsScore: { type: Number, min: 0, max: 100 },
    experienceScore: { type: Number, min: 0, max: 100 },
    educationScore: { type: Number, min: 0, max: 100 },
    projectsScore: { type: Number, min: 0, max: 100 },
    keywordsScore: { type: Number, min: 0, max: 100 },

    // Detailed breakdown
    matchedSkills: [String],
    missingSkills: [String],
    matchedKeywords: [String],
    relevantProjects: [String],
    experienceGaps: [String],
    strengthAreas: [String],
    improvementAreas: [String],

    // AI analysis
    aiAnalysis: { type: String },
    recommendedAction: {
      type: String,
      enum: ['apply-now', 'apply-with-review', 'improve-profile', 'skip', 'pending'],
      default: 'pending',
    },

    // User actions
    userAction: {
      type: String,
      enum: ['saved', 'dismissed', 'apply', 'applied', 'manual-apply', null],
      default: null,
    },
    isSaved: { type: Boolean, default: false },
    isDismissed: { type: Boolean, default: false },

    // Analysis metadata
    analysedAt: { type: Date, default: Date.now },
    modelUsed: { type: String },
    tokenCount: { type: Number },
  },
  { timestamps: true }
);

jobMatchSchema.index({ userId: 1, jobId: 1 }, { unique: true });
jobMatchSchema.index({ userId: 1, overallScore: -1 });
jobMatchSchema.index({ userId: 1, eligibilityStatus: 1 });
jobMatchSchema.index({ userId: 1, recommendedAction: 1 });

const JobMatch = mongoose.model('JobMatch', jobMatchSchema);
export default JobMatch;
