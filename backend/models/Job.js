import mongoose from 'mongoose';

const jobSchema = new mongoose.Schema(
  {
    // Source identification
    externalId: { type: String },              // ID from source ATS
    sourceSystem: {
      type: String,
      enum: [
        'greenhouse', 'lever', 'ashby', 'workday', 'icims', 'smartrecruiters',
        'company-site', 'linkedin', 'indeed', 'internshala', 'useastra',
        'remotive', 'arbeitnow', 'wellfound', 'ycombinator', 'custom',
      ],
      default: 'company-site',
    },
    sourceLabel: { type: String },
    companyTier: { type: String, enum: ['startup', 'unicorn', 'big-tech', 'faang', 'enterprise'], default: 'startup' },
    industry: {
      type: String,
      enum: ['fintech', 'product', 'ai-ml', 'saas', 'devtools', 'ecommerce', 'other'],
      default: 'product',
    },
    tags: [String],
    sourceUrl: { type: String, required: true },
    applicationUrl: { type: String },

    // Job info
    title: { type: String, required: true },
    company: { type: String, required: true },
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company' },
    department: { type: String },
    description: { type: String },
    requirements: [String],
    niceToHave: [String],
    responsibilities: [String],

    // Classification
    type: {
      type: String,
      enum: ['internship', 'full-time', 'part-time', 'contract', 'graduate', 'apprenticeship'],
      default: 'full-time',
    },
    level: {
      type: String,
      enum: ['intern', 'entry', 'junior', 'mid', 'senior', 'lead', 'manager', 'director'],
      default: 'entry',
    },

    // Location
    location: { type: String },
    country: { type: String },
    city: { type: String },
    isRemote: { type: Boolean, default: false },
    isHybrid: { type: Boolean, default: false },
    workMode: { type: String, enum: ['remote', 'hybrid', 'onsite', 'flexible'], default: 'onsite' },

    // Skills and requirements
    requiredSkills: [String],
    preferredSkills: [String],
    requiredLanguages: [String],
    requiredFrameworks: [String],
    minimumExperienceYears: { type: Number, default: 0 },
    maximumExperienceYears: { type: Number },
    requiredEducation: { type: String },
    requiredGraduationYear: {
      min: { type: Number },
      max: { type: Number },
    },
    sponsorshipAvailable: { type: Boolean },

    // Compensation
    salaryMin: { type: Number },
    salaryMax: { type: Number },
    salaryCurrency: { type: String, default: 'USD' },
    salaryPeriod: { type: String, enum: ['hourly', 'monthly', 'annual'], default: 'annual' },
    stipend: { type: String },

    // Dates
    postedAt: { type: Date },
    closingDate: { type: Date },
    internshipStartDate: { type: Date },
    internshipEndDate: { type: Date },
    internshipDurationWeeks: { type: Number },

    // Status
    status: {
      type: String,
      enum: ['active', 'closed', 'expired', 'draft', 'unknown'],
      default: 'active',
    },
    lastStatusCheck: { type: Date },
    isActive: { type: Boolean, default: true },

    // Discovery metadata
    discoveredAt: { type: Date, default: Date.now },
    lastCrawledAt: { type: Date },
    crawlCount: { type: Number, default: 1 },

    // AI-extracted fields
    aiExtracted: { type: Boolean, default: false },
    aiExtractionModel: { type: String },
    rawDescriptionHash: { type: String },  // For change detection
  },
  { timestamps: true }
);

// Compound index to prevent duplicate job records
jobSchema.index({ sourceUrl: 1 }, { unique: true });
jobSchema.index({ externalId: 1, sourceSystem: 1 }, { sparse: true });
jobSchema.index({ company: 1, title: 1 });
jobSchema.index({ status: 1, type: 1 });
jobSchema.index({ discoveredAt: -1 });
jobSchema.index({ requiredSkills: 1 });
jobSchema.index({ closingDate: 1 });

const Job = mongoose.model('Job', jobSchema);
export default Job;
