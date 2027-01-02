import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import { investing } from './finance/investments.js';
import { apiNotFound, errorHandler } from './middleware/errors.js';
import { createAccounts } from './routes/accounts.js';
import { adminEventRoutes } from './routes/admin-events.js';
import { careRoutes } from './routes/care.js';
import { eventRoutes } from './routes/events.js';
import { financeRoutes } from './routes/finance.js';
import { gameRoutes } from './routes/games.js';
import { healthRoutes } from './routes/health.js';
import { moneyRoutes } from './routes/money.js';
import { reportRoutes } from './routes/reports.js';

const CLIENT_BUILD = fileURLToPath(new URL('../../client/dist', import.meta.url));

// `accounts` holds the settings for createAccounts: mailer, appUrl and secureCookies.
export function createApp({ db, trustProxyHops = 0, clientBuild = CLIENT_BUILD, accounts = {} }) {
  const app = express();
  const { authRouter, accountRouter, requireUser } = createAccounts({ db, ...accounts });

  // A number, never `true`: otherwise players could fake their IP address and avoid the login limit.
  app.set('trust proxy', trustProxyHops);
  app.use(helmet());
  app.use(express.json({ limit: '20kb' }));

  // Add each module's routes here, before apiNotFound.
  app.use('/api/health', healthRoutes(db));
  app.use('/api/auth', authRouter);
  app.use('/api/account', accountRouter);
  app.use('/api/games', moneyRoutes({ db, requireUser, finance: investing }));
  app.use('/api/games/:gameId/care', careRoutes({ db, requireUser }));
  app.use('/api/games/:gameId', financeRoutes({ db, requireUser }));
  app.use('/api/games/:gameId', eventRoutes({ db, requireUser }));
  app.use('/api/games/:gameId', reportRoutes({ db, requireUser }));
  app.use('/api/games', gameRoutes({ db, requireUser }));
  app.use('/api/admin/events', adminEventRoutes({ db, requireUser }));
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
