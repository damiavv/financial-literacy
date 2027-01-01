import { useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation, useMatch } from 'react-router';
import { usingSampleData } from '../lib/api.js';

const NavItem = ({ to, end, children }) => (
  <NavLink
    to={to} end={end}
    className={({ isActive }) => `inline-flex min-h-11 items-center rounded-xl px-3 font-bold ${isActive ? 'bg-leaf text-paper' : 'hover:bg-sand'}`}
  >
    {children}
  </NavLink>
);

export default function Layout() {
  const gameId = useMatch('/games/:gameId/*')?.params.gameId;
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-10 focus:bg-paper focus:p-3">Skip to content</a>
      <header className="border-b-2 border-line bg-paper">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 px-4 py-2 sm:px-6">
          <Link to="/" className="flex min-h-11 items-center gap-2 font-display text-2xl font-extrabold text-leaf">
            <img src="/paw.svg" alt="" className="size-8" /> Pawket
          </Link>
          <nav aria-label="Main" className="-mx-1 flex flex-wrap">
            {gameId && <NavItem to={`/games/${gameId}`} end>My tiger</NavItem>}
            {gameId && <NavItem to={`/games/${gameId}/dashboard`}>Dashboard</NavItem>}
            {!gameId && <NavItem to="/" end>Menu</NavItem>}
            <NavItem to="/how-to-play">How to play</NavItem>
            <NavItem to="/account">Account</NavItem>
          </nav>
        </div>
      </header>
      {usingSampleData && (
        <p className="bg-marigold px-4 py-1 text-center text-sm font-bold">Sample data: made-up figures, and nothing is saved</p>
      )}
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 outline-none sm:px-6 sm:py-8">
        <Outlet />
      </main>
      <footer className="px-4 py-4 text-center text-sm text-ink-soft">All money in Pawket is pretend. This game is for learning, not financial advice.</footer>
    </div>
  );
}
