import { Request, Response } from 'express';
import { ProjectStatus } from '@prisma/client';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  createProject,
  createWorkTemplate,
  deleteProject,
  deleteWorkTemplate,
  listProjects,
  listWorkTemplates,
  updateProject,
  updateWorkTemplate
} from './projects.service';

export const listProjectsHandler = asyncHandler(async (req: Request, res: Response) => {
  const status =
    typeof req.query.status === 'string' ? (req.query.status as ProjectStatus) : undefined;
  const studentId = typeof req.query.studentId === 'string' ? req.query.studentId : undefined;
  const data = await listProjects(req.user!, { status, studentId });
  return sendSuccess(res, data, 'Daftar proyek pekerjaan berhasil dimuat');
});

export const createProjectHandler = asyncHandler(async (req: Request, res: Response) => {
  const studentId = typeof req.query.studentId === 'string' ? req.query.studentId : undefined;
  const data = await createProject(req.user!, req.body, studentId);
  return sendSuccess(res, data, 'Proyek baru berhasil dibuat', 201);
});

export const updateProjectHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await updateProject(req.user!, req.params.id, req.body);
  return sendSuccess(res, data, 'Proyek berhasil diperbarui');
});

export const deleteProjectHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await deleteProject(req.user!, req.params.id);
  return sendSuccess(res, data, 'Proyek berhasil dihapus');
});

export const listTemplatesHandler = asyncHandler(async (req: Request, res: Response) => {
  const studentId = typeof req.query.studentId === 'string' ? req.query.studentId : undefined;
  const data = await listWorkTemplates(req.user!, studentId);
  return sendSuccess(res, data, 'Daftar template kegiatan berhasil dimuat');
});

export const createTemplateHandler = asyncHandler(async (req: Request, res: Response) => {
  const studentId = typeof req.query.studentId === 'string' ? req.query.studentId : undefined;
  const data = await createWorkTemplate(req.user!, req.body, studentId);
  return sendSuccess(res, data, 'Template kegiatan berhasil dibuat', 201);
});

export const updateTemplateHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await updateWorkTemplate(req.user!, req.params.id, req.body);
  return sendSuccess(res, data, 'Template kegiatan berhasil diperbarui');
});

export const deleteTemplateHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await deleteWorkTemplate(req.user!, req.params.id);
  return sendSuccess(res, data, 'Template kegiatan berhasil dihapus');
});
