// AI email triage — scores Billy's inbox and surfaces the top 3 that need action today.
// Uses the existing Claude proxy; caches results for 15 minutes server-side.
import { getGoogleAccessToken } from '../_lib/google-token.js';

let cache = { data: null, fetchedAt: 0 };
const CACHE_MS = 15 * 60 * 1000;

async function fetchRawEmails(token) {
  const query = encodeURIComponent('newer_than:7d -in:trash -in:spam');
  const listRes = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=20&q=${query}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!listRes.ok) return [];
  const { messages = [] } = await listRes.json();

  return Promise.all(messages.map(async (m) => {
    const msgRes = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${m.id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    const msg = await msgRes.json();
    const hdrs = Object.fromEntries((msg.payload?.headers ?? []).map(h => [h.name, h.value]));
    const unread = (msg.labelIds ?? []).includes('UNREAD');
    const important = (msg.labelIds ?? []).includes('IMPORTANT');
    return {
      id: m.id,
      from: (hdrs.From ?? 'Unknown').replace(/<[^>]+>/, '').trim(),
      subject: hdrs.Subject ?? '(no subject)',
      snippet: (msg.snippet ?? '').slice(0, 150),
      unread,
      important,
    };
  }));
}

export default async function handler(req, res) {
  if (Date.now() - cache.fetchedAt < CACHE_MS && cache.data) {
    return res.json(cache.data);
  }

  const token = await getGoogleAccessToken();
  if (!token) return res.status(204).end();

  let emails;
  try {
    emails = await fetchRawEmails(token);
  } catch {
    return res.status(204).end();
  }
  if (emails.length === 0) return res.json({ top3: [], scored: [] });

  const apiKey = process.env.CLAUDE_API_KEY || process.env.VITE_CLAUDE_API_KEY;
  if (!apiKey) return res.status(204).end();

  const prompt = `You are JARVIS — Billy's executive AI. Billy is a film producer and CEO of Lemon Films.

Score these emails and identify the TOP 3 that need his personal action TODAY. Focus on: deals, contracts, signatures, time-sensitive asks, key industry contacts. Ignore newsletters, marketing, internal ops.

EMAILS:
${emails.map((e, i) => `[${e.id}] From: ${e.from} | Subject: ${e.subject} | Snippet: ${e.snippet} | Unread: ${e.unread} | Important: ${e.important}`).join('\n')}

Return ONLY valid JSON (no markdown, no explanation):
{
  "top3": [
    { "id": "...", "action_label": "one-line action Billy needs to take", "urgency": "HIGH|MED|LOW", "needs_reply": true|false },
    { "id": "...", "action_label": "...", "urgency": "...", "needs_reply": true|false },
    { "id": "...", "action_label": "...", "urgency": "...", "needs_reply": true|false }
  ]
}`;

  try {
    const claudeRes = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'claude-haiku-5-5',
        max_tokens: 600,
        messages: [{ role: 'user', content: prompt }],
      }),
    });

    if (!claudeRes.ok) return res.status(204).end();
    const claudeData = await claudeRes.json();
    const raw = (claudeData.content?.[0]?.text ?? '').trim();
    const parsed = JSON.parse(raw.replace(/^```json\n?/, '').replace(/\n?```$/, ''));

    // Merge triage data with original email metadata for the client
    const emailById = Object.fromEntries(emails.map(e => [e.id, e]));
    const top3 = (parsed.top3 ?? []).map(t => ({ ...emailById[t.id], ...t })).filter(t => t.from);

    const result = { top3, updatedAt: new Date().toISOString() };
    cache = { data: result, fetchedAt: Date.now() };
    res.json(result);
  } catch {
    res.status(204).end();
  }
}
