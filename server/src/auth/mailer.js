const BREVO_URL = 'https://api.brevo.com/v3/smtp/email';

/** Sends email through Brevo's HTTPS API, because Render's free plan blocks SMTP. */
export function createBrevoMailer({ apiKey, from, fetch = globalThis.fetch }) {
  return {
    async sendResetLink({ to, link, minutes }) {
      const lines = [
        'Someone asked to reset the password for your Pawket account.',
        `This link works once, for ${minutes} minutes:`,
      ];
      const ending = "If this wasn't you, you can ignore this email. Your password has not changed.";
      const response = await fetch(BREVO_URL, {
        method: 'POST',
        headers: { 'api-key': apiKey, 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          sender: { name: 'Pawket', email: from },
          to: [{ email: to }],
          subject: 'Reset your Pawket password',
          textContent: [...lines, link, ending].join('\n\n'),
          htmlContent: `<p>${lines.join('</p><p>')}</p><p><a href="${link}">Choose a new password</a></p><p>${ending}</p>`,
        }),
        signal: AbortSignal.timeout(10_000),
      });
      // The reply may repeat the address, so only the status is kept.
      if (!response.ok) throw new Error(`Brevo answered with status ${response.status}`);
    },
  };
}

// Chooses how reset links are sent. Without Brevo's settings, development prints the link so the
// page can be tried; production never does, because the link works like a password.
export function createMailer({ isProduction, brevoApiKey, emailFrom }) {
  if (brevoApiKey && emailFrom) return createBrevoMailer({ apiKey: brevoApiKey, from: emailFrom });
  return {
    async sendResetLink({ link }) {
      if (isProduction) throw new Error('BREVO_API_KEY and EMAIL_FROM are not set, so no email was sent');
      console.log(`Development only, not emailed. Password reset link: ${link}`);
    },
  };
}
