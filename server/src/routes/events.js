import { Router } from 'express';
import { chooseEvent, getMonthEvent, getMonthResult } from '../events/play.js';

// The player's life event and result, under /api/games/:gameId: docs/member4-events.md, section 5.
// requireUser is the login check. It must set req.user, or refuse the request.
// random: for the investment updates; tests pass a fixed one.
export function eventRoutes({ db, requireUser, random }) {
  const router = Router({ mergeParams: true });

  router.get('/event', requireUser, async (req, res) => {
    res.json(await getMonthEvent(db, req.params.gameId, req.user.id));
  });

  router.post('/event/choose', requireUser, async (req, res) => {
    const { gameId } = req.params;
    res.json(await chooseEvent(db, { gameId, userId: req.user.id, choiceId: req.body?.choiceId, random }));
  });

  router.get('/result', requireUser, async (req, res) => {
    res.json(await getMonthResult(db, req.params.gameId, req.user.id));
  });

  return router;
}
