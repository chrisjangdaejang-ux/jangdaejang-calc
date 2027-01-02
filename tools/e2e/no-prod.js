/* 시험이 운영 서버(AI 상담 서버 = 원자료 /tx·/silv 를 주는 곳)를 부르지 못하게 막는 한 곳 — 2027-01-02 시험이 하루 한도를 다 써서 비서톡이 위험했던 일.
   · tools/run-tests.sh 가 모든 시험 앞에 미리 읽고(NODE_OPTIONS), 화면 시험 도구 e2e/lib.js 도 읽음(바로 실행해도 걸리게)
   · 나가려던 요청은 보내지 않고 실패로 적음. 시험이 그 실패를 삼키고 끝나도 마지막에 종료 코드를 1로 바꿈 — 조용히 통과하지 않음
   · 원자료가 필요한 화면 시험은 저장해 둔 자료(e2e/tx)나 JDJ_TX_DIR(내려받아 둔 사본)로 답함. 거기 없는 파일은 '없음'이 아니라 실패
   · 꼭 운영 서버를 봐야 하는 확인(사람이 직접 실행)은 JDJ_ALLOW_PROD=<최대 횟수>. 부른 횟수를 끝에 적음 */
'use strict';
const fs = require('fs'), path = require('path'), KEY = Symbol.for('jdj.noProd');
if (globalThis[KEY]) { module.exports = globalThis[KEY]; return; }
const RX = /^(?:https?:\/\/)?(?:[^/@]*\.)?chrisjangdaejang\.workers\.dev(?=[:/?#]|$)/i, leaks = [], MAX = Math.max(0, +process.env.JDJ_ALLOW_PROD || 0); let used = 0;
const isProd = u => RX.test(String(u || ''));
/** 운영 서버로 보내도 되는지: 허락한 횟수 안이면 세고 true, 아니면 새는 호출로 적고 false */
const allow = (u, how) => { if (!isProd(u)) return true; if (used < MAX) { used++; return true; } leaks.push(`${how || ''} ${String(u).replace(/\?.*$/, '').slice(0, 140)}`.trim()); return false; };
const err = u => new Error('시험이 운영 서버를 부르려 해서 막음: ' + String(u).replace(/\?.*$/, '').slice(0, 140));
/** 저장해 둔 원자료에서 찾기: 'tx/comm/11680/2026.json.gz' → Buffer | null */
const DIRS = [process.env.JDJ_TX_DIR || '', path.join(__dirname, 'tx')].filter(Boolean);
const saved = rel => { if (!/^(tx|silv)\/[\w./-]+$/.test(rel) || rel.includes('..')) return null; for (const d of DIRS) { const f = path.join(d, rel); if (fs.existsSync(f)) return fs.readFileSync(f); } return null; };
const hits = new Map();
const f0 = globalThis.fetch;
if (f0) globalThis.fetch = function (u, o) { const s = String((u && u.url) || u); const b = used < MAX || !isProd(s) || (o && o.method && o.method !== 'GET') ? null : saved(new URL(s).pathname.slice(1)); if (b) { hits.set(s, (hits.get(s) || 0) + 1); return Promise.resolve(new Response(b, { status: 200 })); } return allow(s, 'fetch') ? f0.call(this, u, o) : Promise.reject(err(s)); };
for (const m of ['http', 'https']) { const H = require(m); for (const k of ['request', 'get']) { const r0 = H[k]; H[k] = function (a, ...z) {
  const s = typeof a === 'string' ? a : a && a.href ? a.href : a ? 'https://' + String(a.hostname || a.host || '') + String(a.path || '/') : ''; if (!allow(s, m)) throw err(s); return r0.call(this, a, ...z); }; } }
/** 화면(브라우저 창)에 걸기: 운영 서버 주소는 저장해 둔 원자료로만 답하고, 없으면 막고 새는 호출로 적음 */
async function guard(ctx) {
  if (ctx[KEY]) return; ctx[KEY] = 1;
  /* 화면이 넘어가거나 닫히는 중이면 답할 곳이 없음 → 그 요청만 끊음(시험 전체가 멈추지 않게). 끊긴 요청은 화면에서 '못 받음'이 되어 시험이 알아챔 */
  const safe = fn => async r => { try { await fn(r); } catch (e) { await r.abort().catch(() => {}); } };
  const SOON = new Map();
  await ctx.route(isProdUrl, safe(async r => {
    const q = r.request(), u = new URL(q.url()), rel = decodeURIComponent(u.pathname).replace(/^\//, ''), H = { 'access-control-allow-origin': '*' };
    if (q.method() === 'GET') { const b = SOON.get(rel) || saved(rel); if (b) { hits.set(rel, (hits.get(rel) || 0) + 1); return r.fulfill({ status: 200, headers: H, contentType: 'application/octet-stream', body: b }); } }
    if (used < MAX) { used++; return r.continue(); }
    leaks.push(`화면 ${q.method()} ${u.pathname.slice(0, 120)}`); return r.abort();
  }));
  /* 상가·통건물·공장: 화면이 '공개 파일 뒤에 이번 달 신고분'을 붙이는 동작도 계속 시험되게, 그 시·군·구 공개 파일의 거래 몇 줄을 다음 달 2일·금액 +1,000만 원으로 바꾼 시험 줄로 답함.
     공개 파일이 이미 이번 달까지면 실제처럼 붙일 것이 없음. 그보다 옛 연도는 답하지 않음(부르면 실패) */
  const soon = async (r, k, g) => { const u = new URL(r.request().url()), base = u.href.replace(/\/data\/tx\/.*$/, '/data/'), q = await r.fetch({ url: base + 'comm/' + g + '.json' }); if (!q.ok()) return null;
    const d = await q.json(), t = String(d.to || ''); if (!/^\d{6}$/.test(t)) return null; const m = +t.slice(4) === 12 ? String(+t.slice(0, 4) + 1) + '01' : String(+t + 1), now = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 7).replace('-', '');
    if (m > now) return { y: m.slice(0, 4), rows: [] }; const T = k === 'indu' ? (d.ind || {}).tr || {} : d.tr || {}, L = [].concat(k === 'bldg' ? [] : T.c || [], k === 'comm' ? [] : T.g || []).slice(0, 4);
    return { y: m.slice(0, 4), rows: L.map(x => { const z = x.slice(); z[0] = +(m + '02'); z[8] = (+z[8] || 0) + 1000; if (k === 'indu') z[11] = z[11] || 'c'; return z; }) }; };
  await ctx.route(/\/jangdaejang-data\/data\/tx\/(comm|bldg|indu)\/\d{5}\.json/, safe(async r => {
    const m = /tx\/(\w+)\/(\d{5})\.json/.exec(r.request().url()), x = await soon(r, m[1], m[2]); if (!x) return r.fallback(); const q = await r.fetch(); if (!q.ok()) return r.fulfill({ response: q });
    const ix = await q.json(), yr = +x.y; for (const y of Object.keys(ix.y || {})) if (+y >= yr) delete ix.y[y]; if (x.rows.length) { ix.y[x.y] = x.rows.length; SOON.set(`tx/${m[1]}/${m[2]}/${x.y}.json.gz`, Buffer.from(JSON.stringify({ k: m[1], g: m[2], y: yr, r: x.rows }))); } delete ix.yd;
    return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify(ix) });
  }));
  /* 연도 파일을 저장본으로 줄 때는 그 색인도 같은 날 저장본으로(건수·지문이 어긋나지 않게). 저장본이 없는 지역·종류는 공개 색인 그대로 */
  await ctx.route(/\/jangdaejang-data\/data\/(tx\/(?!comm|bldg|indu)[a-z]+\/\d{5}\.json|silv\/\d{5}\/index\.json)/, safe(async r => {
    const b = saved(decodeURIComponent(new URL(r.request().url()).pathname).replace(/^.*\/jangdaejang-data\/data\//, '')); return b ? r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: b }) : r.fallback();
  }));
}
const isProdUrl = u => isProd(u.href || u);
/* playwright 를 어디서 불러오든 새 창마다 먼저 막기를 걸음(시험이 따로 거는 가짜 응답은 나중에 걸려 먼저 쓰임) */
const Mod = require('module'), load0 = Mod._load;
Mod._load = function (id) { const m = load0.apply(this, arguments); if (/(^|[\\/])playwright(-core)?$/.test(String(id)) && m && m.chromium && !m.chromium[KEY]) { const C = m.chromium, l0 = C.launch; C[KEY] = 1;
  C.launch = async function () { const b = await l0.apply(C, arguments), c0 = b.newContext.bind(b); b.newContext = async o => { const c = await c0(o); await guard(c); return c; }; b.newPage = async o => { const c = await b.newContext(o), p = await c.newPage(); p.once('close', () => c.close().catch(() => {})); return p; }; return b; }; } return m; };
process.on('exit', c => {
  if (used) console.log(`운영 서버를 부른 횟수 ${used}(허락 ${MAX})`);
  if (hits.size) { const o = [...hits.keys()].filter(x => !/tx\/land\//.test(x)); console.log(`운영 서버 대신 저장해 둔 자료로 답함 ${[...hits.values()].reduce((x, y) => x + y, 0)}번(${hits.size}파일${o.length ? ' · 땅 밖: ' + o.slice(0, 6).join(' ') : ''})`); }
  if (!leaks.length) return; const L = [...new Set(leaks)];
  console.log(`실패: 시험이 운영 서버를 ${leaks.length}번 부르려 함(모두 막음)\n  ` + L.slice(0, 12).join('\n  ')); if (!c) process.exitCode = 1;
});
module.exports = globalThis[KEY] = { isProd, guard, saved, leaks, hits, allow };
