import { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { AppError } from '../utils/AppError';
import { sendError } from '../utils/apiResponse';
import { env } from '../config/env';

export function notFoundHandler(req: Request, res: Response): Response {
  return sendError(
    res,
    404,
    'ENDPOINT_NOT_FOUND',
    `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan`
  );
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): Response {
  if (err instanceof AppError) {
    return sendError(res, err.statusCode, err.code, err.message, err.details);
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((i) => ({
      field: i.path.join('.'),
      message: i.message
    }));
    return sendError(
      res,
      400,
      'VALIDATION_ERROR',
      details[0]?.message || 'Data tidak valid',
      details
    );
  }

  if (err instanceof multer.MulterError) {
    const msg =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Ukuran file melebihi batas maksimal 5 MB'
        : `Gagal mengunggah file: ${err.message}`;
    return sendError(res, 400, 'UPLOAD_ERROR', msg);
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      return sendError(
        res,
        409,
        'CONFLICT_DUPLICATE',
        'Data dengan identitas atau tanggal yang sama sudah tercatat'
      );
    }
    if (err.code === 'P2025') {
      return sendError(res, 404, 'NOT_FOUND', 'Data yang diminta tidak ditemukan');
    }
  }

  if (env.NODE_ENV !== 'test') {
    console.error('[UnhandledError]', err);
  }

  return sendError(
    res,
    500,
    'INTERNAL_SERVER_ERROR',
    'Terjadi kesalahan internal pada server. Silakan coba beberapa saat lagi.'
  );
}
