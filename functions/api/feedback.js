// Cloudflare Pages Function: POST /api/feedback sends one feedback message to the maker through Resend.
// Secrets (set in Cloudflare, never in the code): RESEND_API_KEY. Optional: FEEDBACK_TO, FEEDBACK_FROM.
import { cleanFeedback, buildResendPayload } from '../../core/feedback-mail.js';

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export async function onRequestPost({ request, env }) {
  if (!env.RESEND_API_KEY) return json({ error: 'Feedback is not set up yet.' }, 503);
  const raw = await request.text();
  if (raw.length > 6000) return json({ error: 'That message is too long.' }, 413);
  let body;
  try { body = JSON.parse(raw); } catch { return json({ error: 'Something went wrong. Please try again.' }, 400); }
  if (body && body.website) return json({ ok: true }); // hidden field that only bots fill in
  const feedback = cleanFeedback(body);
  if (feedback.error) return json({ error: feedback.error }, 400);
  const payload = buildResendPayload({
    from: env.FEEDBACK_FROM || 'SecretSantaFest <onboarding@resend.dev>',
    to: env.FEEDBACK_TO || env.CONTACT_TO || 'akashbhalshankar07@gmail.com',
    feedback,
  });
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!r.ok) { console.error('resend', r.status, (await r.text()).slice(0, 300)); return json({ error: 'We could not send that just now. Please try again later.' }, 502); }
    return json({ ok: true });
  } catch {
    return json({ error: 'We could not send that just now. Please try again later.' }, 502);
  }
}

export const onRequest = () => json({ error: 'Use POST.' }, 405);
