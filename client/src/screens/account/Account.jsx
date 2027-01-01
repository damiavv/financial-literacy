import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Button, Card, ConfirmDialog, LoadError, Loading, Message } from '../../components/ui.jsx';
import Field from '../../components/Field.jsx';
import { api } from '../../lib/api.js';
import { useLoad } from '../../lib/useLoad.js';
import { useSubmit } from '../../lib/useSubmit.js';
import { AccountForm } from './AccountForm.jsx';
import { checkEmail, checkNewPassword, checkRepeat, PASSWORD_HINT, required } from './checks.js';

const CURRENT = { name: 'currentPassword', label: 'Current password', type: 'password', autoComplete: 'current-password', check: required('current password') };
const PASSWORD_FIELDS = [
  { name: 'newPassword', label: 'New password', type: 'password', autoComplete: 'new-password', hint: PASSWORD_HINT, check: checkNewPassword },
  { name: 'repeat', label: 'New password again', type: 'password', autoComplete: 'new-password', check: checkRepeat('newPassword') },
  CURRENT,
];

function DeleteAccount() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const { submit, busy, problem } = useSubmit(async () => {
    await api.deleteAccount(password);
    navigate('/');
  });
  return (
    <Card title="Delete account">
      <p className="mb-4">This removes your account and all your saved games.</p>
      <Button variant="secondary" onClick={() => setOpen(true)}>Delete my account</Button>
      <ConfirmDialog open={open} title="Delete your account?" confirmLabel="Delete for good" busy={busy} onConfirm={submit} onCancel={() => { setOpen(false); setPassword(''); }}>
        <div className="grid gap-3">
          <p>Your games can't be brought back.</p>
          {problem && <Message tone="warn" live title="That didn't work">{problem}</Message>}
          <Field label="Current password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
      </ConfirmDialog>
    </Card>
  );
}

export default function Account() {
  const navigate = useNavigate();
  const { status, data, error, retry } = useLoad(api.getAccount);
  const [saved, setSaved] = useState(null); // what was just saved; also empties the forms
  const logout = useSubmit(async () => { await api.logout(); navigate('/'); });

  if (status === 'loading') return <Loading />;
  if (status === 'error') return <LoadError error={error} onRetry={retry} />;
  const account = saved?.account ?? data;

  const save = (text, pick) => async (values) => {
    const updated = await api.updateAccount(pick(values));
    setSaved((last) => ({ account: updated, text, count: (last?.count ?? 0) + 1 }));
  };

  return (
    <div className="mx-auto grid w-full max-w-2xl gap-5">
      <h1 className="text-4xl font-extrabold">Your account</h1>
      {saved && <Message key={saved.count} tone="good" live title="Saved">{saved.text}</Message>}
      <Card>
        <p>Username: <strong className="break-words">{account.username}</strong></p>
        <p className="mb-4">Email: <strong className="break-words">{account.email}</strong></p>
        {logout.problem && <Message tone="warn" live>{logout.problem}</Message>}
        <div className="flex flex-wrap gap-3">
          {account.role === 'admin' && <Button to="/admin/events" variant="secondary">Manage life events</Button>}
          <Button onClick={logout.submit} busy={logout.busy}>Log out</Button>
        </div>
      </Card>
      <Card title="Change email">
        <AccountForm
          key={`email-${saved?.count}`} submitLabel="Save email"
          fields={[{ name: 'email', label: 'New email', type: 'email', autoComplete: 'email', check: checkEmail }, CURRENT]}
          onSubmit={save('Your email is changed.', ({ email, currentPassword }) => ({ email, currentPassword }))}
        />
      </Card>
      <Card title="Change password">
        <AccountForm
          key={`password-${saved?.count}`} submitLabel="Save password" fields={PASSWORD_FIELDS}
          onSubmit={save('Your password is changed. Other devices are logged out.', ({ newPassword, currentPassword }) => ({ newPassword, currentPassword }))}
        />
      </Card>
      <DeleteAccount />
    </div>
  );
}
