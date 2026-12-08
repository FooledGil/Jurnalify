import { Router } from 'express';
import multer from 'multer';
import { authenticate } from '../../middlewares/auth.middleware';
import {
  deleteAttachmentHandler,
  listAttachmentsHandler,
  serveAttachmentFileHandler,
  uploadAttachmentHandler
} from './attachments.controller';
import { MAX_UPLOAD_SIZE_BYTES } from './attachments.service';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_SIZE_BYTES,
    files: 1
  }
});

const router = Router();

router.get('/:id/file', serveAttachmentFileHandler);

router.get('/', authenticate, listAttachmentsHandler);
router.post('/', authenticate, upload.single('file'), uploadAttachmentHandler);
router.delete('/:id', authenticate, deleteAttachmentHandler);

export default router;
