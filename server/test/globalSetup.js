import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// One folder for every test database. It is deleted after the test workers have exited, because
// on Windows a database file cannot be deleted while the driver still holds it open.
export default async function setup() {
  const folder = await mkdtemp(join(tmpdir(), 'pawket-test-'));
  process.env.PAWKET_TEST_FOLDER = folder;
  return () => rm(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
