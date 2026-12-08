import { createApp } from './app';
import { closeDatabase, initDatabase } from './config/database';
import { env } from './config/env';
import { ensureSystemTemplatesExist } from './modules/projects/projects.service';

async function bootstrap() {
  await initDatabase();
  await ensureSystemTemplatesExist();

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(
      `[Jurnal PKL Smart API] Berjalan di http://localhost:${env.PORT}/api/v1 (env=${env.NODE_ENV}, embeddedPg=${env.USE_EMBEDDED_POSTGRES})`
    );
  });

  const shutdown = async (signal: string) => {
    console.log(`[Jurnal PKL Smart API] Menerima sinyal ${signal}, menutup server...`);
    server.close(async () => {
      await closeDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('[Jurnal PKL Smart API] Gagal menjalankan server:', err);
  process.exit(1);
});
