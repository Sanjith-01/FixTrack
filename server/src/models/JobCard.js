import mongoose from 'mongoose';

const JOB_STATUSES = [
  'RECEIVED',
  'DIAGNOSING',
  'QUOTE_SENT',
  'APPROVED',
  'REJECTED',
  'IN_PROGRESS',
  'READY',
  'DELIVERED',
  'CANCELLED',
];

const jobCardSchema = new mongoose.Schema(
  {
    jobNumber: { type: String, required: true, trim: true },
    trackingToken: { type: String, required: true, unique: true, index: true },
    shopId: { type: mongoose.Schema.Types.ObjectId, ref: 'Shop', required: true },
    customerName: { type: String, required: true, trim: true },
    customerPhone: { type: String, required: true, trim: true },
    itemTitle: { type: String, required: true, trim: true },
    issueDescription: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: JOB_STATUSES,
      default: 'RECEIVED',
    },
    currentQuoteVersion: { type: Number, default: 0 },
    approvedAmountPaise: { type: Number, default: 0 },
    deliveryOtpHash: { type: String },
    deliveryOtpPlain: { type: String },
    estimatedReadyAt: { type: Date },
  },
  { timestamps: true }
);

jobCardSchema.index({ shopId: 1, status: 1, createdAt: -1 });

const JobCard = mongoose.model('JobCard', jobCardSchema);

export { JOB_STATUSES };
export default JobCard;
