import { closeDatabase, initDatabase } from './database';

async function run() {
  console.log('Initializing PostgreSQL database and applying migrations...');
  await initDatabase();
  console.log('Database initialized successfully.');
  await closeDatabase();
}

run().catch((err) => {
  console.error('Failed to initialize database:', err);
  process.exit(1);
});
