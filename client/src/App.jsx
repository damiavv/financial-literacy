import { lazy, Suspense } from 'react';
import { Outlet, Route, Routes, useParams } from 'react-router';
import Layout from './components/Layout.jsx';
import { Button, Loading, Message } from './components/ui.jsx';
import AdminEventForm from './screens/AdminEventForm.jsx';
import AdminEvents from './screens/AdminEvents.jsx';
import EventScreen from './screens/EventScreen.jsx';
import GameOver from './screens/GameOver.jsx';
import ResultScreen from './screens/ResultScreen.jsx';
import Instructions from './screens/Instructions.jsx';
import MainMenu from './screens/MainMenu.jsx';
import StyleGuide from './screens/StyleGuide.jsx';
import Account from './screens/account/Account.jsx';
import ForgotPassword from './screens/account/ForgotPassword.jsx';
import Login from './screens/account/Login.jsx';
import Register from './screens/account/Register.jsx';
import ResetPassword from './screens/account/ResetPassword.jsx';
import Budget from './screens/money/Budget.jsx';
import Shop from './screens/money/Shop.jsx';
import Transactions from './screens/money/Transactions.jsx';

// Loaded when needed, because the chart library is large.
const Dashboard = lazy(() => import('./screens/Dashboard.jsx'));
const YearlyReport = lazy(() => import('./screens/Reports.jsx').then((m) => ({ default: m.YearlyReport })));
const FinalReport = lazy(() => import('./screens/Reports.jsx').then((m) => ({ default: m.FinalReport })));

function Notice({ title, children }) {
  return (
    <div className="mx-auto grid max-w-lg gap-4 py-12">
      <h1 className="text-3xl font-extrabold">{title}</h1>
      <Message title="What now?">{children}</Message>
      <div><Button to="/">Main menu</Button></div>
    </div>
  );
}

// Replace each <Pending> with the real screen when it is ready.
const Pending = ({ name, member }) => (
  <Notice title={name}>This screen is still being built by Member {member}.</Notice>
);

// Temporary links, so the game can be played until Member 3's pet home screen replaces this page.
function PendingHome() {
  const { gameId } = useParams();
  return (
    <>
      <Pending name="My tiger" member={3} />
      <div className="mx-auto flex max-w-lg flex-wrap gap-3">
        <Button to={`/games/${gameId}/budget`}>Plan your budget</Button>
        <Button to={`/games/${gameId}/shop`}>Open shop</Button>
        <Button to={`/games/${gameId}/transactions`} variant="secondary">Income and spending</Button>
      </div>
    </>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<MainMenu />} />
        <Route path="how-to-play" element={<Instructions />} />
        <Route path="style-guide" element={<StyleGuide />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="forgot-password" element={<ForgotPassword />} />
        <Route path="reset-password" element={<ResetPassword />} />
        <Route path="account" element={<Account />} />
        <Route path="games/:gameId" element={<Suspense fallback={<Loading />}><Outlet /></Suspense>}>
          <Route index element={<PendingHome />} />
          <Route path="budget" element={<Budget />} />
          <Route path="shop" element={<Shop />} />
          <Route path="transactions" element={<Transactions />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="reports/yearly" element={<YearlyReport />} />
          <Route path="reports/final" element={<FinalReport />} />
          <Route path="game-over" element={<GameOver />} />
          <Route path="event" element={<EventScreen />} />
          <Route path="result" element={<ResultScreen />} />
        </Route>
        <Route path="admin/events" element={<AdminEvents />} />
        <Route path="admin/events/new" element={<AdminEventForm />} />
        <Route path="admin/events/:eventId" element={<AdminEventForm />} />
        <Route path="*" element={<Notice title="Page not found">That page isn't here. Head back to the menu.</Notice>} />
      </Route>
    </Routes>
  );
}
