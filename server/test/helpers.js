import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { createDatabase } from '../src/db/client.js';
import { runMigrations } from '../src/db/migrate.js';
import { games, monthlyRecords, users } from '../src/db/schema.js';

// A real SQLite file with the real migrations, so tests cover what production runs.
export async function createTestDatabase() {
  const file = join(process.env.PAWKET_TEST_FOLDER, `${randomUUID()}.db`);
  const { client, db } = createDatabase({ databaseUrl: `file:${file.replaceAll('\\', '/')}` });
  await runMigrations(db);
  return { client, db, close: () => client.close() };
}

let count = 0;

export async function addUser(db, values = {}) {
  count += 1;
  const [user] = await db
    .insert(users)
    .values({ username: `player${count}`, email: `player${count}@example.com`, passwordHash: 'not-a-real-hash', ...values })
    .returning();
  return user;
}

export async function addGame(db, values = {}) {
  const userId = values.userId ?? (await addUser(db)).id;
  const [game] = await db
    .insert(games)
    .values({ currentStep: 'budget', hunger: 80, cleanliness: 80, happiness: 80, health: 90, ...values, userId })
    .returning();
  const [month] = await db.insert(monthlyRecords).values({ gameId: game.id, month: 1 }).returning();
  return { game, month };
}
