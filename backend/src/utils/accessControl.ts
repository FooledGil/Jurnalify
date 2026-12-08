import { Role, StudentProfile, WorkSchedule } from '@prisma/client';
import { getPrisma } from '../config/database';
import { AppError } from './AppError';

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}

export type StudentProfileWithSchedule = StudentProfile & {
  workSchedule: WorkSchedule | null;
};

/**
 * Resolves and authorizes access to a StudentProfile according to strict RBAC rules:
 * - STUDENT: may ONLY access their own profile (attempting to request another studentId throws 403 FORBIDDEN).
 * - INSTRUCTOR: may ONLY access profiles assigned to them (`instructorUserId === user.id`).
 * - TEACHER: may ONLY access profiles assigned to them (`teacherUserId === user.id`).
 * - ADMIN: may access any specified student profile (or first available if omitted).
 */
export async function resolveAuthorizedStudentProfile(
  actor: AuthenticatedUser,
  requestedStudentId?: string | null,
  options: { allowWriteByTeacher?: boolean; requireDirectOwnershipForWrite?: boolean } = {}
): Promise<StudentProfileWithSchedule> {
  const prisma = getPrisma();

  if (actor.role === Role.STUDENT) {
    let ownProfile = await prisma.studentProfile.findUnique({
      where: { userId: actor.id },
      include: { workSchedule: true }
    });
    if (!ownProfile) {
      ownProfile = await prisma.studentProfile.create({
        data: {
          userId: actor.id,
          fullName: actor.name,
          timezone: 'Asia/Jakarta',
          workSchedule: {
            create: {
              activeWorkdays: [1, 2, 3, 4, 5],
              startTime: '08:00',
              endTime: '16:00'
            }
          }
        },
        include: { workSchedule: true }
      });
    }
    if (requestedStudentId && requestedStudentId !== ownProfile.id) {
      throw new AppError(403, 'FORBIDDEN', 'Murid hanya boleh mengakses data miliknya sendiri');
    }
    return ownProfile;
  }

  // Non-student roles: INSTRUCTOR, TEACHER, ADMIN
  if (options.requireDirectOwnershipForWrite && actor.role !== Role.ADMIN) {
    throw new AppError(403, 'FORBIDDEN', 'Tindakan ini hanya dapat dilakukan oleh pemilik profil atau admin');
  }

  if (actor.role === Role.TEACHER && options.allowWriteByTeacher === false) {
    throw new AppError(403, 'FORBIDDEN', 'Guru pembimbing tidak memiliki akses ubah pada sumber daya ini');
  }

  let profile: StudentProfileWithSchedule | null = null;
  if (requestedStudentId) {
    profile = await prisma.studentProfile.findUnique({
      where: { id: requestedStudentId },
      include: { workSchedule: true }
    });
  } else {
    const whereClause =
      actor.role === Role.INSTRUCTOR
        ? { instructorUserId: actor.id }
        : actor.role === Role.TEACHER
          ? { teacherUserId: actor.id }
          : {};
    profile = await prisma.studentProfile.findFirst({
      where: whereClause,
      orderBy: { createdAt: 'asc' },
      include: { workSchedule: true }
    });
  }

  if (!profile) {
    throw new AppError(404, 'STUDENT_NOT_FOUND', 'Data profil peserta PKL tidak ditemukan atau belum ditugaskan');
  }

  if (actor.role === Role.INSTRUCTOR && profile.instructorUserId !== actor.id) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'Instruktur hanya boleh mengakses data murid yang berada dalam tanggung jawabnya'
    );
  }

  if (actor.role === Role.TEACHER && profile.teacherUserId !== actor.id) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'Guru pembimbing hanya boleh mengakses murid yang ditugaskan kepadanya'
    );
  }

  return profile;
}
