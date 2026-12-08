import { Role } from '@prisma/client';
import { getPrisma } from '../../config/database';
import {
  AuthenticatedUser,
  resolveAuthorizedStudentProfile,
  StudentProfileWithSchedule
} from '../../utils/accessControl';
import { AppError } from '../../utils/AppError';
import { recordAuditLog } from '../../utils/audit';
import { AssignSupervisorsInput, UpdateProfileInput } from './profile.schema';

const REQUIRED_PROFILE_FIELDS: Array<{
  key: keyof StudentProfileWithSchedule;
  label: string;
}> = [
  { key: 'fullName', label: 'Nama lengkap' },
  { key: 'nisn', label: 'NISN / Identitas peserta' },
  { key: 'className', label: 'Kelas' },
  { key: 'expertiseProgram', label: 'Konsentrasi keahlian' },
  { key: 'schoolName', label: 'Sekolah' },
  { key: 'schoolAddress', label: 'Alamat sekolah' },
  { key: 'companyName', label: 'Nama dunia kerja' },
  { key: 'businessField', label: 'Bidang usaha' },
  { key: 'companyAddress', label: 'Alamat dunia kerja' },
  { key: 'companyPhone', label: 'Nomor telepon dunia kerja' },
  { key: 'instructorName', label: 'Nama instruktur' },
  { key: 'teacherName', label: 'Nama guru pembimbing' },
  { key: 'pklStartDate', label: 'Tanggal mulai PKL' },
  { key: 'pklEndDate', label: 'Tanggal selesai PKL' }
];

export function computeProfileCompleteness(profile: StudentProfileWithSchedule) {
  const missingFields: Array<{ key: string; label: string }> = [];
  let filled = 0;

  for (const f of REQUIRED_PROFILE_FIELDS) {
    const val = profile[f.key];
    if (typeof val === 'string' && val.trim().length > 0) {
      filled++;
    } else {
      missingFields.push({ key: String(f.key), label: f.label });
    }
  }

  const total = REQUIRED_PROFILE_FIELDS.length;
  const percentage = Math.round((filled / total) * 100);

  return {
    filledCount: filled,
    totalCount: total,
    percentage,
    isComplete: missingFields.length === 0,
    missingFields
  };
}

export async function getStudentProfile(actor: AuthenticatedUser, studentId?: string) {
  const profile = await resolveAuthorizedStudentProfile(actor, studentId);
  const completeness = computeProfileCompleteness(profile);
  return {
    profile,
    completeness
  };
}

export async function updateStudentProfile(
  actor: AuthenticatedUser,
  input: UpdateProfileInput,
  studentId?: string,
  ipAddress?: string
) {
  if (actor.role !== Role.STUDENT && actor.role !== Role.ADMIN) {
    throw new AppError(403, 'FORBIDDEN', 'Hanya peserta PKL atau admin yang dapat mengubah identitas profil');
  }

  const existing = await resolveAuthorizedStudentProfile(actor, studentId);
  const prisma = getPrisma();

  const {
    activeWorkdays,
    startTime,
    endTime,
    specialWorkDates,
    customOffDates,
    ...profileFields
  } = input;

  const updated = await prisma.$transaction(async (tx) => {
    if (profileFields.fullName && actor.role === Role.STUDENT) {
      await tx.user.update({
        where: { id: existing.userId },
        data: { name: profileFields.fullName }
      });
    }

    const updatedProfile = await tx.studentProfile.update({
      where: { id: existing.id },
      data: profileFields,
      include: { workSchedule: true }
    });

    if (
      activeWorkdays !== undefined ||
      startTime !== undefined ||
      endTime !== undefined ||
      specialWorkDates !== undefined ||
      customOffDates !== undefined
    ) {
      const uniqueDays = activeWorkdays
        ? Array.from(new Set(activeWorkdays)).sort((a, b) => a - b)
        : undefined;

      await tx.workSchedule.upsert({
        where: { studentId: existing.id },
        create: {
          studentId: existing.id,
          activeWorkdays: uniqueDays ?? [1, 2, 3, 4, 5],
          startTime: startTime ?? '08:00',
          endTime: endTime ?? '16:00',
          specialWorkDates: specialWorkDates ?? [],
          customOffDates: customOffDates ?? []
        },
        update: {
          ...(uniqueDays !== undefined ? { activeWorkdays: uniqueDays } : {}),
          ...(startTime !== undefined ? { startTime } : {}),
          ...(endTime !== undefined ? { endTime } : {}),
          ...(specialWorkDates !== undefined ? { specialWorkDates } : {}),
          ...(customOffDates !== undefined ? { customOffDates } : {})
        }
      });
    }

    const fresh = await tx.studentProfile.findUniqueOrThrow({
      where: { id: updatedProfile.id },
      include: { workSchedule: true }
    });

    await recordAuditLog(
      {
        actorId: actor.id,
        targetStudentId: existing.id,
        action: 'PROFILE_UPDATED',
        entityType: 'StudentProfile',
        entityId: existing.id,
        beforeData: existing,
        afterData: fresh,
        ipAddress
      },
      tx
    );

    return fresh;
  });

  return {
    profile: updated,
    completeness: computeProfileCompleteness(updated)
  };
}

export async function getDocumentIdentityData(actor: AuthenticatedUser, studentId?: string) {
  const profile = await resolveAuthorizedStudentProfile(actor, studentId);
  const completeness = computeProfileCompleteness(profile);

  return {
    identity: {
      fullName: profile.fullName,
      gender: profile.gender,
      nisn: profile.nisn,
      className: profile.className,
      expertiseProgram: profile.expertiseProgram,
      classAndProgram: [profile.className, profile.expertiseProgram]
        .filter(Boolean)
        .join(' / '),
      birthPlaceDate: profile.birthPlaceDate,
      bloodType: profile.bloodType || '-',
      schoolName: profile.schoolName,
      schoolAddress: profile.schoolAddress,
      studentPhone: profile.studentPhone,
      parentName: profile.parentName,
      parentAddress: profile.parentAddress,
      parentPhone: profile.parentPhone,
      companyName: profile.companyName,
      businessField: profile.businessField,
      companyAddress: profile.companyAddress,
      companyPhone: profile.companyPhone,
      companyLeaderName: profile.companyLeaderName,
      instructorName: profile.instructorName,
      teacherName: profile.teacherName,
      city: profile.city || '',
      pklStartDate: profile.pklStartDate,
      pklEndDate: profile.pklEndDate,
      timezone: profile.timezone
    },
    completeness
  };
}

export async function listSupervisedStudents(actor: AuthenticatedUser) {
  if (actor.role === Role.STUDENT) {
    throw new AppError(403, 'FORBIDDEN', 'Murid tidak memiliki akses daftar peserta lain');
  }
  const prisma = getPrisma();

  const where =
    actor.role === Role.INSTRUCTOR
      ? { instructorUserId: actor.id }
      : actor.role === Role.TEACHER
        ? { teacherUserId: actor.id }
        : {};

  const students = await prisma.studentProfile.findMany({
    where,
    include: {
      user: { select: { id: true, email: true, name: true, status: true } },
      workSchedule: true,
      instructorUser: { select: { id: true, name: true, email: true } },
      teacherUser: { select: { id: true, name: true, email: true } },
      _count: {
        select: {
          dailyJournals: true,
          attendances: true,
          activities: true
        }
      }
    },
    orderBy: { fullName: 'asc' }
  });

  const supervisors =
    actor.role === Role.ADMIN
      ? await prisma.user.findMany({
          where: { role: { in: [Role.INSTRUCTOR, Role.TEACHER] } },
          select: { id: true, name: true, email: true, role: true },
          orderBy: { name: 'asc' }
        })
      : [];

  return { students, supervisors };
}

export async function assignStudentSupervisors(
  actor: AuthenticatedUser,
  studentId: string,
  input: AssignSupervisorsInput,
  ipAddress?: string
) {
  if (actor.role !== Role.ADMIN) {
    throw new AppError(403, 'FORBIDDEN', 'Hanya admin yang dapat menetapkan penugasan pembimbing');
  }

  const prisma = getPrisma();
  const existing = await prisma.studentProfile.findUnique({ where: { id: studentId } });
  if (!existing) {
    throw new AppError(404, 'STUDENT_NOT_FOUND', 'Profil murid tidak ditemukan');
  }

  let instructorName = existing.instructorName;
  let teacherName = existing.teacherName;

  if (input.instructorUserId) {
    const inst = await prisma.user.findUnique({ where: { id: input.instructorUserId } });
    if (!inst || inst.role !== Role.INSTRUCTOR) {
      throw new AppError(400, 'INVALID_INSTRUCTOR', 'User instruktur tidak valid');
    }
    instructorName = instructorName || inst.name;
  }

  if (input.teacherUserId) {
    const tch = await prisma.user.findUnique({ where: { id: input.teacherUserId } });
    if (!tch || tch.role !== Role.TEACHER) {
      throw new AppError(400, 'INVALID_TEACHER', 'User guru pembimbing tidak valid');
    }
    teacherName = teacherName || tch.name;
  }

  const updated = await prisma.$transaction(async (tx) => {
    const res = await tx.studentProfile.update({
      where: { id: studentId },
      data: {
        ...(input.instructorUserId !== undefined ? { instructorUserId: input.instructorUserId } : {}),
        ...(input.teacherUserId !== undefined ? { teacherUserId: input.teacherUserId } : {}),
        instructorName,
        teacherName
      }
    });

    await recordAuditLog(
      {
        actorId: actor.id,
        targetStudentId: studentId,
        action: 'SUPERVISOR_ASSIGNED',
        entityType: 'StudentProfile',
        entityId: studentId,
        beforeData: {
          instructorUserId: existing.instructorUserId,
          teacherUserId: existing.teacherUserId
        },
        afterData: {
          instructorUserId: res.instructorUserId,
          teacherUserId: res.teacherUserId
        },
        ipAddress
      },
      tx
    );

    return res;
  });

  return updated;
}
