import { Link, useLocation, useNavigate } from 'react-router';
import { Button, Message } from '../../components/ui.jsx';
import { api } from '../../lib/api.js';
import { AccountForm, AccountPage } from './AccountForm.jsx';
import { checkNewPassword, checkRepeat, PASSWORD_HINT } from './checks.js';

const FIELDS = [
  { name: 'password', label: 'New password', type: 'password', autoComplete: 'new-password', hint: PASSWORD_HINT, check: checkNewPassword },
  { name: 'repeat', label: 'New password again', type: 'password', autoComplete: 'new-password', check: checkRepeat('password') },
];

export default function ResetPassword() {
  const navigate = useNavigate();
  // The token is after the "#", so the browser never sends it as part of a page address.
  const token = new URLSearchParams(useLocation().hash.slice(1)).get('token');

  async function reset({ password }) {
    const { message } = await api.resetPassword({ token, password });
    navigate('/login', { replace: true, state: { message } });
  }

  return (
    <AccountPage title="Choose a new password">
      {token ? (
        <>
          <AccountForm fields={FIELDS} submitLabel="Save password" onSubmit={reset} />
          <p className="mt-5"><Link to="/forgot-password" className="font-bold underline">Ask for a new link</Link></p>
        </>
      ) : (
        <div className="grid gap-4">
          <Message tone="warn" title="This link isn't complete">Open the whole link from your email, or ask for a new one.</Message>
          <div><Button to="/forgot-password">Ask for a new link</Button></div>
        </div>
      )}
    </AccountPage>
  );
}
