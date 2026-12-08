import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import {
  createAttendanceHandler,
  getAttendanceByDateHandler,
  getAttendanceSummaryHandler,
  getMonthlyAttendanceReportHandler,
  listAttendanceHandler,
  listCorrectionsHandler,
  reviewCorrectionHandler,
  submitCorrectionHandler,
  updateAttendanceHandler
} from './attendance.controller';
import {
  attendanceListQuerySchema,
  recordAttendanceSchema,
  reviewCorrectionSchema,
  submitCorrectionSchema,
  updateAttendanceSchema
} from './attendance.schema';

const router = Router();
router.use(authenticate);

router.get('/', validate({ query: attendanceListQuerySchema }), listAttendanceHandler);
router.get('/summary', getAttendanceSummaryHandler);
router.get('/monthly-report', getMonthlyAttendanceReportHandler);
router.get('/corrections', listCorrectionsHandler);
router.post('/corrections', validate({ body: submitCorrectionSchema }), submitCorrectionHandler);
router.patch(
  '/corrections/:id',
  validate({ body: reviewCorrectionSchema }),
  reviewCorrectionHandler
);
router.get('/:date', getAttendanceByDateHandler);
router.post('/', validate({ body: recordAttendanceSchema }), createAttendanceHandler);
router.patch('/:id', validate({ body: updateAttendanceSchema }), updateAttendanceHandler);

export default router;
