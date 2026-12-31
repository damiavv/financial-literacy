import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import * as schema from './schema.js';

export function createDatabase({ databaseUrl, databaseAuthToken }) {
  const client = createClient({ url: databaseUrl, authToken: databaseAuthToken });
  const db = drizzle({ client, schema });
  if (databaseUrl.startsWith('file:')) queueTransactions(db);
  return { client, db };
}

// A local file allows one writer at a time, and a second transaction fails at once with
// "database is locked". Run them one after another instead, so simultaneous requests work.
function queueTransactions(db) {
  const runTransaction = db.transaction.bind(db);
  let last = Promise.resolve();
  db.transaction = (work) => {
    const result = last.then(() => runTransaction(work));
    last = result.catch(() => {});
    return result;
  };
}
