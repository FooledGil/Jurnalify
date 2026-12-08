import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import {
  createActivityNoteHandler,
  deleteActivityNoteHandler,
  getActivityNoteHandler,
  listActivityNotesHandler,
  updateActivityNoteHandler
} from './activityNotes.controller';
import { createActivityNoteSchema, updateActivityNoteSchema } from './activityNotes.schema';

const router = Router();
router.use(authenticate);

router.get('/', listActivityNotesHandler);
router.get('/:id', getActivityNoteHandler);
router.post('/', validate({ body: createActivityNoteSchema }), createActivityNoteHandler);
router.patch('/:id', validate({ body: updateActivityNoteSchema }), updateActivityNoteHandler);
router.delete('/:id', deleteActivityNoteHandler);

export default router;
