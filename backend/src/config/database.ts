import fs from 'fs';
import path from 'path';
import { PrismaClient } from '@prisma/client';
import { PGlite } from '@electric-sql/pglite';
import { PrismaPGlite } from 'pglite-prisma-adapter';
import { BACKEND_ROOT, env, resolveBackendPath } from './env';

let prismaInstance: PrismaClient | null = null;
let pgliteInstance: PGlite | null = null;
let initPromise: Promise<PrismaClient> | null = null;

async function applyMigrationsToPglite(pg: PGlite): Promise<void> {
  await pg.exec(`
    CREATE TABLE IF NOT EXISTS "_app_migrations" (
      "name" TEXT PRIMARY KEY,
      "applied_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const migrationsRoot = path.join(BACKEND_ROOT, 'prisma', 'migrations');
  if (!fs.existsSync(migrationsRoot)) return;

  const entries = fs
    .readdirSync(migrationsRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  for (const folder of entries) {
    const sqlPath = path.join(migrationsRoot, folder, 'migration.sql');
    if (!fs.existsSync(sqlPath)) continue;

    const check = await pg.query<{ name: string }>(
      'SELECT "name" FROM "_app_migrations" WHERE "name" = $1',
      [folder]
    );
    if (check.rows.length > 0) continue;

    const sql = fs.readFileSync(sqlPath, 'utf8');
    await pg.exec(sql);
    await pg.query('INSERT INTO "_app_migrations" ("name") VALUES ($1)', [folder]);
  }
}

export async function initDatabase(options?: { inMemory?: boolean }): Promise<PrismaClient> {
  if (prismaInstance) return prismaInstance;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const useInMemory = options?.inMemory ?? env.NODE_ENV === 'test';
    if (useInMemory || env.USE_EMBEDDED_POSTGRES) {
      if (useInMemory) {
        pgliteInstance = new PGlite();
      } else {
        const dataDir = resolveBackendPath(env.EMBEDDED_PG_DATA_DIR);
        fs.mkdirSync(dataDir, { recursive: true });
        pgliteInstance = new PGlite(dataDir);
      }
      await pgliteInstance.waitReady;
      await applyMigrationsToPglite(pgliteInstance);
      const adapter = new PrismaPGlite(pgliteInstance);
      prismaInstance = new PrismaClient({ adapter: adapter as never });
    } else {
      prismaInstance = new PrismaClient();
      await prismaInstance.$connect();
    }
    return prismaInstance;
  })();

  return initPromise;
}

export function getPrisma(): PrismaClient {
  if (!prismaInstance) {
    throw new Error('Database has not been initialized. Call await initDatabase() first.');
  }
  return prismaInstance;
}

export async function closeDatabase(): Promise<void> {
  if (prismaInstance) {
    await prismaInstance.$disconnect();
    prismaInstance = null;
  }
  if (pgliteInstance) {
    await pgliteInstance.close();
    pgliteInstance = null;
  }
  initPromise = null;
}
