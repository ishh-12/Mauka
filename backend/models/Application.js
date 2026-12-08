import mongoose from 'mongoose';

const applicationAnswerSchema = new mongoose.Schema({
  question: { type: String, required: true },
  answer: { type: String },
  questionType: {
    type: String,
    enum: ['text', 'textarea', 'select', 'multiselect', 'boolean', 'file', 'date'],
    default: 'text',
  },
  options: [String],
  isRequired: { type: Boolean, default: false },
  isSensitive: { type: Boolean, default: false },
  requiresUserInput: { type: Boolean, default: false },
  userProvided: { type: Boolean, default: false },
  status: { type: String, enum: ['ready', 'needs-input', 'skipped'], default: 'ready' },
});

const applicationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    jobId: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', required: true },
    jobMatchId: { type: mongoose.Schema.Types.ObjectId, ref: 'JobMatch' },
    resumeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Resume' },
    coverLetterId: { type: mongoose.Schema.Types.ObjectId, ref: 'CoverLetter' },

    // Job snapshot at application time
    jobTitle: { type: String },
    company: { type: String },
    applicationUrl: { type: String },
    matchScore: { type: Number },

    // Status lifecycle
    status: {
      type: String,
      enum: [
        'discovered',
        'under-review',
        'eligible',
        'not-eligible',
        'matched',
        'resume-generated',
        'application-prepared',
        'awaiting-permission',
        'awaiting-manual-action',
        'submitted',
        'submission-failed',
        'assessment',
        'interview',
        'rejected',
        'offer',
        'withdrawn',
        'closed',
      ],
      default: 'discovered',
    },
    statusHistory: [
      {
        status: String,
        changedAt: { type: Date, default: Date.now },
        note: String,
        changedBy: { type: String, enum: ['agent', 'user', 'system'], default: 'system' },
      },
    ],

    // Application mode
    mode: {
      type: String,
      enum: ['autonomous', 'permission-required', 'manual'],
      default: 'permission-required',
    },

    // Answers
    answers: [applicationAnswerSchema],

    // Submission details
    submittedAt: { type: Date },
    submissionConfirmation: { type: String },
    submissionScreenshotKey: { type: String },
    submissionMethod: { type: String, enum: ['api', 'browser', 'manual', null], default: null },

    // Failure details
    failureReason: { type: String },
    failureCode: { type: String },
    retryCount: { type: Number, default: 0 },
    lastRetryAt: { type: Date },

    // Idempotency
    idempotencyKey: { type: String, unique: true, sparse: true },

    // Follow-up
    followUpDate: { type: Date },
    nextSteps: { type: String },
    notes: { type: String },

    // User actions
    isStarred: { type: Boolean, default: false },
    isHidden: { type: Boolean, default: false },
    userNotes: { type: String },
  },
  { timestamps: true }
);

applicationSchema.index({ userId: 1, jobId: 1 });
applicationSchema.index({ userId: 1, status: 1 });
applicationSchema.index({ userId: 1, createdAt: -1 });
applicationSchema.index({ userId: 1, company: 1, jobTitle: 1 });

// Automatically add to status history
applicationSchema.pre('save', function (next) {
  if (this.isModified('status')) {
    this.statusHistory.push({
      status: this.status,
      changedAt: new Date(),
      changedBy: 'system',
    });
  }
  next();
});

const Application = mongoose.model('Application', applicationSchema);
export default Application;
