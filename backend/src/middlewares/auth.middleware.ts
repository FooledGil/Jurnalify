import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { AccountStatus, Role } from '@prisma/client';
import { env } from '../config/env';
import { getPrisma } from '../config/database';
import { AppError } from '../utils/AppError';
import { AuthenticatedUser } from '../utils/accessControl';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

interface AccessTokenPayload {
  sub: string;
  email: string;
  name: string;
  role: Role;
  type: 'access';
}

export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    let token: string | undefined;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    } else if (typeof req.query.token === 'string' && req.query.token.length > 0) {
      // Allows signed/token-authenticated direct file preview/download when needed
      token = req.query.token;
    }

    if (!token) {
      throw new AppError(401, 'UNAUTHORIZED', 'Sesi autentikasi tidak ditemukan. Silakan login kembali.');
    }

    let decoded: AccessTokenPayload;
    try {
      decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
    } catch (err) {
      const isExpired = err instanceof jwt.TokenExpiredError;
      throw new AppError(
        401,
        isExpired ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN',
        isExpired ? 'Sesi Anda telah berakhir. Silakan muat ulang sesi atau login kembali.' : 'Token autentikasi tidak valid.'
      );
    }

    if (decoded.type !== 'access') {
      throw new AppError(401, 'INVALID_TOKEN', 'Jenis token tidak sesuai.');
    }

    const prisma = getPrisma();
    const user = await prisma.user.findUnique({
      where: { id: decoded.sub },
      select: { id: true, email: true, name: true, role: true, status: true }
    });

    if (!user || user.status !== AccountStatus.ACTIVE) {
      throw new AppError(401, 'ACCOUNT_INACTIVE', 'Akun tidak ditemukan atau sedang dinonaktifkan.');
    }

    req.user = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role
    };
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRoles(...allowedRoles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, 'UNAUTHORIZED', 'Autentikasi diperlukan'));
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      next(
        new AppError(
          403,
          'FORBIDDEN',
          'Anda tidak memiliki hak akses untuk melakukan tindakan ini'
        )
      );
      return;
    }
    next();
  };
}
