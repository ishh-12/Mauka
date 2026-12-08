import mongoose from 'mongoose';

const coverLetterSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    jobId: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', required: true },
    jobMatchId: { type: mongoose.Schema.Types.ObjectId, ref: 'JobMatch' },
    applicationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Application' },

    targetRole: { type: String },
    targetCompany: { type: String },

    // Content
    subject: { type: String },
    body: { type: String },
    tone: { type: String, enum: ['professional', 'enthusiastic', 'concise', 'creative'], default: 'professional' },

    // Documents
    docxKey: { type: String },
    pdfKey: { type: String },

    // Status
    status: {
      type: String,
      enum: ['generating', 'ready', 'failed', 'user-edited'],
      default: 'generating',
    },

    // Generation metadata
    modelUsed: { type: String },
    tokenCount: { type: Number },
    generatedAt: { type: Date },

    // User edits
    userContent: { type: String },
    isUserCustomised: { type: Boolean, default: false },
    userEditedAt: { type: Date },

    version: { type: Number, default: 1 },
  },
  { timestamps: true }
);

coverLetterSchema.index({ userId: 1, jobId: 1 });
coverLetterSchema.index({ userId: 1, createdAt: -1 });

const CoverLetter = mongoose.model('CoverLetter', coverLetterSchema);
export default CoverLetter;
