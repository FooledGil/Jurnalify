import { Request, Response } from 'express';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  askJournalClarification,
  generateStructuredActivityNoteDraft,
  generateStructuredJournalDraft,
  refineJournalText
} from './ai.service';

export const generateJournalAiHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await generateStructuredJournalDraft(req.body);
  return sendSuccess(res, data, 'Draf jurnal AI berhasil disusun');
});

export const generateActivityNoteAiHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await generateStructuredActivityNoteDraft(req.body);
  return sendSuccess(res, data, 'Draf catatan kegiatan berhasil disusun');
});

export const refineTextAiHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await refineJournalText(req.body.text, req.body.fieldType);
  return sendSuccess(res, data, 'Teks berhasil diperhalus menjadi bahasa formal');
});

export const askClarificationAiHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await askJournalClarification(req.body.rawNote);
  return sendSuccess(res, data, 'Pemeriksaan kelengkapan catatan berhasil dijalankan');
});
