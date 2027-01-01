import { Link, useNavigate } from 'react-router';
import { api } from '../../lib/api.js';
import { AccountForm, AccountPage } from './AccountForm.jsx';
import { checkEmail, checkNewPassword, checkRepeat, checkUsername, PASSWORD_HINT } from './checks.js';

const FIELDS = [
  { name: 'username', label: 'Username', autoComplete: 'username', autoCapitalize: 'none', hint: '3 to 20 letters, numbers or underscores.', check: checkUsername },
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email', hint: 'Used only to reset a forgotten password. Other players never see it.', check: checkEmail },
  { name: 'password', label: 'Password', type: 'password', autoComplete: 'new-password', hint: PASSWORD_HINT, check: checkNewPassword },
  { name: 'repeat', label: 'Password again', type: 'password', autoComplete: 'new-password', check: checkRepeat('password') },
];

export default function Register() {
  const navigate = useNavigate();
  async function register({ username, email, password }) {
    await api.register({ username, email, password });
    navigate('/login', { state: { message: 'Your account is ready. Log in to meet your tiger.' } });
  }
  return (
    <AccountPage title="Create an account">
      <AccountForm fields={FIELDS} submitLabel="Create account" onSubmit={register} />
      <p className="mt-5">Already have an account? <Link to="/login" className="font-bold underline">Log in</Link></p>
    </AccountPage>
  );
}
