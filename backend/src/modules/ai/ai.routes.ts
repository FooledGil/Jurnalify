import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../../config/env';
import { authenticate } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import {
  askClarificationAiHandler,
  generateActivityNoteAiHandler,
  generateJournalAiHandler,
  refineTextAiHandler
} from './ai.controller';
import {
  askClarificationInputSchema,
  generateActivityNoteInputSchema,
  generateJournalInputSchema,
  refineTextInputSchema
} from './ai.schema';

const router = Router();

const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: env.NODE_ENV === 'test' ? 500 : 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'AI_RATE_LIMIT_EXCEEDED',
      message: 'Terlalu banyak permintaan AI dalam satu menit. Silakan tunggu sebentar.',
      details: []
    }
  }
});

router.use(authenticate);
router.use(aiLimiter);

router.post(
  '/generate-journal',
  validate({ body: generateJournalInputSchema }),
  generateJournalAiHandler
);
router.post(
  '/generate-activity-note',
  validate({ body: generateActivityNoteInputSchema }),
  generateActivityNoteAiHandler
);
router.post('/refine-text', validate({ body: refineTextInputSchema }), refineTextAiHandler);
router.post(
  '/ask-clarification',
  validate({ body: askClarificationInputSchema }),
  askClarificationAiHandler
);

export default router;
