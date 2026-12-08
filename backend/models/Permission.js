import mongoose from 'mongoose';

const PERMISSION_TYPES = [
  'job-discovery',
  'resume-generation',
  'cover-letter-generation',
  'document-storage',
  'application-preparation',
  'application-submission',
  'browser-interaction',
  'linkedin-assistance',
  'personal-data-sharing',
  'external-integrations',
  'notifications',
  'email-notifications',
];

const permissionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: PERMISSION_TYPES, required: true },
    state: {
      type: String,
      enum: ['always-allowed', 'ask-every-time', 'denied', 'temporarily-allowed', 'revoked'],
      default: 'ask-every-time',
    },
    scope: { type: String },             // e.g. specific company or integration
    grantedAt: { type: Date },
    expiresAt: { type: Date },
    revokedAt: { type: Date },
    revokeReason: { type: String },
    grantedBy: { type: String, enum: ['user', 'system'], default: 'user' },
  },
  { timestamps: true }
);

permissionSchema.index({ userId: 1, type: 1 }, { unique: true });

// Check if permission is currently active
permissionSchema.methods.isActive = function () {
  if (this.state === 'revoked' || this.state === 'denied') return false;
  if (this.expiresAt && new Date() > this.expiresAt) return false;
  return ['always-allowed', 'temporarily-allowed'].includes(this.state);
};

const permissionRequestSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    permissionType: { type: String, enum: PERMISSION_TYPES, required: true },
    applicationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Application' },
    agentTaskId: { type: mongoose.Schema.Types.ObjectId, ref: 'AgentTask' },

    // What the agent wants to do
    action: { type: String, required: true },
    description: { type: String, required: true },
    context: { type: mongoose.Schema.Types.Mixed },

    // What is ready
    preparedResume: { type: Boolean, default: false },
    preparedCoverLetter: { type: Boolean, default: false },
    preparedAnswers: { type: Boolean, default: false },

    // Response
    status: {
      type: String,
      enum: ['pending', 'allowed', 'denied', 'expired', 'cancelled'],
      default: 'pending',
    },
    respondedAt: { type: Date },
    respondedBy: { type: String, enum: ['user', 'timeout', 'system'], default: 'user' },
    expiresAt: { type: Date, required: true },
    rememberChoice: { type: Boolean, default: false },
  },
  { timestamps: true }
);

permissionRequestSchema.index({ userId: 1, status: 1 });
permissionRequestSchema.index({ userId: 1, createdAt: -1 });
permissionRequestSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // TTL index

export const PERMISSION_TYPES_LIST = PERMISSION_TYPES;
const Permission = mongoose.model('Permission', permissionSchema);
export const PermissionRequest = mongoose.model('PermissionRequest', permissionRequestSchema);
export default Permission;
