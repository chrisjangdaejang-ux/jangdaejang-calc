/* #196 — 50 independent browser contexts share only public static GETs for one run.
   The four live UI checks in owner-gate.js remain unchanged. This is not a load test.
   Never cache API/POST, owner manuscript, cookies, private data or a successful substitute
   for a failed upstream response. A rate-limit is a failed/unverified gate, not a pass. */
'use strict';
const SITE = 'https://chrisjangdaejang-ux.github.io/jangdaejang-calc/';
const DATA = 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/';
function publicSnapshot(site, ix, briefs) {
  if (String(site).replace(/\/?$/, '/') !== SITE) return null;
  const entries = new Map(), pending = new Map(), seeds = new Map();
  const stats = { upstream: 0, hits: 0, seeded: 0, bytes: 0, fatal: 0, blocked: false, firstFailure: '' };
  const budget = 96 * 1024 * 1024, maxFile = 16 * 1024 * 1024;
  const seed = (p, value) => seeds.set(DATA + p, { status: 200, headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' }, body: JSON.stringify(value) });
  if (ix) seed('data/brief/index.json', ix);
  Object.keys(briefs || {}).filter(g => /^\d{5}$/.test(g)).forEach(g => seed('data/brief/' + g + '.json', briefs[g]));
  function match(url) {
    const s = String(url);
    return (s.startsWith(SITE) || s.startsWith(DATA)) && !/\/assistant\/owner-msg\.json(?:[?#]|$)/.test(s);
  }
  function failure(reason, block) {
    stats.fatal++;
    if (!stats.firstFailure) stats.firstFailure = reason;
    if (block) stats.blocked = true;
  }
  const unavailable = () => ({ status: 503, headers: { 'content-type': 'text/plain; charset=utf-8', 'access-control-allow-origin': '*' }, body: 'Public snapshot unavailable: verification must fail' });
  let blockedResponse = null;
  async function load(route, url) {
    if (stats.blocked) return blockedResponse || unavailable();
    stats.upstream++;
    let response;
    try {
      response = await route.fetch({ maxRedirects: 0, timeout: 20000 });
      const status = response.status(), headers = Object.assign({}, response.headers()), body = await response.body();
      // Public static responses must not carry per-user cookies or authentication variants.
      if (headers['set-cookie'] || /(?:cookie|authorization)/i.test(headers.vary || '')) {
        failure('public response varies by user', false); return unavailable();
      }
      ['content-length', 'content-encoding', 'transfer-encoding', 'connection'].forEach(k => delete headers[k]);
      const value = { status, headers, body };
      const limited = status === 429 || status === 403 || (/text\/html/i.test(headers['content-type'] || '') && /rate limit exceeded/i.test(body.toString('utf8', 0, 4096)));
      if (limited) {
        failure('upstream access limited (' + status + ')', true);
        blockedResponse = value;
        return value;
      }
      if (status >= 500 || (status >= 400 && status !== 404)) failure('upstream HTTP ' + status, false);
      if (status === 200 || status === 404) {
        if (body.length > maxFile || stats.bytes + body.length > budget) {
          failure('public snapshot memory budget exceeded', true);
          return unavailable();
        }
        entries.set(url, value); stats.bytes += body.length;
      }
      return value;
    } catch (_) {
      failure('public resource fetch failed', false); return unavailable();
    } finally {
      if (response && typeof response.dispose === 'function') await response.dispose().catch(() => {});
    }
  }
  async function handle(route) {
    const req = route.request(), url = req.url(), headers = req.headers();
    if (!match(url) || req.method() !== 'GET' || headers.authorization || headers.cookie) return route.fallback();
    const seeded = seeds.get(url.split('?')[0]);
    if (seeded) { stats.seeded++; return route.fulfill(seeded); }
    let value = entries.get(url);
    if (value) stats.hits++;
    else if (pending.has(url)) { stats.hits++; value = await pending.get(url); }
    else {
      const p = load(route, url); pending.set(url, p);
      try { value = await p; } finally { pending.delete(url); }
    }
    return route.fulfill(value);
  }
  return { match, handle, stats };
}
module.exports = { publicSnapshot, SITE, DATA };
