import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    action: { type: String, required: true },
    resource: { type: String },
    resourceId: { type: mongoose.Schema.Types.ObjectId },
    ipAddress: { type: String },
    userAgent: { type: String },
    method: { type: String },
    path: { type: String },
    statusCode: { type: Number },
    duration: { type: Number },
    details: { type: mongoose.Schema.Types.Mixed },
    severity: { type: String, enum: ['low', 'medium', 'high', 'critical'], default: 'low' },
  },
  { timestamps: true }
);

auditLogSchema.index({ userId: 1, createdAt: -1 });
auditLogSchema.index({ action: 1 });
auditLogSchema.index({ createdAt: -1 }, { expireAfterSeconds: 7776000 }); // 90-day retention

const AuditLog = mongoose.model('AuditLog', auditLogSchema);
export default AuditLog;
