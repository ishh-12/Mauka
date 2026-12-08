import mongoose from 'mongoose';

const agentEventSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: [
      'discovery-started', 'discovery-completed', 'discovery-failed',
      'job-found', 'job-updated', 'job-closed',
      'eligibility-checked', 'match-calculated',
      'resume-generating', 'resume-generated', 'resume-failed',
      'cover-letter-generating', 'cover-letter-generated', 'cover-letter-failed',
      'application-prepared', 'permission-requested', 'permission-granted', 'permission-denied',
      'application-submitting', 'application-submitted', 'application-failed',
      'notification-sent',
      'worker-started', 'worker-stopped', 'worker-error',
      'rate-limited', 'retrying', 'task-failed',
    ],
    required: true,
  },
  message: { type: String, required: true },
  data: { type: mongoose.Schema.Types.Mixed },
  severity: { type: String, enum: ['info', 'success', 'warning', 'error'], default: 'info' },
  timestamp: { type: Date, default: Date.now },
});

const agentTaskSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

    // Task identification
    type: {
      type: String,
      enum: [
        'discover-jobs',
        'check-eligibility',
        'calculate-match',
        'generate-resume',
        'generate-cover-letter',
        'prepare-application',
        'submit-application',
        'update-job-status',
        'send-notification',
        'parse-resume',
        'optimise-linkedin',
      ],
      required: true,
    },

    // Related entities
    jobId: { type: mongoose.Schema.Types.ObjectId, ref: 'Job' },
    applicationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Application' },
    resumeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Resume' },

    // BullMQ job reference
    queueName: { type: String },
    bullJobId: { type: String },

    // Status
    status: {
      type: String,
      enum: ['queued', 'running', 'completed', 'failed', 'cancelled', 'awaiting-permission', 'paused'],
      default: 'queued',
    },

    priority: { type: Number, default: 5 },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 3 },
    lastError: { type: String },
    result: { type: mongoose.Schema.Types.Mixed },

    // Idempotency
    idempotencyKey: { type: String },

    // Timing
    scheduledAt: { type: Date, default: Date.now },
    startedAt: { type: Date },
    completedAt: { type: Date },
    nextRunAt: { type: Date },

    // Events (live feed)
    events: [agentEventSchema],
  },
  { timestamps: true }
);

agentTaskSchema.index({ userId: 1, status: 1 });
agentTaskSchema.index({ userId: 1, type: 1 });
agentTaskSchema.index({ userId: 1, createdAt: -1 });
agentTaskSchema.index({ bullJobId: 1 }, { sparse: true });
agentTaskSchema.index({ idempotencyKey: 1 }, { sparse: true });

// Append an event and return the task
agentTaskSchema.methods.addEvent = async function (type, message, data = {}, severity = 'info') {
  this.events.push({ type, message, data, severity, timestamp: new Date() });
  await this.save();
  return this;
};

const AgentTask = mongoose.model('AgentTask', agentTaskSchema);
export default AgentTask;
