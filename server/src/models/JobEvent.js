import mongoose from 'mongoose';

const jobEventSchema = new mongoose.Schema(
  {
    jobId: { type: mongoose.Schema.Types.ObjectId, ref: 'JobCard', required: true, index: true },
    fromStatus: { type: String },
    toStatus: { type: String, required: true },
    actor: { type: String, enum: ['SHOP', 'CUSTOMER'], required: true },
    note: { type: String, default: '' },
  },
  { timestamps: true }
);

const JobEvent = mongoose.model('JobEvent', jobEventSchema);

export default JobEvent;
