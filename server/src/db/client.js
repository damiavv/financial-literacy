import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import * as schema from './schema.js';

export function createDatabase({ databaseUrl, databaseAuthToken }) {
  const client = createClient({ url: databaseUrl, authToken: databaseAuthToken });
  return { client, db: drizzle({ client, schema }) };
}
