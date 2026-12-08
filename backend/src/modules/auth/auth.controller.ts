import { CookieOptions, Request, Response } from 'express';
import { env } from '../../config/env';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  changeUserPassword,
  getCurrentUserDetails,
  loginUser,
  logoutSession,
  refreshSession,
  registerUser
} from './auth.service';

export const REFRESH_COOKIE_NAME = 'jurnal_pkl_refresh';

function buildRefreshCookieOptions(expiresAt: Date): CookieOptions {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    expires: expiresAt,
    path: '/api/v1/auth'
  };
}

export const registerHandler = asyncHandler(async (req: Request, res: Response) => {
  const result = await registerUser(req.body, {
    userAgent: req.headers['user-agent'],
    ipAddress: req.ip
  });

  res.cookie(
    REFRESH_COOKIE_NAME,
    result.refreshToken,
    buildRefreshCookieOptions(result.refreshExpiresAt)
  );

  return sendSuccess(
    res,
    {
      user: result.user,
      accessToken: result.accessToken
    },
    'Pendaftaran akun berhasil',
    201
  );
});

export const loginHandler = asyncHandler(async (req: Request, res: Response) => {
  const result = await loginUser(req.body, {
    userAgent: req.headers['user-agent'],
    ipAddress: req.ip
  });

  res.cookie(
    REFRESH_COOKIE_NAME,
    result.refreshToken,
    buildRefreshCookieOptions(result.refreshExpiresAt)
  );

  return sendSuccess(
    res,
    {
      user: result.user,
      accessToken: result.accessToken
    },
    'Berhasil masuk ke Jurnal PKL Smart'
  );
});

export const refreshHandler = asyncHandler(async (req: Request, res: Response) => {
  const cookieToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
  const bodyToken = typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : undefined;

  const result = await refreshSession(cookieToken || bodyToken, {
    userAgent: req.headers['user-agent'],
    ipAddress: req.ip
  });

  res.cookie(
    REFRESH_COOKIE_NAME,
    result.refreshToken,
    buildRefreshCookieOptions(result.refreshExpiresAt)
  );

  return sendSuccess(
    res,
    {
      user: result.user,
      accessToken: result.accessToken
    },
    'Sesi berhasil diperbarui'
  );
});

export const logoutHandler = asyncHandler(async (req: Request, res: Response) => {
  const cookieToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
  const bodyToken = typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : undefined;

  await logoutSession(cookieToken || bodyToken, req.user?.id);

  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/api/v1/auth'
  });

  return sendSuccess(res, { loggedOut: true }, 'Berhasil keluar dari sesi');
});

export const meHandler = asyncHandler(async (req: Request, res: Response) => {
  const details = await getCurrentUserDetails(req.user!.id);
  return sendSuccess(res, details, 'Data pengguna berhasil dimuat');
});

export const changePasswordHandler = asyncHandler(async (req: Request, res: Response) => {
  await changeUserPassword(req.user!.id, req.body, req.ip);
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/api/v1/auth'
  });
  return sendSuccess(res, { updated: true }, 'Password berhasil diperbarui. Silakan login kembali.');
});
