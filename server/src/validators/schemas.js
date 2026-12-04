import { z } from 'zod';
import { JOB_STATUSES } from '../models/JobCard.js';

export const registerSchema = z.object({
  shopName: z.string().trim().min(2, 'Shop name must be at least 2 characters').max(100),
  ownerName: z.string().trim().min(2, 'Owner name must be at least 2 characters').max(100),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  phone: z.string().trim().min(7, 'Valid phone number is required').max(20),
  category: z.enum(['ELECTRONICS', 'TAILOR', 'BIKE', 'APPLIANCE'], {
    errorMap: () => ({ message: 'Category must be ELECTRONICS, TAILOR, BIKE, or APPLIANCE' }),
  }),
  address: z.string().trim().min(5, 'Shop address is required').max(250),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const createJobSchema = z.object({
  customerName: z.string().trim().min(2, 'Customer name is required').max(100),
  customerPhone: z.string().trim().min(7, 'Customer phone is required').max(20),
  itemTitle: z.string().trim().min(2, 'Item title is required').max(150),
  issueDescription: z.string().trim().min(3, 'Issue description is required').max(1000),
  estimatedReadyAt: z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine(
      (val) => !val || !Number.isNaN(Date.parse(val)),
      'Estimated ready date must be a valid date'
    ),
});

export const updateStatusSchema = z.object({
  status: z.enum(JOB_STATUSES, {
    errorMap: () => ({ message: 'Invalid job status' }),
  }),
  note: z.string().trim().max(500).optional(),
});

export const createQuoteSchema = z.object({
  items: z
    .array(
      z.object({
        description: z.string().trim().min(1, 'Item description is required').max(200),
        amountPaise: z
          .number({ invalid_type_error: 'Amount must be an integer in paise' })
          .int('Amount must be an integer in paise')
          .nonnegative('Amount cannot be negative'),
      })
    )
    .min(1, 'At least one quote item is required'),
  note: z.string().trim().max(500).optional(),
});

export const deliverJobSchema = z.object({
  otp: z
    .string()
    .trim()
    .regex(/^\d{4}$/, 'OTP must be a 4-digit code'),
});

export const quoteDecisionSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED'], {
    errorMap: () => ({ message: 'Decision must be APPROVED or REJECTED' }),
  }),
  customerNote: z.string().trim().max(500).optional(),
});
