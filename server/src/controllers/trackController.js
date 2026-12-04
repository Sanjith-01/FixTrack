import JobCard from '../models/JobCard.js';
import Shop from '../models/Shop.js';
import Quote from '../models/Quote.js';
import JobEvent from '../models/JobEvent.js';
import { AppError } from '../middleware/errorHandler.js';
import { transitionJobStatus } from '../services/stateMachine.js';
import { streamJobReceiptPdf } from '../services/pdfService.js';

const buildSafePublicJob = (job) => ({
  _id: job._id,
  jobNumber: job.jobNumber,
  trackingToken: job.trackingToken,
  customerName: job.customerName,
  itemTitle: job.itemTitle,
  issueDescription: job.issueDescription,
  status: job.status,
  currentQuoteVersion: job.currentQuoteVersion,
  approvedAmountPaise: job.approvedAmountPaise,
  estimatedReadyAt: job.estimatedReadyAt,
  createdAt: job.createdAt,
  updatedAt: job.updatedAt,
  deliveryOtp: job.status === 'READY' ? job.deliveryOtpPlain || null : null,
});

const getTrackingDetails = async (req, res, next) => {
  try {
    const job = await JobCard.findOne({
      trackingToken: req.params.trackingToken,
    }).select('-deliveryOtpHash');

    if (!job) {
      throw new AppError('Tracking link not found or invalid', 404);
    }

    const [shop, quotes, events] = await Promise.all([
      Shop.findById(job.shopId).select('shopName ownerName phone category address email'),
      Quote.find({ jobId: job._id }).sort({ version: -1 }),
      JobEvent.find({ jobId: job._id }).sort({ createdAt: 1 }),
    ]);

    res.json({
      success: true,
      job: buildSafePublicJob(job),
      shop,
      quotes,
      events,
    });
  } catch (err) {
    next(err);
  }
};

const submitQuoteDecision = async (req, res, next) => {
  try {
    const job = await JobCard.findOne({
      trackingToken: req.params.trackingToken,
    }).select('-deliveryOtpHash');

    if (!job) {
      throw new AppError('Tracking link not found or invalid', 404);
    }

    if (job.status !== 'QUOTE_SENT') {
      throw new AppError(
        `Quote decision is only allowed when status is QUOTE_SENT (current: ${job.status})`,
        400
      );
    }

    const pendingQuote = await Quote.findOne({
      jobId: job._id,
      status: 'PENDING',
    }).sort({ version: -1 });

    if (!pendingQuote) {
      throw new AppError('No pending quote found for this job', 400);
    }

    const { decision, customerNote = '' } = req.body;

    pendingQuote.status = decision;
    pendingQuote.customerNote = customerNote;
    pendingQuote.decidedAt = new Date();
    await pendingQuote.save();

    const noteText = customerNote
      ? `Quote v${pendingQuote.version} ${decision.toLowerCase()} by customer: ${customerNote}`
      : `Quote v${pendingQuote.version} ${decision.toLowerCase()} by customer`;

    const { job: updatedJob, event } = await transitionJobStatus({
      job,
      toStatus: decision,
      actor: 'CUSTOMER',
      note: noteText,
      approvedAmountPaise: decision === 'APPROVED' ? pendingQuote.totalPaise : null,
    });

    res.json({
      success: true,
      job: buildSafePublicJob(updatedJob),
      quote: pendingQuote,
      event,
    });
  } catch (err) {
    next(err);
  }
};

const downloadPublicReceipt = async (req, res, next) => {
  try {
    const job = await JobCard.findOne({
      trackingToken: req.params.trackingToken,
    }).select('-deliveryOtpHash -deliveryOtpPlain');

    if (!job) {
      throw new AppError('Tracking link not found or invalid', 404);
    }

    if (job.status !== 'DELIVERED') {
      throw new AppError('Public receipt is available once the job is delivered', 400);
    }

    const [shop, approvedQuote, deliveryEvent] = await Promise.all([
      Shop.findById(job.shopId).select('shopName ownerName phone category address email'),
      Quote.findOne({ jobId: job._id, status: 'APPROVED' }).sort({ version: -1 }),
      JobEvent.findOne({ jobId: job._id, toStatus: 'DELIVERED' }).sort({ createdAt: -1 }),
    ]);

    streamJobReceiptPdf(res, {
      shop,
      job,
      quote: approvedQuote,
      deliveryEvent,
    });
  } catch (err) {
    next(err);
  }
};

export { getTrackingDetails, submitQuoteDecision, downloadPublicReceipt };
