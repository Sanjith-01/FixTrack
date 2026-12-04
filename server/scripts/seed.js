import 'dotenv/config';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import connectDB from '../src/config/db.js';
import Shop from '../src/models/Shop.js';
import JobCard from '../src/models/JobCard.js';
import Quote from '../src/models/Quote.js';
import JobEvent from '../src/models/JobEvent.js';

const seed = async () => {
  await connectDB();

  const demoEmail = 'demo@fixtrack.app';
  const existingShop = await Shop.findOne({ email: demoEmail });

  if (existingShop) {
    const existingJobs = await JobCard.find({ shopId: existingShop._id }).select('_id');
    const jobIds = existingJobs.map((j) => j._id);
    if (jobIds.length > 0) {
      await Quote.deleteMany({ jobId: { $in: jobIds } });
      await JobEvent.deleteMany({ jobId: { $in: jobIds } });
      await JobCard.deleteMany({ shopId: existingShop._id });
    }
    await Shop.deleteOne({ _id: existingShop._id });
  }

  const passwordHash = await bcrypt.hash('Demo@1234', 10);
  const shop = await Shop.create({
    shopName: 'VoltCare Electronics & Repair',
    ownerName: 'Arjun Mehta',
    email: demoEmail,
    phone: '+91 98765 43210',
    passwordHash,
    category: 'ELECTRONICS',
    address: 'Shop 14, Tech Plaza, 100 Feet Road, Indiranagar, Bengaluru 560038',
  });

  const now = Date.now();
  const hoursAgo = (h) => new Date(now - h * 60 * 60 * 1000);
  const daysFromNow = (d) => new Date(now + d * 24 * 60 * 60 * 1000);

  const job1 = await JobCard.create({
    jobNumber: 'FT-1001',
    trackingToken: crypto.randomBytes(16).toString('hex'),
    shopId: shop._id,
    customerName: 'Rohan Sharma',
    customerPhone: '+91 98111 22334',
    itemTitle: 'MacBook Pro 14" M2',
    issueDescription: 'USB-C charging port intermittent and battery draining rapidly under load.',
    status: 'QUOTE_SENT',
    currentQuoteVersion: 2,
    approvedAmountPaise: 0,
    estimatedReadyAt: daysFromNow(2),
  });

  await Quote.create([
    {
      jobId: job1._id,
      version: 1,
      items: [
        { description: 'Logic Board USB-C Controller Replacement', amountPaise: 420000 },
        { description: 'Thermal Paste & Internal Dust Cleanup', amountPaise: 80000 },
      ],
      totalPaise: 500000,
      status: 'SUPERSEDED',
      createdAt: hoursAgo(18),
      updatedAt: hoursAgo(12),
    },
    {
      jobId: job1._id,
      version: 2,
      items: [
        { description: 'USB-C Daughterboard Module (OEM)', amountPaise: 240000 },
        { description: 'Diagnostic & Micro-Soldering Labor', amountPaise: 90000 },
        { description: 'Thermal Paste & Internal Cleanup', amountPaise: 50000 },
      ],
      totalPaise: 380000,
      status: 'PENDING',
      createdAt: hoursAgo(6),
      updatedAt: hoursAgo(6),
    },
  ]);

  await JobEvent.create([
    {
      jobId: job1._id,
      fromStatus: null,
      toStatus: 'RECEIVED',
      actor: 'SHOP',
      note: 'Job card created and laptop checked in',
      createdAt: hoursAgo(22),
      updatedAt: hoursAgo(22),
    },
    {
      jobId: job1._id,
      fromStatus: 'RECEIVED',
      toStatus: 'DIAGNOSING',
      actor: 'SHOP',
      note: 'Power rail and USB-C port diagnostics started',
      createdAt: hoursAgo(20),
      updatedAt: hoursAgo(20),
    },
    {
      jobId: job1._id,
      fromStatus: 'DIAGNOSING',
      toStatus: 'QUOTE_SENT',
      actor: 'SHOP',
      note: 'Quote v1 sent for Rs. 5000.00',
      createdAt: hoursAgo(18),
      updatedAt: hoursAgo(18),
    },
    {
      jobId: job1._id,
      fromStatus: 'QUOTE_SENT',
      toStatus: 'QUOTE_SENT',
      actor: 'SHOP',
      note: 'Revised Quote v2 sent with OEM daughterboard option (Rs. 3800.00)',
      createdAt: hoursAgo(6),
      updatedAt: hoursAgo(6),
    },
  ]);

  const job2 = await JobCard.create({
    jobNumber: 'FT-1002',
    trackingToken: crypto.randomBytes(16).toString('hex'),
    shopId: shop._id,
    customerName: 'Priya Nair',
    customerPhone: '+91 98450 55667',
    itemTitle: 'Sony WH-1000XM5 Headphones',
    issueDescription: 'Left earcup hinge cracked and ANC microphone producing static noise.',
    status: 'IN_PROGRESS',
    currentQuoteVersion: 1,
    approvedAmountPaise: 225000,
    estimatedReadyAt: daysFromNow(1),
  });

  await Quote.create({
    jobId: job2._id,
    version: 1,
    items: [
      { description: 'Left Swivel Hinge Assembly', amountPaise: 145000 },
      { description: 'ANC Feedback Mic Re-soldering & Calibration', amountPaise: 80000 },
    ],
    totalPaise: 225000,
    status: 'APPROVED',
    customerNote: 'Please proceed with original matte black hinge.',
    decidedAt: hoursAgo(10),
    createdAt: hoursAgo(14),
    updatedAt: hoursAgo(10),
  });

  await JobEvent.create([
    {
      jobId: job2._id,
      fromStatus: null,
      toStatus: 'RECEIVED',
      actor: 'SHOP',
      note: 'Headphones received with carrying case',
      createdAt: hoursAgo(16),
      updatedAt: hoursAgo(16),
    },
    {
      jobId: job2._id,
      fromStatus: 'RECEIVED',
      toStatus: 'QUOTE_SENT',
      actor: 'SHOP',
      note: 'Quote v1 sent for Rs. 2250.00',
      createdAt: hoursAgo(14),
      updatedAt: hoursAgo(14),
    },
    {
      jobId: job2._id,
      fromStatus: 'QUOTE_SENT',
      toStatus: 'APPROVED',
      actor: 'CUSTOMER',
      note: 'Quote v1 approved by customer: Please proceed with original matte black hinge.',
      createdAt: hoursAgo(10),
      updatedAt: hoursAgo(10),
    },
    {
      jobId: job2._id,
      fromStatus: 'APPROVED',
      toStatus: 'IN_PROGRESS',
      actor: 'SHOP',
      note: 'Hinge assembly replacement underway on bench #2',
      createdAt: hoursAgo(4),
      updatedAt: hoursAgo(4),
    },
  ]);

  const readyOtp = '4829';
  const readyOtpHash = await bcrypt.hash(readyOtp, 10);

  const job3 = await JobCard.create({
    jobNumber: 'FT-1003',
    trackingToken: crypto.randomBytes(16).toString('hex'),
    shopId: shop._id,
    customerName: 'Vikram Iyer',
    customerPhone: '+91 99001 77889',
    itemTitle: 'iPhone 14 Pro',
    issueDescription: 'OLED display shattered after drop; Face ID sensors intact.',
    status: 'READY',
    currentQuoteVersion: 1,
    approvedAmountPaise: 1450000,
    deliveryOtpHash: readyOtpHash,
    deliveryOtpPlain: readyOtp,
    estimatedReadyAt: hoursAgo(1),
  });

  await Quote.create({
    jobId: job3._id,
    version: 1,
    items: [
      { description: 'Super Retina XDR OLED Display Panel', amountPaise: 1250000 },
      { description: 'Water-Resistance Seal & TrueTone Programming', amountPaise: 200000 },
    ],
    totalPaise: 1450000,
    status: 'APPROVED',
    customerNote: 'Approved. Will pick up this evening.',
    decidedAt: hoursAgo(26),
    createdAt: hoursAgo(28),
    updatedAt: hoursAgo(26),
  });

  await JobEvent.create([
    {
      jobId: job3._id,
      fromStatus: null,
      toStatus: 'RECEIVED',
      actor: 'SHOP',
      note: 'Device checked in; SIM tray removed by customer',
      createdAt: hoursAgo(30),
      updatedAt: hoursAgo(30),
    },
    {
      jobId: job3._id,
      fromStatus: 'RECEIVED',
      toStatus: 'QUOTE_SENT',
      actor: 'SHOP',
      note: 'Quote v1 sent for Rs. 14500.00',
      createdAt: hoursAgo(28),
      updatedAt: hoursAgo(28),
    },
    {
      jobId: job3._id,
      fromStatus: 'QUOTE_SENT',
      toStatus: 'APPROVED',
      actor: 'CUSTOMER',
      note: 'Quote v1 approved by customer: Approved. Will pick up this evening.',
      createdAt: hoursAgo(26),
      updatedAt: hoursAgo(26),
    },
    {
      jobId: job3._id,
      fromStatus: 'APPROVED',
      toStatus: 'IN_PROGRESS',
      actor: 'SHOP',
      note: 'Display replacement and TrueTone transfer started',
      createdAt: hoursAgo(20),
      updatedAt: hoursAgo(20),
    },
    {
      jobId: job3._id,
      fromStatus: 'IN_PROGRESS',
      toStatus: 'READY',
      actor: 'SHOP',
      note: 'All display, touch, and Face ID QC checks passed. Ready for pickup.',
      createdAt: hoursAgo(2),
      updatedAt: hoursAgo(2),
    },
  ]);

  const deliveredOtpHash = await bcrypt.hash('7391', 10);

  const job4 = await JobCard.create({
    jobNumber: 'FT-1004',
    trackingToken: crypto.randomBytes(16).toString('hex'),
    shopId: shop._id,
    customerName: 'Ananya Verma',
    customerPhone: '+91 97312 33445',
    itemTitle: 'PlayStation 5 DualSense & HDMI Port',
    issueDescription: 'Console HDMI port bent pins with no video output on TV.',
    status: 'DELIVERED',
    currentQuoteVersion: 1,
    approvedAmountPaise: 320000,
    deliveryOtpHash: deliveredOtpHash,
    estimatedReadyAt: hoursAgo(24),
  });

  await Quote.create({
    jobId: job4._id,
    version: 1,
    items: [
      { description: 'HDMI 2.1 Port Replacement (Micro-Soldering)', amountPaise: 240000 },
      { description: 'Liquid Metal Re-application & Fan Service', amountPaise: 80000 },
    ],
    totalPaise: 320000,
    status: 'APPROVED',
    customerNote: 'Great, please test 4K 120Hz output before closing.',
    decidedAt: hoursAgo(44),
    createdAt: hoursAgo(46),
    updatedAt: hoursAgo(44),
  });

  await JobEvent.create([
    {
      jobId: job4._id,
      fromStatus: null,
      toStatus: 'RECEIVED',
      actor: 'SHOP',
      note: 'PS5 console received at front desk',
      createdAt: hoursAgo(48),
      updatedAt: hoursAgo(48),
    },
    {
      jobId: job4._id,
      fromStatus: 'RECEIVED',
      toStatus: 'QUOTE_SENT',
      actor: 'SHOP',
      note: 'Quote v1 sent for Rs. 3200.00',
      createdAt: hoursAgo(46),
      updatedAt: hoursAgo(46),
    },
    {
      jobId: job4._id,
      fromStatus: 'QUOTE_SENT',
      toStatus: 'APPROVED',
      actor: 'CUSTOMER',
      note: 'Quote v1 approved by customer: Great, please test 4K 120Hz output before closing.',
      createdAt: hoursAgo(44),
      updatedAt: hoursAgo(44),
    },
    {
      jobId: job4._id,
      fromStatus: 'APPROVED',
      toStatus: 'IN_PROGRESS',
      actor: 'SHOP',
      note: 'HDMI 2.1 port replaced and verified at 4K 120Hz',
      createdAt: hoursAgo(36),
      updatedAt: hoursAgo(36),
    },
    {
      jobId: job4._id,
      fromStatus: 'IN_PROGRESS',
      toStatus: 'READY',
      actor: 'SHOP',
      note: 'Ready for customer pickup',
      createdAt: hoursAgo(26),
      updatedAt: hoursAgo(26),
    },
    {
      jobId: job4._id,
      fromStatus: 'READY',
      toStatus: 'DELIVERED',
      actor: 'SHOP',
      note: 'Pickup OTP verified and item delivered to customer',
      createdAt: hoursAgo(22),
      updatedAt: hoursAgo(22),
    },
  ]);

  console.log('Seed completed successfully!');
  console.log(`Demo Shop Login: ${demoEmail} / Demo@1234`);
  console.log(`FT-1001 (QUOTE_SENT): track.html?token=${job1.trackingToken}`);
  console.log(`FT-1002 (IN_PROGRESS): track.html?token=${job2.trackingToken}`);
  console.log(`FT-1003 (READY, OTP=${readyOtp}): track.html?token=${job3.trackingToken}`);
  console.log(`FT-1004 (DELIVERED): track.html?token=${job4.trackingToken}`);

  await mongoose.disconnect();
};

seed().catch(async (err) => {
  console.error('Seed failed:', err.message);
  await mongoose.disconnect();
  process.exit(1);
});
