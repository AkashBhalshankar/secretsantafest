// Vercel serverless function: POST /api/guide  { interest, budget }
// Receives ONLY the interest text and the budget. No names, no links, no event data.
// Nothing is logged or stored. Requires env ANTHROPIC_API_KEY.
import { cleanInterest, cleanBudget, buildPrompt, parseIdeas, makeLimiter } from './_guide-lib.js';

const allow = makeLimiter(8, 60_000);
const MODEL = process.env.GUIDE_MODEL || 'claude-haiku-5-5';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });
  if (!process.env.ANTHROPIC_API_KEY) return res.status(503).json({ error: 'AI Santa is not set up yet.' });

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (!allow(ip)) return res.status(429).json({ error: 'Too many requests. Try again in a minute.' });

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const interest = cleanInterest(body.interest);
  if (interest.length < 3) return res.status(400).json({ error: 'Tell us a little about their interests.' });
  const budget = cleanBudget(body.budget);
  const { system, user } = buildPrompt(interest, budget);

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({ model: MODEL, max_tokens: 700, system, messages: [{ role: 'user', content: user }] }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!r.ok) return res.status(502).json({ error: 'AI Santa is busy. Try again.' });
    const data = await r.json();
    const ideas = parseIdeas(data.content?.[0]?.text, budget);
    if (!ideas) return res.status(502).json({ error: 'AI Santa got confused. Try again.' });
    return res.status(200).json({ ideas, budget });
  } catch {
    return res.status(502).json({ error: 'AI Santa is busy. Try again.' });
  }
}
