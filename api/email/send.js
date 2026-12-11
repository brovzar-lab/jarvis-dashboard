// Gmail send endpoint — used by JARVIS voice command "send it" after drafting a reply.
// Requires to, subject, body in POST body. Uses same OAuth refresh token as email/calendar.
import { getGoogleAccessToken } from '../_lib/google-token.js';

function makeRfc2822(to, subject, body) {
  const lines = [
    `To: ${to}`,
    `Subject: ${subject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    '',
    body,
  ];
  return Buffer.from(lines.join('\r\n')).toString('base64url');
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { to, subject, body } = req.body ?? {};
  if (!to || !subject || !body) {
    return res.status(400).json({ error: 'to, subject, and body are required' });
  }

  const token = await getGoogleAccessToken();
  if (!token) return res.status(503).json({ error: 'Google auth not configured' });

  try {
    const raw = makeRfc2822(to, subject, body);
    const sendRes = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ raw }),
    });

    if (!sendRes.ok) {
      const err = await sendRes.json().catch(() => ({}));
      return res.status(sendRes.status).json({ error: err.error?.message ?? 'Send failed' });
    }

    const data = await sendRes.json();
    res.json({ success: true, messageId: data.id });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
}
