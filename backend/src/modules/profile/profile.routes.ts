import { Router } from 'express';
import { Role } from '@prisma/client';
import { authenticate, requireRoles } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import {
  assignSupervisorsHandler,
  getProfileDocumentDataHandler,
  getProfileHandler,
  listSupervisedStudentsHandler,
  updateProfileHandler
} from './profile.controller';
import { assignSupervisorsSchema, updateProfileSchema } from './profile.schema';

export const profileRouter = Router();
profileRouter.use(authenticate);

profileRouter.get('/', getProfileHandler);
profileRouter.put('/', validate({ body: updateProfileSchema }), updateProfileHandler);
profileRouter.get('/document-data', getProfileDocumentDataHandler);

export const studentsRouter = Router();
studentsRouter.use(authenticate);

studentsRouter.get(
  '/',
  requireRoles(Role.INSTRUCTOR, Role.TEACHER, Role.ADMIN),
  listSupervisedStudentsHandler
);
studentsRouter.patch(
  '/:studentId/assign',
  requireRoles(Role.ADMIN),
  validate({ body: assignSupervisorsSchema }),
  assignSupervisorsHandler
);
