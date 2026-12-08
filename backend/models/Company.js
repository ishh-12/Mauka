import mongoose from 'mongoose';

const companySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    slug: { type: String, unique: true, lowercase: true },
    website: { type: String },
    careersPageUrl: { type: String },
    logoUrl: { type: String },
    industry: { type: String },
    size: {
      type: String,
      enum: ['1-10', '11-50', '51-200', '201-500', '501-1000', '1001-5000', '5000+'],
    },
    tier: {
      type: String,
      enum: ['faang', 'big-tech', 'unicorn', 'startup', 'mid-size', 'enterprise', 'other'],
      default: 'other',
    },
    description: { type: String },
    headquarters: { type: String },
    foundedYear: { type: Number },
    techStack: [String],
    tags: [String],

    // ATS integration
    atsSystem: {
      type: String,
      enum: ['greenhouse', 'lever', 'ashby', 'workday', 'icims', 'smartrecruiters', 'bamboohr', 'breezy', 'custom', 'none'],
      default: 'none',
    },
    greenhouseBoardToken: { type: String },
    leverCompanyId: { type: String },
    ashbyOrganisationId: { type: String },

    // Discovery config
    isTracked: { type: Boolean, default: true },
    lastDiscoveryRun: { type: Date },
    discoveryEnabled: { type: Boolean, default: true },
    crawlIntervalHours: { type: Number, default: 6 },
    totalJobsDiscovered: { type: Number, default: 0 },
    activeJobsCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

companySchema.index({ atsSystem: 1 });
companySchema.index({ tier: 1 });
companySchema.index({ isTracked: 1 });

// Auto-generate slug
companySchema.pre('save', function (next) {
  if (this.isModified('name') || !this.slug) {
    this.slug = this.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }
  next();
});

const Company = mongoose.model('Company', companySchema);
export default Company;
