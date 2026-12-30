import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { loadEnv } from '../config/env.js';
import { describeError } from '../middleware/errors.js';
import { createDatabase } from './client.js';

const migrationsFolder = fileURLToPath(new URL('../../drizzle', import.meta.url));

export const runMigrations = (db) => migrate(db, { migrationsFolder });

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const { client, db } = createDatabase(loadEnv());
    await runMigrations(db);
    client.close();
    console.log('Database is up to date');
  } catch (error) {
    console.error('Migration failed:', describeError(error));
    process.exitCode = 1;
  }
}
