import { defineConfig } from 'drizzle-kit';

// Used only to generate migration files. `npm run db:migrate` applies them.
export default defineConfig({
  dialect: 'turso',
  schema: './src/db/schema.js',
  out: './drizzle',
});
