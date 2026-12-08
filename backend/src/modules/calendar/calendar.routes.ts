import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import {
  createHolidayHandler,
  deleteHolidayHandler,
  getCalendarDayHandler,
  getCalendarMonthHandler,
  getHolidaysHandler,
  getWorkdaysHandler,
  updateWorkdaysHandler
} from './calendar.controller';
import {
  createHolidaySchema,
  dayQuerySchema,
  monthQuerySchema,
  updateWorkdaysSchema
} from './calendar.schema';

const router = Router();
router.use(authenticate);

router.get('/month', validate({ query: monthQuerySchema }), getCalendarMonthHandler);
router.get('/day', validate({ query: dayQuerySchema }), getCalendarDayHandler);
router.get('/workdays', getWorkdaysHandler);
router.put('/workdays', validate({ body: updateWorkdaysSchema }), updateWorkdaysHandler);
router.get('/holidays', getHolidaysHandler);
router.post('/holidays', validate({ body: createHolidaySchema }), createHolidayHandler);
router.delete('/holidays/:id', deleteHolidayHandler);

export default router;
