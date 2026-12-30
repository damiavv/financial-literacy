import { Router } from 'express';
import { sql } from 'drizzle-orm';
import { describeError } from '../middleware/errors.js';

export function healthRoutes(db) {
  const router = Router();

  router.get('/', async (req, res) => {
    try {
      await db.run(sql`select 1`);
      res.json({ status: 'ok' });
    } catch (error) {
      console.error('Health check failed:', describeError(error));
      res.status(503).json({ error: 'The database is not available.' });
    }
  });

  return router;
}
