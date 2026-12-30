import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import { apiNotFound, errorHandler } from './middleware/errors.js';
import { healthRoutes } from './routes/health.js';

const CLIENT_BUILD = fileURLToPath(new URL('../../client/dist', import.meta.url));

export function createApp({ db, trustProxyHops = 0, clientBuild = CLIENT_BUILD }) {
  const app = express();

  // A number, never `true`: otherwise players could fake their IP address and avoid the login limit.
  app.set('trust proxy', trustProxyHops);
  app.use(helmet());
  app.use(express.json({ limit: '20kb' }));

  // Add each module's routes here, before apiNotFound.
  app.use('/api/health', healthRoutes(db));
  app.use('/api', apiNotFound);

  // In development, Vite serves the client instead, so there may be no build.
  const page = join(clientBuild, 'index.html');
  if (existsSync(page)) {
    app.use(express.static(clientBuild));
    app.get('/{*path}', (req, res) => res.sendFile(page));
  }

  app.use(errorHandler);
  return app;
}
