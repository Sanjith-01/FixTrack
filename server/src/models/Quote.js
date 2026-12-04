import mongoose from 'mongoose';

const quoteItemSchema = new mongoose.Schema(
  {
    description: { type: String, required: true, trim: true },
    amountPaise: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const quoteSchema = new mongoose.Schema(
  {
    jobId: { type: mongoose.Schema.Types.ObjectId, ref: 'JobCard', required: true, index: true },
    version: { type: Number, required: true },
    items: { type: [quoteItemSchema], required: true },
    totalPaise: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED', 'SUPERSEDED'],
      default: 'PENDING',
    },
    customerNote: { type: String, default: '' },
    decidedAt: { type: Date },
  },
  { timestamps: true }
);

const Quote = mongoose.model('Quote', quoteSchema);

export default Quote;
