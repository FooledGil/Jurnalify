import path from 'path';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  DATABASE_URL: z
    .string()
    .default('postgresql://postgres:postgres@localhost:5432/jurnal_pkl_smart?schema=public'),
  USE_EMBEDDED_POSTGRES: z
    .string()
    .optional()
    .transform((v) => v === 'true' || v === '1' || v === undefined),
  EMBEDDED_PG_DATA_DIR: z.string().default('./data/pgdata'),
  JWT_ACCESS_SECRET: z.string().min(16).default('jurnal-pkl-smart-dev-access-secret-key-2026'),
  JWT_REFRESH_SECRET: z.string().min(16).default('jurnal-pkl-smart-dev-refresh-secret-key-2026'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('30m'),
  JWT_REFRESH_EXPIRES_DAYS: z.coerce.number().int().positive().default(7),
  FILE_SIGNING_SECRET: z.string().min(16).default('jurnal-pkl-smart-dev-file-signing-secret-2026'),
  STORAGE_ROOT_DIR: z.string().default('./storage'),
  DOCX_TEMPLATE_PATH: z.string().default('./templates/jurnal_pkl_template.docx'),
  LIBREOFFICE_BIN: z.string().default('soffice'),
  AI_PROVIDER: z.enum(['auto', 'gemini', 'openai', 'rule-based']).default('auto'),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().default('gemini-2.5-flash'),
  OPENAI_API_KEY: z.string().optional().default(''),
  OPENAI_BASE_URL: z.string().default('https://api.openai.com/v1'),
  OPENAI_MODEL: z.string().default('gpt-4o-mini'),
  AI_TIMEOUT_MS: z.coerce.number().int().positive().default(15000)
});

export const env = envSchema.parse(process.env);

export const BACKEND_ROOT = path.resolve(__dirname, '../..');
export const resolveBackendPath = (relOrAbs: string): string =>
  path.isAbsolute(relOrAbs) ? relOrAbs : path.resolve(BACKEND_ROOT, relOrAbs);
