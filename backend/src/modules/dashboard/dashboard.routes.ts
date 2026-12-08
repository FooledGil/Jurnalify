import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware';
import {
  attendanceReportHandler,
  dashboardSummaryHandler,
  journalCompletenessReportHandler,
  monthlyReportHandler,
  recentActivitiesHandler
} from './dashboard.controller';

export const dashboardRouter = Router();
dashboardRouter.use(authenticate);
dashboardRouter.get('/summary', dashboardSummaryHandler);
dashboardRouter.get('/recent-activities', recentActivitiesHandler);

export const reportsRouter = Router();
reportsRouter.use(authenticate);
reportsRouter.get('/monthly', monthlyReportHandler);
reportsRouter.get('/attendance', attendanceReportHandler);
reportsRouter.get('/journal-completeness', journalCompletenessReportHandler);
