import { Request, Response } from 'express';
import { DocumentFormat, DocumentType } from '@prisma/client';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  generateOfficialDocument,
  getDocumentById,
  getDocumentDownloadStream,
  getDocumentTemplatesCatalog,
  listDocumentHistory,
  previewDocument
} from './documents.service';

export const getDocumentTemplatesHandler = asyncHandler(async (_req: Request, res: Response) => {
  const data = getDocumentTemplatesCatalog();
  return sendSuccess(res, data, 'Daftar template dokumen PKL berhasil dimuat');
});

export const previewDocumentHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await previewDocument(req.user!, req.body);
  return sendSuccess(res, data, 'Preview dokumen berhasil disusun');
});

export const generateDocumentHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await generateOfficialDocument(req.user!, req.body, req.ip);
  return sendSuccess(res, data, 'Dokumen PKL berhasil dibuat', 201);
});

export const listDocumentHistoryHandler = asyncHandler(async (req: Request, res: Response) => {
  const result = await listDocumentHistory(req.user!, {
    type: req.query.type as DocumentType | undefined,
    format: req.query.format as DocumentFormat | undefined,
    studentId: typeof req.query.studentId === 'string' ? req.query.studentId : undefined,
    page: req.query.page ? Number(req.query.page) : undefined,
    limit: req.query.limit ? Number(req.query.limit) : undefined
  });
  return sendSuccess(res, result.items, 'Riwayat dokumen berhasil dimuat', 200, result.meta);
});

export const getDocumentByIdHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await getDocumentById(req.user!, req.params.id);
  return sendSuccess(res, data, 'Detail dokumen berhasil dimuat');
});

export const downloadDocumentHandler = asyncHandler(async (req: Request, res: Response) => {
  const { doc, buffer } = await getDocumentDownloadStream(req.user!, req.params.id);
  res.setHeader(
    'Content-Type',
    doc.mimeType || 'application/octet-stream'
  );
  res.setHeader('Content-Length', String(buffer.length));
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${encodeURIComponent(doc.fileName || 'dokumen-pkl')}"`
  );
  return res.status(200).send(buffer);
});
