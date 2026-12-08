import { Prisma, PrismaClient } from '@prisma/client';
import { getPrisma } from '../config/database';

const SENSITIVE_KEYS = new Set([
  'password',
  'passwordHash',
  'token',
  'tokenHash',
  'accessToken',
  'refreshToken',
  'secret'
]);

function sanitizePayload(input: unknown): Prisma.InputJsonValue | undefined {
  if (input === null || input === undefined) return undefined;
  if (typeof input !== 'object') return input as Prisma.InputJsonValue;
  if (Array.isArray(input)) {
    return input.map((item) => sanitizePayload(item) ?? null) as Prisma.InputJsonArray;
  }
  const out: Record<string, Prisma.InputJsonValue | null> = {};
  for (const [key, val] of Object.entries(input as Record<string, unknown>)) {
    if (SENSITIVE_KEYS.has(key)) continue;
    if (val instanceof Date) {
      out[key] = val.toISOString();
    } else if (val !== undefined) {
      out[key] = (sanitizePayload(val) ?? null) as Prisma.InputJsonValue | null;
    }
  }
  return out as Prisma.InputJsonObject;
}

export interface RecordAuditParams {
  actorId?: string | null;
  targetStudentId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  beforeData?: unknown;
  afterData?: unknown;
  ipAddress?: string | null;
}

export async function recordAuditLog(
  params: RecordAuditParams,
  tx?: Prisma.TransactionClient | PrismaClient
): Promise<void> {
  const db = tx ?? getPrisma();
  await db.auditLog.create({
    data: {
      actorId: params.actorId ?? null,
      targetStudentId: params.targetStudentId ?? null,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      beforeData: sanitizePayload(params.beforeData),
      afterData: sanitizePayload(params.afterData),
      ipAddress: params.ipAddress ?? null
    }
  });
}
