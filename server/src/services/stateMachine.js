import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import JobEvent from '../models/JobEvent.js';
import { AppError } from '../middleware/errorHandler.js';

const TRANSITIONS = {
  RECEIVED: {
    DIAGNOSING: 'SHOP',
    QUOTE_SENT: 'SHOP',
    CANCELLED: 'SHOP',
  },
  DIAGNOSING: {
    QUOTE_SENT: 'SHOP',
    CANCELLED: 'SHOP',
  },
  QUOTE_SENT: {
    APPROVED: 'CUSTOMER',
    REJECTED: 'CUSTOMER',
    QUOTE_SENT: 'SHOP',
  },
  APPROVED: {
    IN_PROGRESS: 'SHOP',
    QUOTE_SENT: 'SHOP',
  },
  REJECTED: {
    QUOTE_SENT: 'SHOP',
    CANCELLED: 'SHOP',
  },
  IN_PROGRESS: {
    READY: 'SHOP',
    QUOTE_SENT: 'SHOP',
  },
  READY: {
    DELIVERED: 'SHOP',
  },
  DELIVERED: {},
  CANCELLED: {},
};

const getAllowedNextStatuses = (currentStatus) => {
  return Object.keys(TRANSITIONS[currentStatus] || {});
};

const getAllowedShopDirectStatuses = (currentStatus) => {
  const allowed = TRANSITIONS[currentStatus] || {};
  return Object.keys(allowed).filter(
    (nextStatus) =>
      allowed[nextStatus] === 'SHOP' &&
      nextStatus !== 'QUOTE_SENT' &&
      nextStatus !== 'DELIVERED'
  );
};

const transitionJobStatus = async ({
  job,
  toStatus,
  actor,
  note = '',
  otpVerified = false,
  approvedAmountPaise = null,
}) => {
  const fromStatus = job.status;
  const allowedForState = TRANSITIONS[fromStatus];

  if (!allowedForState || !allowedForState[toStatus]) {
    throw new AppError(
      `Illegal status transition from ${fromStatus} to ${toStatus}`,
      400
    );
  }

  const requiredActor = allowedForState[toStatus];
  if (actor !== requiredActor) {
    throw new AppError(
      `Transition from ${fromStatus} to ${toStatus} must be performed by ${requiredActor}`,
      400
    );
  }

  if (toStatus === 'DELIVERED' && !otpVerified) {
    throw new AppError(
      'Transition to DELIVERED requires valid customer OTP verification',
      400
    );
  }

  if (toStatus === 'READY') {
    const otp = String(crypto.randomInt(1000, 10000));
    const otpHash = await bcrypt.hash(otp, 10);
    job.deliveryOtpHash = otpHash;
    job.deliveryOtpPlain = otp;
  }

  if (toStatus === 'DELIVERED') {
    job.deliveryOtpPlain = undefined;
  }

  if (toStatus === 'APPROVED' && approvedAmountPaise !== null) {
    job.approvedAmountPaise = approvedAmountPaise;
  }

  job.status = toStatus;
  await job.save();

  const event = await JobEvent.create({
    jobId: job._id,
    fromStatus,
    toStatus,
    actor,
    note: note || `Status updated to ${toStatus}`,
  });

  return { job, event };
};

export {
  TRANSITIONS,
  getAllowedNextStatuses,
  getAllowedShopDirectStatuses,
  transitionJobStatus,
};
