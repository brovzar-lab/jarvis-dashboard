// Industry intelligence feed — fetches RSS from Deadline, Variety, Box Office Mojo,
// then has Claude summarize to 5 bullets relevant to Lemon Films / Billy's world.
// Cached for 4 hours; returns 204 gracefully if anything fails.

let cache = { data: null, fetchedAt: 0 };
const CACHE_MS = 4 * 60 * 60 * 1000;

const FEEDS = [
  { name: 'Deadline', url: 'https://deadline.com/feed/' },
  { name: 'Variety', url: 'https://variety.com/feed/' },
  { name: 'The Hollywood Reporter', url: 'https://www.hollywoodreporter.com/feed/' },
];

async function fetchRssHeadlines(feed) {
  try {
    const res = await fetch(feed.url, {
      headers: { 'User-Agent': 'JARVIS/2.0 (executive-dashboard)' },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const items = [...xml.matchAll(/<item[\s\S]*?<title><!\[CDATA\[([^\]]+)\]\]><\/title>|<title>([^<]+)<\/title>/g)];
    const descriptions = [...xml.matchAll(/<description><!\[CDATA\[([^\]]{0,300})\]\]><\/description>|<description>([^<]{0,300})<\/description>/g)];
    return items.slice(0, 8).map((m, i) => {
      const title = (m[1] || m[2] || '').trim();
      const desc = (descriptions[i]?.[1] || descriptions[i]?.[2] || '').replace(/<[^>]+>/g, '').trim().slice(0, 200);
      return `[${feed.name}] ${title}${desc ? ': ' + desc : ''}`;
    }).filter(h => h.length > 10);
  } catch {
    return [];
  }
}

export default async function handler(req, res) {
  if (Date.now() - cache.fetchedAt < CACHE_MS && cache.data) {
    return res.json(cache.data);
  }

  const apiKey = process.env.CLAUDE_API_KEY || process.env.VITE_CLAUDE_API_KEY;
  if (!apiKey) return res.status(204).end();

  const allHeadlines = (await Promise.all(FEEDS.map(fetchRssHeadlines))).flat();
  if (allHeadlines.length === 0) return res.status(204).end();

  const prompt = `You are JARVIS briefing Billy, a film producer and CEO of Lemon Films (independent film company based in Mexico City).

Here are today's entertainment industry headlines:
${allHeadlines.join('\n')}

Select and summarize the 5 most relevant items for Billy. Focus on: streaming deals, box office results, distribution news, independent film business, Latin American market, notable acquisitions, festival news. Skip celebrity gossip.

Return ONLY valid JSON (no markdown):
{
  "bullets": [
    { "source": "Deadline", "headline": "one-line summary in plain English", "relevance": "why this matters for Billy in one phrase" },
    ...5 total
  ],
  "updatedAt": "${new Date().toISOString()}"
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
        max_tokens: 800,
        messages: [{ role: 'user', content: prompt }],
      }),
    });

    if (!claudeRes.ok) return res.status(204).end();
    const claudeData = await claudeRes.json();
    const raw = (claudeData.content?.[0]?.text ?? '').trim();
    const parsed = JSON.parse(raw.replace(/^```json\n?/, '').replace(/\n?```$/, ''));

    cache = { data: parsed, fetchedAt: Date.now() };
    res.json(parsed);
  } catch {
    res.status(204).end();
  }
}
