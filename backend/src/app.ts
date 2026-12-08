import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { env } from './config/env';
import { errorHandler, notFoundHandler } from './middlewares/error.middleware';
import activitiesRouter from './modules/activities/activities.routes';
import activityNotesRouter from './modules/activityNotes/activityNotes.routes';
import aiRouter from './modules/ai/ai.routes';
import attachmentsRouter from './modules/attachments/attachments.routes';
import attendanceRouter from './modules/attendance/attendance.routes';
import authRouter from './modules/auth/auth.routes';
import calendarRouter from './modules/calendar/calendar.routes';
import { dashboardRouter, reportsRouter } from './modules/dashboard/dashboard.routes';
import documentsRouter from './modules/documents/documents.routes';
import journalsRouter from './modules/journals/journals.routes';
import { profileRouter, studentsRouter } from './modules/profile/profile.routes';
import { projectsRouter, templatesRouter } from './modules/projects/projects.routes';
import { sendSuccess } from './utils/apiResponse';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' }
    })
  );

  const allowedOrigins = env.CORS_ORIGIN.split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
          callback(null, true);
        } else {
          callback(null, false);
        }
      },
      credentials: true,
      exposedHeaders: ['Content-Disposition']
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  const globalLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: env.NODE_ENV === 'test' ? 2000 : 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Terlalu banyak permintaan. Silakan tunggu sebentar.',
        details: []
      }
    }
  });

  app.use('/api/v1', globalLimiter);

  app.get('/api/v1/health', (_req, res) => {
    return sendSuccess(
      res,
      {
        status: 'OK',
        service: 'Jurnal PKL Smart API',
        version: '1.0.0',
        timestamp: new Date().toISOString()
      },
      'Layanan berjalan normal'
    );
  });

  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/profile', profileRouter);
  app.use('/api/v1/students', studentsRouter);
  app.use('/api/v1/calendar', calendarRouter);
  app.use('/api/v1/attendance', attendanceRouter);
  app.use('/api/v1/journals', journalsRouter);
  app.use('/api/v1/activities', activitiesRouter);
  app.use('/api/v1/ai', aiRouter);
  app.use('/api/v1/projects', projectsRouter);
  app.use('/api/v1/templates', templatesRouter);
  app.use('/api/v1/activity-notes', activityNotesRouter);
  app.use('/api/v1/attachments', attachmentsRouter);
  app.use('/api/v1/documents', documentsRouter);
  app.use('/api/v1/dashboard', dashboardRouter);
  app.use('/api/v1/reports', reportsRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
