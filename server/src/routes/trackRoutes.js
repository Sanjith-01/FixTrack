import { Router } from 'express';
import {
  getTrackingDetails,
  submitQuoteDecision,
  downloadPublicReceipt,
} from '../controllers/trackController.js';
import validate from '../middleware/validate.js';
import { quoteDecisionSchema } from '../validators/schemas.js';

const router = Router();

router.get('/:trackingToken', getTrackingDetails);
router.post('/:trackingToken/decision', validate(quoteDecisionSchema), submitQuoteDecision);
router.get('/:trackingToken/receipt', downloadPublicReceipt);

export default router;
