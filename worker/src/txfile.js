/* 거래 원자료 보관 파일 읽기 전용 경로 — GET /tx/… · /silv/… → R2 버킷 jipyebo-data 의 같은 이름 객체를 그대로(calc #454, 대표 12/20 20:59 R2 승인).
   - 이름 검사: tx/ 또는 silv/ 아래, 영문·숫자·_·- 칸만, .json 또는 .json.gz 로 끝남(../ · // · 다른 폴더 불가)
   - 쓰기·목록 없음(GET·HEAD 만). 값·키 없는 공개 자료(국토부 공개 수준, 지번 가림 그대로)
   - CORS: 집예보 화면 주소(ALLOWED_ORIGINS)와 로컬 시험 화면(127.0.0.1·localhost — 사이트 자동 점검)만
   - 요청 절약(R2 읽기 Class B): 브라우저 하루 캐시(Cache-Control) + Cloudflare 캐시(caches.default — 사용자 도메인에서 동작, workers.dev 에서는 효과 없을 수 있음).
     없는 파일도 1시간 캐시 */
const KEY_RE = /^(tx|silv)\/[A-Za-z0-9_-]+(\/[A-Za-z0-9_-]+){0,3}\.json(\.gz)?$/;
export const TX_MAX_AGE = 86400;
/* ?m=지문(색인 yd 의 md5 = R2 ETag): 화면이 기대하는 판 — 캐시 사본이 다르면 버리고 R2 에서 다시 읽음. 지문을 안 적은 예전 화면은 10분만 캐시.
   엉뚱한 지문으로 R2 읽기를 늘리지 못하게, 방금(1분 안) 읽은 사본은 지문이 달라도 그대로 줌 */
export const TX_SHORT_AGE = 600, TX_RECHECK = 60;
const tagOf = h => String((h && h.get('ETag')) || '').replace(/^W\//, '').replace(/"/g, '');
/** 나가는 답의 캐시 시간 — 지문이 맞으면 하루(주소에 판이 들어 있음), 안 적었으면 10분, 다르면 저장하지 않음 */
function aged(resp, m) {
  if (resp.status !== 200) return resp;
  const h = new Headers(resp.headers); h.delete('X-Tx-At');
  h.set('Cache-Control', !m ? `public, max-age=${TX_SHORT_AGE}` : tagOf(h) === m ? `public, max-age=${TX_MAX_AGE}` : 'no-store');
  return new Response(resp.body, { status: resp.status, headers: h });
}

export function txKey(pathname) {
  let p = String(pathname || '');
  try { p = decodeURIComponent(p); } catch (e) { return ''; }
  p = p.replace(/^\/+/, '');
  if (p.indexOf('..') >= 0 || p.indexOf('//') >= 0 || p.length > 120) return '';
  return KEY_RE.test(p) ? p : '';
}

function withCors(resp, corsH) {
  const h = new Headers(resp.headers);
  for (const k in corsH) h.set(k, corsH[k]);
  return new Response(resp.body, { status: resp.status, headers: h });
}

/** corsH = 허락한 화면 주소의 CORS 머리(아니면 {}) */
export async function txFile(req, env, ctx, corsH) {
  corsH = corsH || {};
  const url = new URL(req.url);
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('method', { status: 405, headers: Object.assign({ Allow: 'GET, HEAD' }, corsH) });
  const key = txKey(url.pathname);
  if (!key) return new Response('bad path', { status: 400, headers: Object.assign({ 'Cache-Control': 'no-store' }, corsH) });
  const bucket = env && env.TXB;
  if (!bucket) return new Response('no store', { status: 503, headers: Object.assign({ 'Cache-Control': 'no-store' }, corsH) });
  const cache = (typeof caches !== 'undefined' && caches.default) || null;
  const m = (/^[0-9a-f]{32}$/.exec(url.searchParams.get('m') || '') || [''])[0];
  const ck = new Request(url.origin + '/' + key, { method: 'GET' });       // 주소 뒤 ?… 와 Origin 은 캐시 열쇠에서 뺌
  if (cache) {
    const hit = await cache.match(ck).catch(() => null);
    const old = hit && hit.status === 200 && m && tagOf(hit.headers) !== m && Date.now() - (+hit.headers.get('X-Tx-At') || 0) > TX_RECHECK * 1000;
    const gone = hit && hit.status === 404 && m && Date.now() - (+hit.headers.get('X-Tx-At') || 0) > TX_RECHECK * 1000;
    if (hit && !old && !gone) { const a = aged(hit, m); return withCors(req.method === 'HEAD' ? new Response(null, a) : a, corsH); }
  }
  const obj = await bucket.get(key);
  let resp;
  if (!obj) {
    resp = new Response('not found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600', 'X-Tx-At': String(Date.now()) } });
  } else {
    const h = new Headers();
    h.set('Content-Type', key.endsWith('.gz') ? 'application/octet-stream' : 'application/json; charset=utf-8');   // gzip 은 화면이 직접 풂(DecompressionStream) — Content-Encoding 안 붙임
    h.set('Cache-Control', `public, max-age=${TX_MAX_AGE}`);
    h.set('X-Tx-At', String(Date.now()));
    if (obj.httpEtag) h.set('ETag', obj.httpEtag);
    if (obj.size != null) h.set('Content-Length', String(obj.size));
    resp = new Response(obj.body, { status: 200, headers: h });
  }
  if (cache && ctx && ctx.waitUntil) ctx.waitUntil(cache.put(ck, resp.clone()).catch(() => null));
  const a = aged(resp, m); return withCors(req.method === 'HEAD' ? new Response(null, a) : a, corsH);
}
