import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import JobCard from '../models/JobCard.js';
import Quote from '../models/Quote.js';
import JobEvent from '../models/JobEvent.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  TRANSITIONS,
  getAllowedShopDirectStatuses,
  transitionJobStatus,
} from '../services/stateMachine.js';
import { streamJobReceiptPdf } from '../services/pdfService.js';

const sanitizeJobForShop = (jobDoc) => {
  const obj = typeof jobDoc.toObject === 'function' ? jobDoc.toObject() : { ...jobDoc };
  delete obj.deliveryOtpHash;
  delete obj.deliveryOtpPlain;
  obj.allowedNextStatuses = getAllowedShopDirectStatuses(obj.status);
  return obj;
};

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const generateJobNumber = async (shopId) => {
  const count = await JobCard.countDocuments({ shopId });
  let seq = 1001 + count;
  let candidate = `FT-${seq}`;
  while (await JobCard.exists({ shopId, jobNumber: candidate })) {
    seq += 1;
    candidate = `FT-${seq}`;
  }
  return candidate;
};

const createJob = async (req, res, next) => {
  try {
    const { customerName, customerPhone, itemTitle, issueDescription, estimatedReadyAt } = req.body;

    const trackingToken = crypto.randomBytes(16).toString('hex');
    const jobNumber = await generateJobNumber(req.shopId);

    const job = await JobCard.create({
      jobNumber,
      trackingToken,
      shopId: req.shopId,
      customerName,
      customerPhone,
      itemTitle,
      issueDescription,
      status: 'RECEIVED',
      estimatedReadyAt: estimatedReadyAt ? new Date(estimatedReadyAt) : undefined,
    });

    await JobEvent.create({
      jobId: job._id,
      fromStatus: null,
      toStatus: 'RECEIVED',
      actor: 'SHOP',
      note: 'Job card created and item received at shop',
    });

    res.status(201).json({
      success: true,
      job: sanitizeJobForShop(job),
    });
  } catch (err) {
    next(err);
  }
};

const listJobs = async (req, res, next) => {
  try {
    const { status, q } = req.query;
    const filter = { shopId: req.shopId };

    if (status && status !== 'ALL') {
      filter.status = status;
    }

    if (q && String(q).trim()) {
      const regex = new RegExp(escapeRegex(String(q).trim()), 'i');
      filter.$or = [
        { customerName: regex },
        { customerPhone: regex },
        { itemTitle: regex },
        { jobNumber: regex },
      ];
    }

    const [jobs, allShopJobs] = await Promise.all([
      JobCard.find(filter)
        .select('-deliveryOtpHash -deliveryOtpPlain')
        .sort({ updatedAt: -1 }),
      JobCard.find({ shopId: req.shopId }).select('status approvedAmountPaise'),
    ]);

    let activeJobs = 0;
    let waitingApproval = 0;
    let readyForPickup = 0;
    let completedRevenuePaise = 0;

    for (const item of allShopJobs) {
      if (item.status !== 'DELIVERED' && item.status !== 'CANCELLED') {
        activeJobs += 1;
      }
      if (item.status === 'QUOTE_SENT') {
        waitingApproval += 1;
      }
      if (item.status === 'READY') {
        readyForPickup += 1;
      }
      if (item.status === 'DELIVERED') {
        completedRevenuePaise += item.approvedAmountPaise || 0;
      }
    }

    res.json({
      success: true,
      jobs: jobs.map(sanitizeJobForShop),
      kpis: {
        activeJobs,
        waitingApproval,
        readyForPickup,
        completedRevenuePaise,
      },
    });
  } catch (err) {
    next(err);
  }
};

const getJobById = async (req, res, next) => {
  try {
    const job = await JobCard.findOne({ _id: req.params.id, shopId: req.shopId }).select(
      '-deliveryOtpHash -deliveryOtpPlain'
    );
    if (!job) {
      throw new AppError('Job card not found', 404);
    }

    const [quotes, events] = await Promise.all([
      Quote.find({ jobId: job._id }).sort({ version: -1 }),
      JobEvent.find({ jobId: job._id }).sort({ createdAt: 1 }),
    ]);

    res.json({
      success: true,
      job: sanitizeJobForShop(job),
      quotes,
      events,
    });
  } catch (err) {
    next(err);
  }
};

const updateJobStatus = async (req, res, next) => {
  try {
    const job = await JobCard.findOne({ _id: req.params.id, shopId: req.shopId });
    if (!job) {
      throw new AppError('Job card not found', 404);
    }

    const { status, note } = req.body;
    const { job: updatedJob, event } = await transitionJobStatus({
      job,
      toStatus: status,
      actor: 'SHOP',
      note,
    });

    res.json({
      success: true,
      job: sanitizeJobForShop(updatedJob),
      event,
    });
  } catch (err) {
    next(err);
  }
};

const createQuote = async (req, res, next) => {
  try {
    const job = await JobCard.findOne({ _id: req.params.id, shopId: req.shopId });
    if (!job) {
      throw new AppError('Job card not found', 404);
    }

    const allowedForState = TRANSITIONS[job.status];
    if (!allowedForState || allowedForState.QUOTE_SENT !== 'SHOP') {
      throw new AppError(
        `Cannot send a quote while job is in ${job.status} status`,
        400
      );
    }

    const { items, note } = req.body;
    const totalPaise = items.reduce((sum, item) => sum + item.amountPaise, 0);

    await Quote.updateMany(
      { jobId: job._id, status: 'PENDING' },
      { $set: { status: 'SUPERSEDED' } }
    );

    const nextVersion = (job.currentQuoteVersion || 0) + 1;
    job.currentQuoteVersion = nextVersion;

    const quote = await Quote.create({
      jobId: job._id,
      version: nextVersion,
      items,
      totalPaise,
      status: 'PENDING',
    });

    const defaultNote = `Quote v${nextVersion} sent for Rs. ${(totalPaise / 100).toFixed(2)}`;
    const { job: updatedJob, event } = await transitionJobStatus({
      job,
      toStatus: 'QUOTE_SENT',
      actor: 'SHOP',
      note: note || defaultNote,
    });

    res.status(201).json({
      success: true,
      job: sanitizeJobForShop(updatedJob),
      quote,
      event,
    });
  } catch (err) {
    next(err);
  }
};

const deliverJob = async (req, res, next) => {
  try {
    const job = await JobCard.findOne({ _id: req.params.id, shopId: req.shopId });
    if (!job) {
      throw new AppError('Job card not found', 404);
    }

    if (job.status !== 'READY') {
      throw new AppError(
        `Cannot deliver job in ${job.status} status; job must be READY`,
        400
      );
    }

    if (!job.deliveryOtpHash) {
      throw new AppError('Pickup OTP is not generated for this job', 400);
    }

    const isOtpValid = await bcrypt.compare(req.body.otp, job.deliveryOtpHash);
    if (!isOtpValid) {
      throw new AppError('Invalid 4-digit pickup OTP', 400);
    }

    const { job: updatedJob, event } = await transitionJobStatus({
      job,
      toStatus: 'DELIVERED',
      actor: 'SHOP',
      note: 'Pickup OTP verified and item delivered to customer',
      otpVerified: true,
    });

    res.json({
      success: true,
      job: sanitizeJobForShop(updatedJob),
      event,
    });
  } catch (err) {
    next(err);
  }
};

const downloadReceipt = async (req, res, next) => {
  try {
    const job = await JobCard.findOne({ _id: req.params.id, shopId: req.shopId }).select(
      '-deliveryOtpHash -deliveryOtpPlain'
    );
    if (!job) {
      throw new AppError('Job card not found', 404);
    }

    const approvedQuote = await Quote.findOne({
      jobId: job._id,
      status: 'APPROVED',
    }).sort({ version: -1 });

    const eligibleStatuses = ['APPROVED', 'IN_PROGRESS', 'READY', 'DELIVERED'];
    if (!eligibleStatuses.includes(job.status) && !approvedQuote) {
      throw new AppError(
        'PDF receipt is available once a quote is approved or the job is delivered',
        400
      );
    }

    const deliveryEvent = await JobEvent.findOne({
      jobId: job._id,
      toStatus: 'DELIVERED',
    }).sort({ createdAt: -1 });

    streamJobReceiptPdf(res, {
      shop: req.shop,
      job,
      quote: approvedQuote,
      deliveryEvent,
    });
  } catch (err) {
    next(err);
  }
};

export {
  createJob,
  listJobs,
  getJobById,
  updateJobStatus,
  createQuote,
  deliverJob,
  downloadReceipt,
};
