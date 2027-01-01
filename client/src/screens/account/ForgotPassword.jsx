import { useState } from 'react';
import { Link } from 'react-router';
import { Message } from '../../components/ui.jsx';
import { api } from '../../lib/api.js';
import { AccountForm, AccountPage } from './AccountForm.jsx';
import { checkEmail } from './checks.js';

const FIELDS = [{ name: 'email', label: 'Email', type: 'email', autoComplete: 'email', check: checkEmail }];

export default function ForgotPassword() {
  const [answer, setAnswer] = useState(null);
  return (
    <AccountPage title="Forgot your password?">
      {answer ? <Message live title="Check your email">{answer}</Message> : (
        <>
          <p className="mb-4">Enter the email you registered with, and we'll send a link to choose a new password.</p>
          <AccountForm fields={FIELDS} submitLabel="Send the link" onSubmit={async ({ email }) => setAnswer((await api.forgotPassword(email)).message)} />
        </>
      )}
      <p className="mt-5"><Link to="/login" className="font-bold underline">Back to log in</Link></p>
    </AccountPage>
  );
}
