import { Router } from 'express';
import { endWeek } from '../pet/end-week.js';

// The Care step, under /api/games/:gameId/care: docs/member3-pet-home.md, section 5.
// requireUser is the login check. It must set req.user, or refuse the request.
export function careRoutes({ db, requireUser, random }) {
  const router = Router({ mergeParams: true });

  router.post('/end-week', requireUser, async (req, res) => {
    res.json(await endWeek(db, { gameId: req.params.gameId, userId: req.user.id, week: req.body?.week, random }));
  });

  return router;
}
