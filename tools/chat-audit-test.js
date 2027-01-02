/* AI 대화 기록 조사(tools/chat-audit.js + worker /hist/audit) — 개수만 세고 아무것도 바꾸지 않는지. 실행: node tools/chat-audit-test.js </dev/null
   바깥 서버에는 접속하지 않음. node:sqlite 가 있으면 진짜 SQLite, 없으면 같은 문장만 흉내 */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), Mod = require('module'), crypto = require('crypto'), ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0; const check = (n, c, x) => { if (c) pass++; else { fail++; console.log('  실패:', n, x !== undefined ? JSON.stringify(x).slice(0, 500) : ''); } };
if (typeof Mod.register === 'function') Mod.register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s === 'cloudflare:workers') return { url: 'data:text/javascript,' + encodeURIComponent('export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }'), shortCircuit: true }; return n(s, c); }`));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'caud-'));
for (const f of fs.readdirSync(path.join(ROOT, 'worker', 'src'))) if (/\.js$/.test(f) && f !== 'gas.gen.js') fs.copyFileSync(path.join(ROOT, 'worker', 'src', f), path.join(TMP, f.replace(/\.js$/, '.mjs')));
fs.writeFileSync(path.join(TMP, 'gas.gen.mjs'), require('../worker/build.js').generate());
for (const f of fs.readdirSync(TMP)) { const p = path.join(TMP, f); fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/from '\.\/([a-z0-9.]+)\.js'/g, "from './$1.mjs'")); }
let SQ = null; try { SQ = require('node:sqlite').DatabaseSync; } catch (e) {}
/* 저장소 하나: n 줄 · gone 표시. 쓰기 문장이 오면 wrote 에 적힘 */
function store(n, gone, none) {
  const wrote = []; let db = null; if (SQ && !none) { db = new SQ(':memory:'); db.exec('CREATE TABLE msgs(id TEXT, text TEXT); CREATE TABLE meta(k TEXT, v INTEGER)'); for (let i = 0; i < n; i++) db.prepare('INSERT INTO msgs VALUES(?, ?)').run('m' + i, '비밀대화'); if (gone) db.prepare("INSERT INTO meta VALUES('gone', 1)").run(); } else if (SQ) db = new SQ(':memory:');
  const exec = (q, ...p) => { if (!/^\s*SELECT/.test(q)) wrote.push(q); const R = r => ({ toArray: () => r }); if (db) return R(db.prepare(q).all(...p)); if (/sqlite_master/.test(q)) return R(none ? [] : [{ name: p[0] }]); if (/COUNT/.test(q)) return R([{ n }]); if (/'gone'/.test(q)) return R(gone ? [{ v: 1 }] : []); throw new Error('흉내 못 함 ' + q); };
  const w = k => async () => { wrote.push(k); }; return { wrote, ctx: { storage: { sql: { exec }, transactionSync: f => f(), getAlarm: async () => null, setAlarm: w('setAlarm'), deleteAlarm: w('deleteAlarm'), deleteAll: w('deleteAll') } } };
}
(async () => {
  const W = await import(path.join(TMP, 'index.mjs')), CS = await import(path.join(TMP, 'chatstore.mjs')), { audit } = require('./chat-audit.js'), TT = 't'.repeat(32), PT = 'p'.repeat(32);
  const hex = n => crypto.createHash('sha256').update('ns' + n).digest('hex'), u = i => crypto.createHash('md5').update('u' + i).digest('hex'), idOf = i => hex('chat|' + u(i));
  const S = {}, put = (i, ...a) => { S[idOf(i)] = store(...a); }; for (let i = 0; i < 230; i++) put(i, 3);            // 회원 230명
  put('d', 2); put('x1', 5); put('x2', 7); put('g', 0, 1); put('e', 0, 0, true);                                       // 처리 중 · 남은 두 곳(12줄) · 표시만 · 빈 곳
  const env = { AI_TEST_TOKEN: TT, PUSH_TOKEN: PT, GAS_URL: 'https://gas.test', CHATS: { idFromName: n => ({ toString: () => hex(n) }), idFromString: s => s, get: id => { if (!S[id]) throw new Error('없음'); return new CS.ChatStore(S[id].ctx, {}); } } };
  let asked = null; const calls = []; let gas = () => ({ ok: true, live: Array.from({ length: 230 }, (_, i) => u(i)), doing: [u('d')] }), PAGE = 100, cfBad = 0, extra = [];
  const J = (o, s) => new Response(JSON.stringify(o), { status: s || 200 });
  const F = globalThis.fetch = async (url, o) => { url = String(url); calls.push(url); if (url === 'https://gas.test') { asked = JSON.parse(o.body); return J(gas(asked)); }
    if (/workers\.dev/.test(url)) return W.default.fetch(new Request(url, { method: 'POST', headers: o.headers, body: o.body }), env, { waitUntil() {} });
    if (/objects\?/.test(url)) { if (cfBad) return J({ success: false }, 403); const L = Object.keys(S).concat(extra), c = +(new URL(url).searchParams.get('cursor') || 0); return J({ success: true, result: L.slice(c, c + PAGE).map(id => ({ id, hasStoredData: true })), result_info: { cursor: c + PAGE < L.length ? String(c + PAGE) : '' } }); }
    return J({ success: true, result: [{ id: 'L', class: 'Ledger', script: 'jipyebo-ai' }, { id: 'N', class: 'ChatStore', script: 'jipyebo-ai' }] }); };
  const run = () => audit({ fetch: F, token: 'cf', acc: 'acc', tok: PT, wk: 'https://jipyebo-ai.test.workers.dev' }), err = async () => { try { await run(); return ''; } catch (e) { return e.message; } };
  const T = await run(); check('여러 쪽 목록 · 회원/처리 중/남은 곳/표시만/빈 곳을 따로 셈', T.stores === 235 && T.live === 230 && T.doing === 1 && T.left === 2 && T.msgs === 12 && T.mark === 1 && T.empty === 1 && T.bad === 0, T);
  check('저장소 목록을 먼저, 회원 목록을 나중에', calls.findIndex(x => x === 'https://gas.test') > calls.map(x => /objects\?/.test(x)).lastIndexOf(true)); check('아무것도 만들거나 지우지 않음', Object.values(S).every(s => s.wrote.length === 0));
  const post = async (b, o) => { const r = await W.default.fetch(new Request('https://a.workers.dev/hist/audit', { method: 'POST', body: JSON.stringify(b) }), Object.assign({}, env, o), { waitUntil() {} }); return [r.status, await r.text()]; };
  const one = await post({ tok: PT, ids: [idOf('x1')] }); check('답에는 숫자만(글·번호 없음)', one[0] === 200 && !/비밀대화|[0-9a-f]{16}/.test(one[1]), one);
  check('열쇠가 없거나 틀리면, 또 시험 토큰으로는 403', (await Promise.all([{}, { tok: 'z'.repeat(32) }, { code: TT }, { tok: TT }].map(x => post(Object.assign({ ids: [idOf(1)] }, x))))).every(r => r[0] === 403) && (await post({ tok: '', ids: [idOf(1)] }, { PUSH_TOKEN: '' }))[0] === 403); check('구글 서버에도 서버끼리의 열쇠로 물음', asked && asked.tok === PT && !asked.code); check('번호 모양이 틀리거나 100개 넘으면 400', (await post({ tok: PT, ids: ['x'] }))[0] === 400 && (await post({ tok: PT, ids: Array(101).fill(idOf(1)) }))[0] === 400);
  const g0 = gas; for (const [n, g] of [['회원 목록이 비면', () => ({ ok: true, live: [], doing: [] })], ['회원 목록 오류면', () => ({ ok: false })], ['처리 중 목록이 없으면', () => ({ ok: true, live: [u(1)] })]]) { gas = g; check(n + ' 세지 않고 실패(모두 남은 자료로 오해하지 않게)', /503/.test(await err())); } gas = g0;
  extra = [hex('못 읽는 곳')]; check('못 읽은 저장소가 있으면 다 셌다고 하지 않음', /읽지 못한/.test(await err())); extra = []; cfBad = 1; check('목록 권한이 없으면 실패로 끝남', /403/.test(await err()));
  console.log(`AI 대화 기록 조사(${SQ ? '진짜' : '가짜'} SQLite): ${pass}개 통과, ${fail}개 실패`); process.exit(fail ? 1 : 0);
})();
