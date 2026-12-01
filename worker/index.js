// Cloudflare Worker: serves the built site from ./dist and handles POST /api/feedback.
import { onRequestPost } from '../functions/api/feedback.js';

const json = (o, status) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/feedback') {
      return request.method === 'POST' ? onRequestPost({ request, env }) : json({ error: 'Use POST.' }, 405);
    }
    return env.ASSETS.fetch(request);
  },
};
