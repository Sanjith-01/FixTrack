import { Router } from 'express';
import {
  createJob,
  listJobs,
  getJobById,
  updateJobStatus,
  createQuote,
  deliverJob,
  downloadReceipt,
} from '../controllers/jobController.js';
import authenticateShop from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import {
  createJobSchema,
  updateStatusSchema,
  createQuoteSchema,
  deliverJobSchema,
} from '../validators/schemas.js';

const router = Router();

router.use(authenticateShop);

router.post('/', validate(createJobSchema), createJob);
router.get('/', listJobs);
router.get('/:id', getJobById);
router.patch('/:id/status', validate(updateStatusSchema), updateJobStatus);
router.post('/:id/quotes', validate(createQuoteSchema), createQuote);
router.post('/:id/deliver', validate(deliverJobSchema), deliverJob);
router.get('/:id/receipt', downloadReceipt);

export default router;
