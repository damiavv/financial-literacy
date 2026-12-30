import { createApp } from './app.js';
import { loadEnv } from './config/env.js';
import { createDatabase } from './db/client.js';

const env = loadEnv();
const { client, db } = createDatabase(env);
const app = createApp({ db, trustProxyHops: env.trustProxyHops });

const server = app.listen(env.port, '0.0.0.0', (error) => {
  if (error) {
    console.error('The server could not start:', error.message);
    process.exit(1);
  }
  console.log(`Pawket server is running on port ${env.port}`);
});

// Render sends SIGTERM before it stops the service.
process.on('SIGTERM', () => {
  server.close(() => {
    client.close();
    process.exit(0);
  });
});
