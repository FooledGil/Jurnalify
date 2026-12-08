import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import {
  changePasswordHandler,
  loginHandler,
  logoutHandler,
  meHandler,
  refreshHandler,
  registerHandler
} from './auth.controller';
import { changePasswordSchema, loginSchema, registerSchema } from './auth.schema';

const router = Router();

router.post('/register', validate({ body: registerSchema }), registerHandler);
router.post('/login', validate({ body: loginSchema }), loginHandler);
router.post('/refresh', refreshHandler);
router.post('/logout', logoutHandler);
router.get('/me', authenticate, meHandler);
router.post(
  '/change-password',
  authenticate,
  validate({ body: changePasswordSchema }),
  changePasswordHandler
);

export default router;
