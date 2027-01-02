import { Router } from 'express';
import { createGame, deleteGame, finishGame, getGame, listGames, startNextMonth } from '../game/games.js';

// requireUser is the login check. It must set req.user, or refuse the request.
export function gameRoutes({ db, requireUser }) {
  const router = Router();
  router.use(requireUser);

  router.get('/', async (req, res) => {
    res.json({ games: await listGames(db, req.user.id) });
  });

  router.post('/', async (req, res) => {
    res.status(201).json(await createGame(db, req.user.id));
  });

  router.get('/:gameId', async (req, res) => {
    res.json(await getGame(db, req.params.gameId, req.user.id));
  });

  router.post('/:gameId/next-month', async (req, res) => {
    res.json(await startNextMonth(db, req.params.gameId, req.user.id));
  });

  router.post('/:gameId/finish', async (req, res) => {
    res.json(await finishGame(db, req.params.gameId, req.user.id));
  });

  router.delete('/:gameId', async (req, res) => {
    await deleteGame(db, req.params.gameId, req.user.id);
    res.status(204).end();
  });

  return router;
}
