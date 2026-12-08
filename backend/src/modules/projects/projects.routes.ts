import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import {
  createProjectHandler,
  createTemplateHandler,
  deleteProjectHandler,
  deleteTemplateHandler,
  listProjectsHandler,
  listTemplatesHandler,
  updateProjectHandler,
  updateTemplateHandler
} from './projects.controller';
import {
  createProjectSchema,
  createTemplateSchema,
  updateProjectSchema,
  updateTemplateSchema
} from './projects.schema';

export const projectsRouter = Router();
projectsRouter.use(authenticate);
projectsRouter.get('/', listProjectsHandler);
projectsRouter.post('/', validate({ body: createProjectSchema }), createProjectHandler);
projectsRouter.patch('/:id', validate({ body: updateProjectSchema }), updateProjectHandler);
projectsRouter.delete('/:id', deleteProjectHandler);

export const templatesRouter = Router();
templatesRouter.use(authenticate);
templatesRouter.get('/', listTemplatesHandler);
templatesRouter.post('/', validate({ body: createTemplateSchema }), createTemplateHandler);
templatesRouter.patch('/:id', validate({ body: updateTemplateSchema }), updateTemplateHandler);
templatesRouter.delete('/:id', deleteTemplateHandler);
