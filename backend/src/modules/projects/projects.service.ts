import { ProjectStatus, Role } from '@prisma/client';
import { getPrisma } from '../../config/database';
import { AuthenticatedUser, resolveAuthorizedStudentProfile } from '../../utils/accessControl';
import { AppError } from '../../utils/AppError';
import { formatIndonesianDate } from '../../utils/dateUtils';

const DEFAULT_SYSTEM_TEMPLATES = [
  {
    name: 'Mempelajari materi',
    category: 'Pembelajaran',
    defaultWorkUnit: 'Pembelajaran dan orientasi teknis',
    promptHint: 'Sebutkan topik/materi yang dipelajari dan latihan yang benar-benar dicoba hari ini.',
    structureHint: 'Mempelajari materi [topik] serta mempraktikkan [latihan yang dilakukan]'
  },
  {
    name: 'Pengembangan antarmuka',
    category: 'Pengembangan',
    defaultWorkUnit: 'Pengembangan antarmuka aplikasi',
    promptHint: 'Tuliskan komponen atau halaman yang dibuat/diperbarui beserta teknologi yang digunakan.',
    structureHint: 'Mengembangkan halaman/komponen [nama fitur] menggunakan [teknologi]'
  },
  {
    name: 'Debugging',
    category: 'Pemeliharaan',
    defaultWorkUnit: 'Pemeliharaan dan perbaikan perangkat lunak',
    promptHint: 'Jelaskan kendala/bug yang ditelusuri dan perbaikan yang dilakukan.',
    structureHint: 'Menelusuri kendala pada [fitur] dan melakukan perbaikan pada [bagian]'
  },
  {
    name: 'Pengujian aplikasi',
    category: 'Pengujian',
    defaultWorkUnit: 'Pengujian kualitas perangkat lunak',
    promptHint: 'Sebutkan skenario atau alur fitur yang diuji serta temuan pengujiannya.',
    structureHint: 'Melakukan pengujian fungsional pada [fitur] dan mencatat hasil pengujian'
  },
  {
    name: 'Dokumentasi',
    category: 'Dokumentasi',
    defaultWorkUnit: 'Penyusunan dokumentasi teknis',
    promptHint: 'Sebutkan dokumen atau panduan yang disusun maupun diperbarui.',
    structureHint: 'Menyusun dan memperbarui dokumentasi [nama dokumen/modul]'
  },
  {
    name: 'Rapat atau briefing',
    category: 'Koordinasi',
    defaultWorkUnit: 'Koordinasi dan komunikasi tim kerja',
    promptHint: 'Tuliskan agenda rapat/briefing dan pembagian tugas yang dibahas.',
    structureHint: 'Mengikuti briefing/rapat koordinasi terkait [topik pembahasan]'
  }
];

export async function ensureSystemTemplatesExist(): Promise<void> {
  const prisma = getPrisma();
  const count = await prisma.workTemplate.count({ where: { isSystem: true } });
  if (count > 0) return;

  for (const tpl of DEFAULT_SYSTEM_TEMPLATES) {
    await prisma.workTemplate.create({
      data: {
        ...tpl,
        studentId: null,
        isSystem: true
      }
    });
  }
}

export async function listProjects(
  actor: AuthenticatedUser,
  params: { status?: ProjectStatus; studentId?: string }
) {
  const profile = await resolveAuthorizedStudentProfile(actor, params.studentId);
  const prisma = getPrisma();

  const projects = await prisma.project.findMany({
    where: {
      studentId: profile.id,
      ...(params.status ? { status: params.status } : {})
    },
    orderBy: [{ status: 'asc' }, { updatedAt: 'desc' }],
    include: {
      activities: {
        orderBy: { date: 'desc' },
        take: 5,
        select: {
          id: true,
          date: true,
          title: true,
          rawNote: true,
          workResult: true,
          status: true
        }
      },
      _count: { select: { activities: true } }
    }
  });

  return projects.map((p) => ({
    ...p,
    formattedStartDate: formatIndonesianDate(p.startDate, false),
    formattedEndDate: p.endDate ? formatIndonesianDate(p.endDate, false) : null,
    latestActivity: p.activities[0]
      ? {
          ...p.activities[0],
          formattedDate: formatIndonesianDate(p.activities[0].date, true)
        }
      : null
  }));
}

export async function createProject(
  actor: AuthenticatedUser,
  input: {
    name: string;
    description?: string | null;
    workUnit?: string | null;
    startDate: string;
    endDate?: string | null;
    status?: ProjectStatus;
  },
  studentId?: string
) {
  if (actor.role !== Role.STUDENT && actor.role !== Role.ADMIN) {
    throw new AppError(403, 'FORBIDDEN', 'Hanya peserta PKL yang dapat membuat proyek pekerjaan');
  }
  const profile = await resolveAuthorizedStudentProfile(actor, studentId);
  const prisma = getPrisma();

  return prisma.project.create({
    data: {
      studentId: profile.id,
      name: input.name,
      description: input.description ?? null,
      workUnit: input.workUnit ?? null,
      startDate: input.startDate,
      endDate: input.endDate ?? null,
      status: input.status ?? ProjectStatus.ACTIVE
    }
  });
}

export async function updateProject(
  actor: AuthenticatedUser,
  projectId: string,
  input: {
    name?: string;
    description?: string | null;
    workUnit?: string | null;
    startDate?: string;
    endDate?: string | null;
    status?: ProjectStatus;
  }
) {
  if (actor.role !== Role.STUDENT && actor.role !== Role.ADMIN) {
    throw new AppError(403, 'FORBIDDEN', 'Hanya peserta PKL yang dapat memperbarui proyek');
  }
  const prisma = getPrisma();
  const existing = await prisma.project.findUnique({ where: { id: projectId } });
  if (!existing) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', 'Proyek tidak ditemukan');
  }

  await resolveAuthorizedStudentProfile(actor, existing.studentId);

  return prisma.project.update({
    where: { id: projectId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.workUnit !== undefined ? { workUnit: input.workUnit } : {}),
      ...(input.startDate !== undefined ? { startDate: input.startDate } : {}),
      ...(input.endDate !== undefined ? { endDate: input.endDate } : {}),
      ...(input.status !== undefined ? { status: input.status } : {})
    }
  });
}

export async function deleteProject(actor: AuthenticatedUser, projectId: string) {
  if (actor.role !== Role.STUDENT && actor.role !== Role.ADMIN) {
    throw new AppError(403, 'FORBIDDEN', 'Hanya peserta PKL yang dapat menghapus proyek');
  }
  const prisma = getPrisma();
  const existing = await prisma.project.findUnique({ where: { id: projectId } });
  if (!existing) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', 'Proyek tidak ditemukan');
  }
  await resolveAuthorizedStudentProfile(actor, existing.studentId);
  await prisma.project.delete({ where: { id: projectId } });
  return { deleted: true };
}

export async function listWorkTemplates(actor: AuthenticatedUser, studentId?: string) {
  await ensureSystemTemplatesExist();
  const profile = await resolveAuthorizedStudentProfile(actor, studentId);
  const prisma = getPrisma();

  return prisma.workTemplate.findMany({
    where: {
      OR: [{ isSystem: true }, { studentId: profile.id }]
    },
    orderBy: [{ isSystem: 'desc' }, { name: 'asc' }]
  });
}

export async function createWorkTemplate(
  actor: AuthenticatedUser,
  input: {
    name: string;
    category: string;
    defaultWorkUnit?: string | null;
    promptHint?: string | null;
    structureHint?: string | null;
  },
  studentId?: string
) {
  if (actor.role !== Role.STUDENT && actor.role !== Role.ADMIN) {
    throw new AppError(403, 'FORBIDDEN', 'Hanya peserta PKL yang dapat membuat template pribadi');
  }
  const profile = await resolveAuthorizedStudentProfile(actor, studentId);
  const prisma = getPrisma();

  return prisma.workTemplate.create({
    data: {
      studentId: profile.id,
      name: input.name,
      category: input.category,
      defaultWorkUnit: input.defaultWorkUnit ?? null,
      promptHint: input.promptHint ?? null,
      structureHint: input.structureHint ?? null,
      isSystem: false
    }
  });
}

export async function updateWorkTemplate(
  actor: AuthenticatedUser,
  templateId: string,
  input: {
    name?: string;
    category?: string;
    defaultWorkUnit?: string | null;
    promptHint?: string | null;
    structureHint?: string | null;
  }
) {
  const prisma = getPrisma();
  const existing = await prisma.workTemplate.findUnique({ where: { id: templateId } });
  if (!existing) {
    throw new AppError(404, 'TEMPLATE_NOT_FOUND', 'Template kegiatan tidak ditemukan');
  }

  if (existing.isSystem && actor.role !== Role.ADMIN) {
    throw new AppError(
      403,
      'SYSTEM_TEMPLATE_READONLY',
      'Template bawaan sistem tidak dapat diubah langsung. Buat template baru sesuai kebutuhanmu.'
    );
  }

  if (existing.studentId) {
    await resolveAuthorizedStudentProfile(actor, existing.studentId);
  }

  return prisma.workTemplate.update({
    where: { id: templateId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.defaultWorkUnit !== undefined ? { defaultWorkUnit: input.defaultWorkUnit } : {}),
      ...(input.promptHint !== undefined ? { promptHint: input.promptHint } : {}),
      ...(input.structureHint !== undefined ? { structureHint: input.structureHint } : {})
    }
  });
}

export async function deleteWorkTemplate(actor: AuthenticatedUser, templateId: string) {
  const prisma = getPrisma();
  const existing = await prisma.workTemplate.findUnique({ where: { id: templateId } });
  if (!existing) {
    throw new AppError(404, 'TEMPLATE_NOT_FOUND', 'Template kegiatan tidak ditemukan');
  }

  if (existing.isSystem && actor.role !== Role.ADMIN) {
    throw new AppError(403, 'SYSTEM_TEMPLATE_READONLY', 'Template bawaan sistem tidak dapat dihapus');
  }

  if (existing.studentId) {
    await resolveAuthorizedStudentProfile(actor, existing.studentId);
  }

  await prisma.workTemplate.delete({ where: { id: templateId } });
  return { deleted: true };
}
