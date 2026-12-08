import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import {
  approveJournalHandler,
  completeJournalHandler,
  createJournalHandler,
  deleteJournalHandler,
  getJournalByDateHandler,
  getJournalByIdHandler,
  listJournalsHandler,
  reviseJournalHandler,
  updateJournalHandler
} from './journals.controller';
import {
  approveJournalSchema,
  createJournalSchema,
  listJournalsQuerySchema,
  reviseJournalSchema,
  updateJournalSchema
} from './journals.schema';

const router = Router();
router.use(authenticate);

router.get('/', validate({ query: listJournalsQuerySchema }), listJournalsHandler);
router.get('/by-date/:date', getJournalByDateHandler);
router.get('/:id', getJournalByIdHandler);
router.post('/', validate({ body: createJournalSchema }), createJournalHandler);
router.patch('/:id', validate({ body: updateJournalSchema }), updateJournalHandler);
router.delete('/:id', deleteJournalHandler);
router.post('/:id/complete', completeJournalHandler);
router.post('/:id/approve', validate({ body: approveJournalSchema }), approveJournalHandler);
router.post('/:id/revise', validate({ body: reviseJournalSchema }), reviseJournalHandler);

export default router;
