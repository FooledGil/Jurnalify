import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { AccountStatus, Role } from '@prisma/client';
import { getPrisma } from '../../config/database';
import { env } from '../../config/env';
import { AppError } from '../../utils/AppError';
import { recordAuditLog } from '../../utils/audit';
import { ChangePasswordInput, LoginInput, RegisterInput } from './auth.schema';

const BCRYPT_ROUNDS = env.NODE_ENV === 'test' ? 6 : 10;

function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function signAccessToken(user: { id: string; email: string; name: string; role: Role }): string {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      type: 'access'
    },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'] }
  );
}

async function issueRefreshToken(
  userId: string,
  meta: { userAgent?: string; ipAddress?: string; familyId?: string }
): Promise<{ rawToken: string; expiresAt: Date; id: string }> {
  const prisma = getPrisma();
  const rawToken = crypto.randomBytes(48).toString('hex');
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000);
  const familyId = meta.familyId ?? crypto.randomUUID();

  const saved = await prisma.refreshToken.create({
    data: {
      userId,
      tokenHash,
      familyId,
      userAgent: meta.userAgent ?? null,
      ipAddress: meta.ipAddress ?? null,
      expiresAt
    }
  });

  return { rawToken, expiresAt, id: saved.id };
}

export async function registerUser(
  input: RegisterInput,
  meta: { userAgent?: string; ipAddress?: string }
) {
  const prisma = getPrisma();

  const existingEmail = await prisma.user.findUnique({ where: { email: input.email } });
  if (existingEmail) {
    throw new AppError(409, 'EMAIL_ALREADY_EXISTS', 'Email sudah terdaftar');
  }

  if (input.username) {
    const existingUsername = await prisma.user.findUnique({ where: { username: input.username } });
    if (existingUsername) {
      throw new AppError(409, 'USERNAME_ALREADY_EXISTS', 'Username sudah digunakan');
    }
  }

  // Self-service student registration: every registered user is a STUDENT
  const effectiveRole = Role.STUDENT;
  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);

  const createdUser = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        name: input.name,
        email: input.email,
        username: input.username ?? null,
        passwordHash,
        role: effectiveRole,
        status: AccountStatus.ACTIVE
      }
    });

    if (effectiveRole === Role.STUDENT) {
      const workdays =
        input.activeWorkdays && input.activeWorkdays.length > 0
          ? Array.from(new Set(input.activeWorkdays)).sort((a, b) => a - b)
          : [1, 2, 3, 4, 5];

      await tx.studentProfile.create({
        data: {
          userId: user.id,
          fullName: input.name,
          gender: input.gender ?? null,
          nisn: input.nisn ?? null,
          className: input.className ?? null,
          expertiseProgram: input.expertiseProgram ?? null,
          birthPlaceDate: input.birthPlaceDate ?? null,
          bloodType: input.bloodType ?? null,
          schoolName: input.schoolName ?? null,
          schoolAddress: input.schoolAddress ?? null,
          studentPhone: input.studentPhone ?? null,
          parentName: input.parentName ?? null,
          parentAddress: input.parentAddress ?? null,
          parentPhone: input.parentPhone ?? null,
          companyName: input.companyName ?? null,
          businessField: input.businessField ?? null,
          companyAddress: input.companyAddress ?? null,
          companyPhone: input.companyPhone ?? null,
          companyLeaderName: input.companyLeaderName ?? null,
          instructorName: input.instructorName ?? null,
          teacherName: input.teacherName ?? null,
          city: input.city ?? null,
          pklStartDate: input.pklStartDate ?? null,
          pklEndDate: input.pklEndDate ?? null,
          timezone: input.timezone || 'Asia/Jakarta',
          workSchedule: {
            create: {
              activeWorkdays: workdays,
              startTime: input.startTime ?? '08:00',
              endTime: input.endTime ?? '16:00'
            }
          }
        }
      });
    }

    await recordAuditLog(
      {
        actorId: user.id,
        action: 'USER_REGISTERED',
        entityType: 'User',
        entityId: user.id,
        afterData: { email: user.email, role: user.role },
        ipAddress: meta.ipAddress
      },
      tx
    );

    return user;
  });

  const accessToken = signAccessToken(createdUser);
  const refresh = await issueRefreshToken(createdUser.id, meta);

  return {
    user: {
      id: createdUser.id,
      name: createdUser.name,
      email: createdUser.email,
      username: createdUser.username,
      role: createdUser.role,
      avatarUrl: createdUser.avatarUrl
    },
    accessToken,
    refreshToken: refresh.rawToken,
    refreshExpiresAt: refresh.expiresAt
  };
}

export async function loginUser(
  input: LoginInput,
  meta: { userAgent?: string; ipAddress?: string }
) {
  const prisma = getPrisma();
  const rawIdentifier = (input.identifier || input.email || '').trim();
  const lowered = rawIdentifier.toLowerCase();

  const user = await prisma.user.findFirst({
    where: {
      OR: [{ email: lowered }, { username: rawIdentifier }]
    },
    include: {
      studentProfile: {
        select: { id: true, fullName: true, companyName: true, schoolName: true, timezone: true }
      }
    }
  });

  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Email/username atau password salah');
  }

  if (user.status !== AccountStatus.ACTIVE) {
    throw new AppError(403, 'ACCOUNT_INACTIVE', 'Akun Anda sedang tidak aktif');
  }

  const validPassword = await bcrypt.compare(input.password, user.passwordHash);
  if (!validPassword) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Email/username atau password salah');
  }

  const accessToken = signAccessToken(user);
  const refresh = await issueRefreshToken(user.id, meta);

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      username: user.username,
      role: user.role,
      avatarUrl: user.avatarUrl,
      studentProfile: user.studentProfile
    },
    accessToken,
    refreshToken: refresh.rawToken,
    refreshExpiresAt: refresh.expiresAt
  };
}

export async function refreshSession(
  rawRefreshToken: string | undefined,
  meta: { userAgent?: string; ipAddress?: string }
) {
  if (!rawRefreshToken) {
    throw new AppError(401, 'MISSING_REFRESH_TOKEN', 'Sesi telah berakhir. Silakan login kembali.');
  }

  const prisma = getPrisma();
  const tokenHash = hashToken(rawRefreshToken);

  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: {
      user: {
        include: {
          studentProfile: {
            select: { id: true, fullName: true, companyName: true, schoolName: true, timezone: true }
          }
        }
      }
    }
  });

  if (!stored) {
    throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Token sesi tidak valid. Silakan login kembali.');
  }

  // Token reuse detection: if already revoked, revoke entire family
  if (stored.revokedAt) {
    await prisma.refreshToken.updateMany({
      where: { familyId: stored.familyId, revokedAt: null },
      data: { revokedAt: new Date() }
    });
    throw new AppError(401, 'REFRESH_TOKEN_REUSED', 'Sesi tidak lagi berlaku. Silakan login ulang.');
  }

  if (stored.expiresAt.getTime() <= Date.now()) {
    await prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() }
    });
    throw new AppError(401, 'REFRESH_TOKEN_EXPIRED', 'Sesi Anda telah kedaluwarsa. Silakan login kembali.');
  }

  if (stored.user.status !== AccountStatus.ACTIVE) {
    throw new AppError(403, 'ACCOUNT_INACTIVE', 'Akun tidak aktif.');
  }

  const nextRefresh = await issueRefreshToken(stored.user.id, {
    ...meta,
    familyId: stored.familyId
  });

  await prisma.refreshToken.update({
    where: { id: stored.id },
    data: {
      revokedAt: new Date(),
      replacedByToken: nextRefresh.id
    }
  });

  const accessToken = signAccessToken(stored.user);

  return {
    user: {
      id: stored.user.id,
      name: stored.user.name,
      email: stored.user.email,
      username: stored.user.username,
      role: stored.user.role,
      avatarUrl: stored.user.avatarUrl,
      studentProfile: stored.user.studentProfile
    },
    accessToken,
    refreshToken: nextRefresh.rawToken,
    refreshExpiresAt: nextRefresh.expiresAt
  };
}

export async function logoutSession(rawRefreshToken?: string, userId?: string): Promise<void> {
  const prisma = getPrisma();
  if (rawRefreshToken) {
    const tokenHash = hashToken(rawRefreshToken);
    await prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() }
    });
    return;
  }
  if (userId) {
    await prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() }
    });
  }
}

export async function getCurrentUserDetails(userId: string) {
  const prisma = getPrisma();
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      username: true,
      role: true,
      status: true,
      avatarUrl: true,
      createdAt: true,
      studentProfile: {
        include: { workSchedule: true }
      }
    }
  });

  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'Pengguna tidak ditemukan');
  }

  let supervisedStudents: Array<{
    id: string;
    fullName: string;
    className: string | null;
    schoolName: string | null;
    companyName: string | null;
  }> = [];

  if (user.role === Role.INSTRUCTOR) {
    supervisedStudents = await prisma.studentProfile.findMany({
      where: { instructorUserId: user.id },
      select: { id: true, fullName: true, className: true, schoolName: true, companyName: true },
      orderBy: { fullName: 'asc' }
    });
  } else if (user.role === Role.TEACHER) {
    supervisedStudents = await prisma.studentProfile.findMany({
      where: { teacherUserId: user.id },
      select: { id: true, fullName: true, className: true, schoolName: true, companyName: true },
      orderBy: { fullName: 'asc' }
    });
  } else if (user.role === Role.ADMIN) {
    supervisedStudents = await prisma.studentProfile.findMany({
      select: { id: true, fullName: true, className: true, schoolName: true, companyName: true },
      orderBy: { fullName: 'asc' }
    });
  }

  return {
    ...user,
    supervisedStudents
  };
}

export async function changeUserPassword(
  userId: string,
  input: ChangePasswordInput,
  ipAddress?: string
): Promise<void> {
  const prisma = getPrisma();
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'Pengguna tidak ditemukan');
  }

  const valid = await bcrypt.compare(input.currentPassword, user.passwordHash);
  if (!valid) {
    throw new AppError(400, 'INVALID_PASSWORD', 'Password saat ini tidak sesuai');
  }

  const nextHash = await bcrypt.hash(input.newPassword, BCRYPT_ROUNDS);
  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: { passwordHash: nextHash }
    });
    // Revoke all refresh tokens upon credential change
    await tx.refreshToken.updateMany({
      where: resultWhereActiveTokens(userId),
      data: { revokedAt: new Date() }
    });
    await recordAuditLog(
      {
        actorId: userId,
        action: 'PASSWORD_CHANGED',
        entityType: 'User',
        entityId: userId,
        ipAddress
      },
      tx
    );
  });
}

function resultWhereActiveTokens(userId: string) {
  return { userId, revokedAt: null };
}
