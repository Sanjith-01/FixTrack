import { Router } from 'express';
import { register, login, me } from '../controllers/authController.js';
import authenticateShop from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import { registerSchema, loginSchema } from '../validators/schemas.js';

const router = Router();

router.post('/register', validate(registerSchema), register);
router.post('/login', validate(loginSchema), login);
router.get('/me', authenticateShop, me);

export default router;
