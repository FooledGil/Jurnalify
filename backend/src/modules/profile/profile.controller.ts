import { Request, Response } from 'express';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  assignStudentSupervisors,
  getDocumentIdentityData,
  getStudentProfile,
  listSupervisedStudents,
  updateStudentProfile
} from './profile.service';

export const getProfileHandler = asyncHandler(async (req: Request, res: Response) => {
  const studentId = typeof req.query.studentId === 'string' ? req.query.studentId : undefined;
  const data = await getStudentProfile(req.user!, studentId);
  return sendSuccess(res, data, 'Profil PKL berhasil dimuat');
});

export const updateProfileHandler = asyncHandler(async (req: Request, res: Response) => {
  const studentId = typeof req.query.studentId === 'string' ? req.query.studentId : undefined;
  const data = await updateStudentProfile(req.user!, req.body, studentId, req.ip);
  return sendSuccess(res, data, 'Profil PKL berhasil disimpan');
});

export const getProfileDocumentDataHandler = asyncHandler(async (req: Request, res: Response) => {
  const studentId = typeof req.query.studentId === 'string' ? req.query.studentId : undefined;
  const data = await getDocumentIdentityData(req.user!, studentId);
  return sendSuccess(res, data, 'Data identitas dokumen berhasil dimuat');
});

export const listSupervisedStudentsHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await listSupervisedStudents(req.user!);
  return sendSuccess(res, data, 'Daftar peserta bimbingan berhasil dimuat');
});

export const assignSupervisorsHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await assignStudentSupervisors(req.user!, req.params.studentId, req.body, req.ip);
  return sendSuccess(res, data, 'Penugasan pembimbing berhasil diperbarui');
});
