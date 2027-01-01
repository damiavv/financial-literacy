import { Link, useLocation, useNavigate } from 'react-router';
import { Message } from '../../components/ui.jsx';
import { api } from '../../lib/api.js';
import { AccountForm, AccountPage } from './AccountForm.jsx';
import { required } from './checks.js';

const FIELDS = [
  { name: 'username', label: 'Username', autoComplete: 'username', autoCapitalize: 'none', check: required('username') },
  { name: 'password', label: 'Password', type: 'password', autoComplete: 'current-password', check: required('password') },
];

export default function Login() {
  const navigate = useNavigate();
  const { state } = useLocation();
  return (
    <AccountPage title="Log in">
      {state?.message && <div className="mb-4"><Message tone="good" live>{state.message}</Message></div>}
      <AccountForm fields={FIELDS} submitLabel="Log in" onSubmit={async (values) => { await api.login(values); navigate('/'); }} />
      <p className="mt-5"><Link to="/forgot-password" className="font-bold underline">Forgot your password?</Link></p>
      <p className="mt-2">New here? <Link to="/register" className="font-bold underline">Create an account</Link></p>
    </AccountPage>
  );
}
