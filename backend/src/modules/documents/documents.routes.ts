import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import {
  downloadDocumentHandler,
  generateDocumentHandler,
  getDocumentByIdHandler,
  getDocumentTemplatesHandler,
  listDocumentHistoryHandler,
  previewDocumentHandler
} from './documents.controller';
import { documentFiltersSchema, documentHistoryQuerySchema } from './documents.schema';

const router = Router();
router.use(authenticate);

router.get('/templates', getDocumentTemplatesHandler);
router.get('/history', validate({ query: documentHistoryQuerySchema }), listDocumentHistoryHandler);
router.post('/preview', validate({ body: documentFiltersSchema }), previewDocumentHandler);
router.post('/generate', validate({ body: documentFiltersSchema }), generateDocumentHandler);
router.get('/:id', getDocumentByIdHandler);
router.get('/:id/download', downloadDocumentHandler);

export default router;
