import { page } from './pages.mjs';

export function rateLimiter(max = 30, windowMs = 60000) {
  const hits = new Map();
  return (key, now = Date.now()) => {
    if (hits.size > 10000) hits.clear();
    const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
    recent.push(now);
    hits.set(key, recent);
    return recent.length > max;
  };
}

const SECURITY = {
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'no-referrer',
  'strict-transport-security': 'max-age=31536000; includeSubDomains',
  'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'",
};

/** POST /verify, GET /health, /privacy, /terms, /support. */
export function createHandler({ verify, config, limited = rateLimiter() }) {
  return function handler(req, res) {
    const send = (status, body, type = 'application/json') => {
      res.writeHead(status, { ...SECURITY, 'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-store' });
      res.end(typeof body === 'string' ? body : JSON.stringify(body));
    };
    const path = new URL(req.url, 'http://x').pathname.replace(/\/+$/, '') || '/';

    if (req.method === 'GET') {
      if (path === '/health') return send(200, { ok: true });
      const html = page(path.slice(1), config);
      return html ? send(200, html, 'text/html') : send(404, { error: 'not found' });
    }
    if (req.method !== 'POST' || path !== '/verify') return send(405, { valid: false });

    const forwarded = config.trustProxy && req.headers['x-forwarded-for'];
    const ip = forwarded ? String(forwarded).split(',')[0].trim() : req.socket.remoteAddress;
    if (limited(ip)) return send(429, { valid: false });

    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 8192) req.destroy();
      else chunks.push(chunk);
    });
    req.on('end', async () => {
      let input;
      try {
        input = JSON.parse(Buffer.concat(chunks));
      } catch {
        return send(400, { valid: false });
      }
      const result = await verify(input);
      send(result.status, result.body);
    });
  };
}
