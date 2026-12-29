import { useCallback } from 'react';
import { useParams } from 'react-router';
import { Button, LoadError, Loading } from '../components/ui.jsx';
import Tiger from '../components/tiger/Tiger.jsx';
import { api, ApiError } from '../lib/api.js';
import { useLoad } from '../lib/useLoad.js';

/** The game has finished. The tiger never dies, so this is a goodbye, not a loss. */
export default function GameOver() {
  const { gameId } = useParams();
  const load = useCallback(async () => {
    const game = await api.getGame(gameId);
    if (game.step !== 'finished') throw new ApiError(409, 'This game is still going. You can finish it after a yearly report.');
    return game;
  }, [gameId]);
  const { status, data: game, error, retry } = useLoad(load);

  if (status === 'loading') return <Loading />;
  if (status === 'error') return <LoadError error={error} onRetry={retry} />;

  return (
    <div className="rise-in mx-auto grid max-w-2xl justify-items-center gap-4 rounded-card border-2 border-leaf-dark bg-leaf px-5 py-10 text-center text-paper">
      <h1 className="text-4xl font-extrabold sm:text-5xl">That's a wrap!</h1>
      <p className="text-lg">You looked after your tiger for {game.month} months.</p>
      <div className="grid aspect-square w-64 place-items-center rounded-full bg-marigold-soft">
        <Tiger state={game.petState} reaction="cheer" className="w-52" />
      </div>
      <p className="max-w-md">Game over means the game is finished. Your tiger is staying right here, and it's proud of what you learned.</p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button to={`/games/${gameId}/reports/final`} variant="accent">See your final report</Button>
        <Button to="/" variant="secondary">Main menu</Button>
      </div>
    </div>
  );
}
