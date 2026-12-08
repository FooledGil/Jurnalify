import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import {
  createActivityHandler,
  deleteActivityHandler,
  getActivityHandler,
  listActivitiesHandler,
  updateActivityHandler
} from './activities.controller';
import {
  createActivitySchema,
  listActivitiesQuerySchema,
  updateActivitySchema
} from './activities.schema';

const router = Router();
router.use(authenticate);

router.get('/', validate({ query: listActivitiesQuerySchema }), listActivitiesHandler);
router.get('/:id', getActivityHandler);
router.post('/', validate({ body: createActivitySchema }), createActivityHandler);
router.patch('/:id', validate({ body: updateActivitySchema }), updateActivityHandler);
router.delete('/:id', deleteActivityHandler);

export default router;
