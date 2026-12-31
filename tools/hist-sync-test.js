/* 대화 기록 계정 저장(대표 2026-12-15) 자동 검증 — 실행: node tools/hist-sync-test.js </dev/null
   ① 새 서버 저장소 ChatStore(worker/src/chatstore.js): 보내기(덮어쓰기)·받기(쪽 나누기)·같은 id 하나·글/카드 상한·개인정보 가리기·1000개 상한·지우기·보관 기간(365일 무접속 삭제·2년)
   ② 새 서버 /hist/* 인증: 세션 없음·동의 없음 거절 · 지우기는 동의 없이도 · 10분 기억 · 구글 서버 연결 안 됨 · 다른 주소 거절
   ③ 구글 서버 chatAuth(agent-backend.gs v143): 카카오 회원번호가 아닌 해시를 돌려주고 동의일을 그대로 따름
   ④ 화면 쪽(assets/hist-sync.js): 합치기 순서·중복 · 보내기는 기다리지 않음(타이머만) · 실패해도 조용히 다시 · 두 기기 이어 보기 · 동의 끄면 서버 사본 삭제
   저장소는 SQLite 입니다 — 이 컴퓨터에 node:sqlite(Node 22.5+)가 있으면 진짜 SQLite 로, 없으면(배포 시험 Node 20) 같은 문장만 흉내 내는 가짜로 같은 시험을 돌려요. 바깥 서버에는 접속하지 않아요. */
'use strict';
globalThis.JDJ_SITE = Object.assign(globalThis.JDJ_SITE || {}, { ACCT_SYNC_LIVE: true });   // 시험은 켠 상태(운영은 처리방침 승인 전 false — 아래 '꺼짐' 시험)

const fs = require('fs'), path = require('path'), os = require('os'), Mod = require('module');
const ROOT = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
const check = (name, cond, extra) => { if (cond) pass++; else { fail++; console.log('  실패:', name, extra !== undefined ? JSON.stringify(extra).slice(0, 500) : ''); } };

/* 'cloudflare:workers' 를 node 에서 흉내(DurableObject 바탕 클래스만) */
if (typeof Mod.register === 'function') {
  const hook = 'data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s === 'cloudflare:workers') return { url: 'data:text/javascript,' + encodeURIComponent('export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }'), shortCircuit: true }; return n(s, c); }`);
  Mod.register(hook);
}
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'hist-'));
for (const f of fs.readdirSync(path.join(ROOT, 'worker', 'src'))) if (/\.js$/.test(f) && f !== 'gas.gen.js') fs.copyFileSync(path.join(ROOT, 'worker', 'src', f), path.join(TMP, f.replace(/\.js$/, '.mjs')));
fs.writeFileSync(path.join(TMP, 'gas.gen.mjs'), require('../worker/build.js').generate());
for (const f of fs.readdirSync(TMP)) { const p = path.join(TMP, f); fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/from '\.\/([a-z0-9.]+)\.js'/g, "from './$1.mjs'")); }

/* ---------- 가짜 SQLite: 저장소가 쓰는 문장만(다른 문장이 나오면 오류 — 문장이 바뀌면 이 시험도 함께 고치게) ---------- */
function mockSql() {
  let T = null;
  const norm = q => q.replace(/\s+/g, ' ').trim();
  const out = rows => ({ toArray: () => rows, one: () => rows[0] });
  const exec = (q, ...p) => {
    q = norm(q);
    if (/^CREATE (TABLE|INDEX)/.test(q)) { if (/^CREATE TABLE IF NOT EXISTS msgs/.test(q) && !T) T = { msgs: new Map(), meta: new Map() }; return out([]); }
    if (!T) throw new Error('no such table');
    let m;
    if (/^INSERT INTO msgs\(id, at, role, text, card, seq\) VALUES\(\?, \?, \?, \?, \?, \?\) ON CONFLICT\(id\) DO UPDATE/.test(q)) { T.msgs.set(p[0], { id: p[0], at: p[1], role: p[2], text: p[3], card: p[4], seq: p[5] }); return out([]); }
    if (/^INSERT INTO meta\(k, v\) VALUES\(\?, \?\) ON CONFLICT\(k\) DO UPDATE SET v = excluded.v$/.test(q)) { T.meta.set(p[0], p[1]); return out([]); }
    if (q === 'SELECT v FROM meta WHERE k = ?') return out(T.meta.has(p[0]) ? [{ v: T.meta.get(p[0]) }] : []);
    if (q === 'DELETE FROM msgs WHERE at < ?') { for (const [k, r] of Array.from(T.msgs)) if (r.at < p[0]) T.msgs.delete(k); return out([]); }
    if (q === 'SELECT COUNT(*) AS n FROM msgs') return out([{ n: T.msgs.size }]);
    if (q === 'DELETE FROM msgs WHERE id IN (SELECT id FROM msgs ORDER BY at DESC, seq DESC LIMIT -1 OFFSET ?)') { Array.from(T.msgs.values()).sort((a, b) => b.at - a.at || b.seq - a.seq).slice(p[0]).forEach(r => T.msgs.delete(r.id)); return out([]); }
    if (q === 'SELECT id, at, role, text, card, seq FROM msgs WHERE seq > ? ORDER BY seq LIMIT ?') return out(Array.from(T.msgs.values()).filter(r => r.seq > p[0]).sort((a, b) => a.seq - b.seq).slice(0, p[1]).map(r => Object.assign({}, r)));
    throw new Error('흉내 낼 수 없는 문장: ' + q);
  };
  return { exec, reset: () => { T = null; }, rows: () => (T ? Array.from(T.msgs.values()) : []) };
}
function realSql() {
  const { DatabaseSync } = require('node:sqlite');
  let db = new DatabaseSync(':memory:');
  const exec = (q, ...p) => { const st = db.prepare(q); if (/^\s*SELECT/i.test(q)) { const rows = st.all(...p).map(r => Object.assign({}, r)); return { toArray: () => rows, one: () => rows[0] }; } st.run(...p); return { toArray: () => [], one: () => undefined }; };
  return { exec, reset: () => { db.close(); db = new DatabaseSync(':memory:'); }, rows: () => { try { return db.prepare('SELECT * FROM msgs').all().map(r => Object.assign({}, r)); } catch (e) { return []; } } };
}
function hasNodeSqlite() { if (process.env.HIST_MOCK_ONLY) return false; try { const w = process.emitWarning; process.emitWarning = () => {}; try { require('node:sqlite'); } finally { process.emitWarning = w; } return true; } catch (e) { return false; } }

const ORIGIN = 'https://chrisjangdaejang-ux.github.io';
const DAY = 864e5;

async function suite(label, makeSql) {
  const W = await import(path.join(TMP, 'index.mjs')), CS = await import(path.join(TMP, 'chatstore.mjs'));
  const ok = (n, c, x) => check(label + ' ' + n, c, x);

  /* 가짜 저장소 환경(Durable Object 이름 → 저장소) */
  const DOS = new Map();
  function makeDO(name) {
    const sql = makeSql(); let alarm = null;
    const ctx = { storage: { sql: { exec: sql.exec }, transactionSync: fn => fn(), getAlarm: async () => alarm, setAlarm: async t => { alarm = t; }, deleteAlarm: async () => { alarm = null; }, deleteAll: async () => { sql.reset(); } } };
    const inst = new CS.ChatStore(ctx, {});
    return { inst, sql, alarm: () => alarm, name };
  }
  const CHATS = { idFromName: n => n, get: id => { if (!DOS.has(id)) DOS.set(id, makeDO(id)); return DOS.get(id).inst; } };
  const one = () => { DOS.clear(); return CHATS.get('chat|x'), DOS.get('chat|x'); };

  /* ===== ① 저장소 ===== */
  const now = Date.now();
  const mk = (i, extra) => Object.assign({ id: 'm' + i, at: now - 100000 + i, role: i % 2 ? 'a' : 'u', text: '질문 ' + i }, extra || {});
  let d = one(), r = await d.inst.push([mk(1), mk(2)], now);
  ok('보내기: 받은 개수·순서 번호', r.n === 2 && r.cur >= now, r);
  let p = await d.inst.pull(0, now);
  ok('받기: 처음부터 전부 · 순서 번호 순 · 다음 번호', p.msgs.length === 2 && p.msgs[0].id === 'm1' && p.next === r.cur && p.more === false && p.msgs[1].role === 'u', p);
  r = await d.inst.push([mk(1, { text: '고친 글' }), mk(3)], now + 10);
  p = await d.inst.pull(p.next, now + 10);
  ok('덮어쓰기: 같은 id 는 하나, 고친 줄이 다시 내려옴', d.sql.rows().length === 3 && p.msgs.map(x => x.id + ':' + x.text).join() === 'm1:고친 글,m3:질문 3', p.msgs);
  p = await d.inst.pull(p.next, now + 20);
  ok('받기: 더 없으면 빈 목록 · 번호 그대로', p.msgs.length === 0 && p.more === false);
  r = await d.inst.push([mk(1), mk(1), mk(4)], now + 30);
  ok('보내기: 한 번에 같은 id 가 둘이면 하나만', r.n === 2);

  /* 쪽 나누기: 700개 → 300 + 300 + 100 */
  d = one(); const big = Array.from({ length: 700 }, (_, i) => mk(i));
  for (let i = 0; i < 700; i += 200) await d.inst.push(big.slice(i, i + 200), now + i);
  let since = 0, pages = [], seenIds = new Set();
  for (let k = 0; k < 6; k++) { const q = await d.inst.pull(since, now + 1000); pages.push(q.msgs.length + (q.more ? '+' : '')); q.msgs.forEach(m => seenIds.add(m.id)); since = q.next; if (!q.more) break; }
  ok('받기 쪽 나누기: 300+·300+·100 · 빠짐·중복 없음', pages.join() === '300+,300+,100' && seenIds.size === 700, pages);
  r = await d.inst.push(big.concat(big).slice(0, 250), now + 5000);
  ok('한 번에 보내는 개수 200 상한', r.n === 200, r);

  /* 1000개 상한: 오래된 것부터 지움 */
  d = one();
  for (let i = 0; i < 1200; i += 200) await d.inst.push(Array.from({ length: 200 }, (_, j) => mk(i + j)), now + i);
  const left = d.sql.rows();
  ok('최근 1000개만 남김(오래된 200개 삭제)', left.length === 1000 && !left.some(x => x.id === 'm0' || x.id === 'm199') && left.some(x => x.id === 'm200') && left.some(x => x.id === 'm1199'), left.length);

  /* 글·카드 상한 · 가리기 */
  d = one();
  r = await d.inst.push([mk(1, { text: '가'.repeat(5000) }), mk(2, { text: '', card: { head: '헤드', big: 'x'.repeat(9000) } }), mk(3, { text: '본문', card: { head: '카드', n: 1734300000000, rows: [['전화 010-1234-5678', '2026-12-15']] } }), mk(4, { text: '   ' })], now);
  const rows = d.sql.rows(), by = id => rows.find(x => x.id === id);
  ok('글 4000자 · 카드 8KB 넘으면 카드만 뺌(글 없으면 줄도 안 받음) · 빈 줄 거절', r.n === 2 && by('m1').text.length === 4000 && !by('m2') && by('m3') && !by('m4'), [r.n, rows.map(x => x.id)]);
  const c3 = JSON.parse(by('m3').card);
  ok('카드 안 글도 가림 · 숫자(시각)·날짜 모양은 그대로', c3.rows[0][0] === '전화 [전화]' && c3.rows[0][1] === '2026-12-15' && c3.n === 1734300000000 && c3.head === '카드', c3);
  const M = CS.maskChat;
  ok('가리기: 주민번호', M('주민 901231-1234567 입니다') === '주민 [주민번호] 입니다');
  ok('가리기: 카드 번호(띄어쓰기·하이픈·붙여쓰기)', M('1234 5678 9012 3456') === '[카드]' && M('1234-5678-9012-3456') === '[카드]' && M('1234567890123456') === '[번호]');
  ok('가리기: 계좌 모양·전화·메일', M('국민 110-123-456789 입금') === '국민 [계좌] 입금' && M('연락 010-1234-5678, 02-3444-5008') === '연락 [전화], [전화]' && M('a.b@c.com 로') === '[메일] 로');
  ok('가리기: 날짜·금액·평형·줄바꿈은 그대로', M('2026-12-15 계약\n12억 5,000만원 84㎡ 실거래 3건') === '2026-12-15 계약\n12억 5,000만원 84㎡ 실거래 3건');
  const HSC = require('../assets/hist-sync.js'), corpus = ['주민 901231-1234567', '1234 5678 9012 3456', '1234-5678-9012-3456', '1234567890123456', '국민 110-123-456789', '연락 010-1234-5678, 02-3444-5008', 'a.b@c.com', '2026-12-15 계약\n12억 5,000만원 84㎡', '010 1234 5678', '', '평범한 문장입니다 3억 2천'];
  ok('가리기: 기기(hist-sync.js)와 서버(chatstore.js)가 같은 결과', corpus.every(t => HSC.maskChat(t) === M(t)), corpus.filter(t => HSC.maskChat(t) !== M(t)));
  ok('가리기: 저장된 줄에도 적용', (() => { const x = CS.cleanMsg({ id: 'k1', at: now, role: 'u', text: '제 번호 010 1234 5678 이에요' }, now); return x && x.text === '제 번호 [전화] 이에요'; })());
  const bad = [null, 'x', { id: 'a b', at: now, role: 'u', text: 't' }, { id: 'ok1', at: now, role: 'x', text: 't' }, { id: 'ok2', at: 0, role: 'u', text: 't' }, { id: 'ok3', at: now + 3 * DAY, role: 'u', text: 't' }, { id: 'ok4', at: now - 800 * DAY, role: 'u', text: 't' }, { id: '<s>', at: now, role: 'u', text: 't' }, { id: 'ok5', at: now, role: 'u', text: 5 }];
  ok('잘못된 줄(id 모양·역할·시각 범위·글 아님) 거절', bad.map(m => CS.cleanMsg(m, now)).filter(Boolean).length === 1 && CS.cleanMsg({ id: 'om:abc,def|1', at: now, role: 'bot', text: '', card: { am: { head: '신고가' } } }, now) !== null);

  /* 지우기 */
  d = one(); await d.inst.push([mk(1), mk(2)], now); const cur0 = (await d.inst.pull(0, now)).next;
  ok('저장 알람이 걸림(주 1번 점검)', d.alarm() != null && d.alarm() > now);
  await d.inst.wipe();
  ok('지우기: 줄·알람 모두 없음', d.sql.rows().length === 0 && d.alarm() == null);
  r = await d.inst.push([mk(9)], Date.now()); p = await d.inst.pull(cur0, Date.now());
  ok('지운 뒤 다시 보내기 가능 · 이전 기기의 옛 번호로 받아도 새 줄이 내려옴', r.n === 1 && p.msgs.length === 1 && p.msgs[0].id === 'm9', p);
  p = await d.inst.pull(r.cur + 999999999, Date.now());
  ok('받기 번호가 서버보다 크면(지운 뒤 새로 시작) 처음부터', p.msgs.length === 1);

  /* 보관 기간 */
  d = one(); const t0 = Date.now() - 366 * DAY;
  await d.inst.push([Object.assign(mk(1), { at: t0 - 1000 })], t0);
  await d.inst.alarm();
  ok('365일 동안 보내기·받기 없으면 알람이 통째로 삭제', d.sql.rows().length === 0 && d.alarm() == null);
  d = one(); const t1 = Date.now() - 800 * DAY;
  await d.inst.push([Object.assign(mk(1), { at: t1 }), Object.assign(mk(2), { at: Date.now() - 10 })], Date.now());   // 두 번째는 방금
  await d.inst.push([{ id: 'old', at: t1, role: 'u', text: '아주 옛 글' }], t1 + 1000);                                   // 옛 시각 기준으로 받아 둔 줄
  await d.inst.pull(0, Date.now());
  await d.inst.alarm();
  ok('2년 지난 줄만 지우고 나머지는 남김 · 알람 다시 걸림', d.sql.rows().map(x => x.id).sort().join() === 'm2' && d.alarm() > Date.now(), d.sql.rows().map(x => x.id));
  d = one(); await d.inst.push([Object.assign(mk(1), { at: Date.now() - 100 * DAY })], Date.now() - 100 * DAY); await d.inst.alarm();
  ok('100일 안 열었어도 삭제하지 않음', d.sql.rows().length === 1);

  /* ===== ② /hist/* 인증 ===== */
  const SESS = { ['a'.repeat(64)]: { u: 'ab'.repeat(16), chat: '2026-12-15' }, ['b'.repeat(64)]: { u: 'cd'.repeat(16), chat: '' }, ['c'.repeat(64)]: { u: 'ef'.repeat(16), chat: '2026-12-15' } };
  const gasCalls = []; let gasDown = false;
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, opt) => {
    if (/script\.google\.com/.test(String(url))) {
      const b = JSON.parse(opt.body); gasCalls.push(b);
      if (gasDown) throw new Error('down');
      if (b.action !== 'chatAuth') return new Response(JSON.stringify({ ok: false, err: 'unknown' }));
      const s = SESS[b.s]; return new Response(JSON.stringify(s ? Object.assign({ ok: true }, s) : { ok: false, err: '로그인이 필요해요.', code: 'auth' }));
    }
    throw new Error('막힌 주소: ' + url);
  };
  CS.authCacheClear(); DOS.clear();
  const env = { ALLOWED_ORIGINS: ORIGIN, GAS_URL: 'https://script.google.com/macros/s/TEST/exec', CHATS };
  const call = async (op, body, origin) => { const res = await W.default.fetch(new Request('https://jipyebo-ai.test/hist/' + op, { method: 'POST', headers: Object.assign({ 'Content-Type': 'text/plain;charset=utf-8' }, origin === null ? {} : { Origin: origin || ORIGIN }), body: typeof body === 'string' ? body : JSON.stringify(body) }), env, { waitUntil() {} }); return { status: res.status, j: await res.json().catch(() => null), h: res.headers }; };
  const SA = 'a'.repeat(64), SB = 'b'.repeat(64), SC = 'c'.repeat(64);

  let x = await call('push', { s: SA, msgs: [mk(1), mk(2, { role: 'bot', text: '', card: { am: { head: '소식' } } })] });
  ok('보내기: 200 · 받은 개수', x.status === 200 && x.j.ok && x.j.n === 2, x);
  ok('CORS: 집예보 주소만 · 응답은 저장하지 않음', x.h.get('Access-Control-Allow-Origin') === ORIGIN && /no-store/.test(x.h.get('Cache-Control')));
  x = await call('pull', { s: SA, since: 0 });
  ok('받기: 줄과 카드', x.status === 200 && x.j.msgs.length === 2 && x.j.msgs[1].card.am.head === '소식' && x.j.more === false, x.j);
  x = await call('push', { s: SA, msgs: [mk(3)] }); x = await call('pull', { s: SA, since: 0 });
  ok('구글 서버 확인은 10분 기억(요청 4번에 1번만)', gasCalls.length === 1 && x.j.msgs.length === 3, gasCalls.length);
  x = await call('pull', { s: SC, since: 0 });
  ok('회원마다 따로(다른 회원 줄은 안 보임)', x.status === 200 && x.j.msgs.length === 0);
  x = await call('push', { s: '' , msgs: [mk(1)] });
  const g0 = gasCalls.length;
  ok('세션 없음 → 401 auth (구글 서버에 묻지 않음)', x.status === 401 && x.j.why === 'auth' && gasCalls.length === g0);
  x = await call('push', { s: 'f'.repeat(64), msgs: [mk(1)] }); const g1 = gasCalls.length; await call('push', { s: 'f'.repeat(64), msgs: [mk(1)] });
  ok('가짜 세션 → 401 · 같은 가짜 세션 반복은 1분 동안 구글 서버에 다시 묻지 않음', x.status === 401 && x.j.why === 'auth' && g1 === g0 + 1 && gasCalls.length === g1);
  x = await call('push', { s: SB, msgs: [mk(1)] });
  ok('동의 없음 → 보내기 403 consent', x.status === 403 && x.j.why === 'consent');
  x = await call('pull', { s: SB, since: 0 });
  ok('동의 없음 → 받기 403 consent', x.status === 403 && x.j.why === 'consent');
  x = await call('wipe', { s: SB });
  ok('동의 없어도 지우기는 됨(세션만 확인)', x.status === 200 && x.j.ok === true);
  x = await call('push', { s: SA, msgs: [mk(1)] }, 'https://evil.example');
  ok('다른 주소 → 403 origin', x.status === 403 && x.j.why === 'origin' && !x.h.get('Access-Control-Allow-Origin'));
  x = await call('push', { s: SA, msgs: [mk(1)] }, null);
  ok('주소(Origin) 없음 → 403', x.status === 403);
  x = await call('push', 'not json');
  ok('깨진 본문 → 400', x.status === 400 && x.j.why === 'bad');
  x = await call('push', { s: SA, msgs: [mk(1, { text: 'x'.repeat(HIST_BODY(CS) + 10) })] });
  ok('본문이 너무 크면 413', x.status === 413);
  const rg = await W.default.fetch(new Request('https://jipyebo-ai.test/hist/push', { method: 'GET', headers: { Origin: ORIGIN } }), env, { waitUntil() {} });
  ok('GET 은 받지 않음(404)', rg.status === 404);
  const rn = await call('other', { s: SA });
  ok('모르는 경로 404', rn.status === 404);

  /* 동의 바뀜: 10분 기억 · 지우기가 기억을 비움 */
  SESS[SC].chat = '2026-12-15'; CS.authCacheClear();
  let n0 = gasCalls.length; await call('push', { s: SC, msgs: [mk(1)] }); SESS[SC].chat = '';
  x = await call('push', { s: SC, msgs: [mk(2)] });
  ok('동의를 거둬도 10분 안에는 기억한 값(다른 곳 기억)', x.status === 200 && gasCalls.length === n0 + 1);
  await call('wipe', { s: SC });
  x = await call('push', { s: SC, msgs: [mk(3)] });
  ok('지우기를 하면 기억을 비워 바로 다시 확인 → 동의 없음 403', x.status === 403 && x.j.why === 'consent' && DOS.get('chat|' + SESS[SC].u).sql.rows().length === 0);
  const CSA = await import(path.join(TMP, 'chatstore.mjs'));
  /* 12/15 실화면: 동의를 끈 상태에서 '동의 없음'이 기억된 뒤 다시 켜면 10분 동안 거절되던 문제 → 기억한 '동의 없음'은 바로 다시 확인 */
  CS.authCacheClear(); SESS[SC].chat = ''; x = await call('pull', { s: SC }); ok('동의 끈 상태: 거절(consent)', x.status === 403);
  SESS[SC].chat = '2026-12-15'; x = await call('pull', { s: SC }); ok('다시 켠 직후: 기억한 동의 없음을 믿지 않고 바로 받음', x.status === 200, x.status);
  CS.authCacheClear(); SESS[SC].chat = '2026-12-15'; n0 = gasCalls.length;
  let hr = await CS.histOp(env, 'push', { s: SC, msgs: [mk(1)] }, 1e12); hr = await CS.histOp(env, 'push', { s: SC, msgs: [mk(1)] }, 1e12 + 9 * 60e3); const n1 = gasCalls.length;
  hr = await CS.histOp(env, 'push', { s: SC, msgs: [mk(1)] }, 1e12 + 11 * 60e3);
  ok('10분 기억: 9분 뒤까지는 그대로 · 11분 뒤 다시 확인', n1 === n0 + 1 && gasCalls.length === n0 + 2 && hr.status === 200, [n0, n1, gasCalls.length]);
  void CSA;
  gasDown = true; CS.authCacheClear();
  x = await call('pull', { s: SA, since: 0 });
  ok('구글 서버에 연결이 안 되면 503 gas(화면은 조용히 다시)', x.status === 503 && x.j.why === 'gas');
  gasDown = false;
  const env2 = Object.assign({}, env); delete env2.CHATS;
  hr = await CS.histOp(env2, 'pull', { s: SA }, now);
  ok('저장소 연결이 없으면 503 nostore', hr.status === 503 && hr.body.why === 'nostore');
  ok('회원 해시만 저장소 이름에 씀(카카오 회원번호 없음)', Array.from(DOS.keys()).every(k => /^chat\|[0-9a-f]{32}$/.test(k)));
  globalThis.fetch = realFetch;
}
const HIST_BODY = CS => CS.HIST.BODY_MAX;

/* ---------- 설정 파일·정적 확인 ---------- */
function staticChecks() {
  const toml = read('worker/wrangler.toml');
  check('wrangler: 저장소 연결(CHATS → ChatStore)', /\[\[durable_objects\.bindings\]\]\s*\nname = "CHATS"\s*\nclass_name = "ChatStore"/.test(toml));
  check('wrangler: 이전 v1(Ledger)은 그대로 · v2 에서 ChatStore 만 SQLite 로 새로 만듦', /tag = "v1"\s*\nnew_sqlite_classes = \["Ledger"\]/.test(toml) && /tag = "v2"\s*\nnew_sqlite_classes = \["ChatStore"\]/.test(toml) && toml.indexOf('tag = "v1"') < toml.indexOf('tag = "v2"'));
  const idx = read('worker/src/index.js'), cs = read('worker/src/chatstore.js');
  check('index.js: ChatStore 내보내기 · /hist/ 길 3개', /export \{ ChatStore \} from '\.\/chatstore\.js'/.test(idx) && /\/\^\\\/hist\\\/\(push\|pull\|wipe\)\$\//.test(idx));
  check('chatstore.js: 비밀값·카카오 회원번호 없음 · 대화 글을 console 에 남기지 않음', !/console\./.test(cs) && !/kakao|카카오id|sk-/i.test(cs.replace(/카카오 회원번호가 아님|카카오 회원번호는|카카오 회원번호 없음|카카오 계정|카카오 회원/g, '')));
  const gs = read('tools/agent-backend.gs');
  check('서버: v144 이상 · 머리 요약이 v143 위 · chatAuth 는 USER_ACTIONS 에 있고 잠금·쓰기 없음', /const SERVER_VERSION = 'v(?:1(?:4[4-9]|[5-9]\d)|[2-9]\d\d)';/.test(gs) && gs.indexOf('v144 변경 요약') > 0 && gs.indexOf('v144 변경 요약') < gs.indexOf('v143 변경 요약') && /USER_ACTIONS = \{[^}]*chatAuth: 1/.test(gs) && /if \(b\.action === 'chatAuth'\) return chatAuth\(b\);\s*\/\/[^\n]*\n\s*return withLock/.test(gs) && !/function chatAuth\(b\) \{[^}]*(setValue|appendRow|put)/.test(gs));
  const pg = read('assistant/index.html'), HSJ = read('assets/hist-sync.js'), auth = read('assets/auth.js');
  check('화면: hist-sync.js 불러옴(acct-sync 뒤)', pg.indexOf('acct-sync.js') > 0 && pg.indexOf('acct-sync.js') < pg.indexOf('hist-sync.js') && /hist-sync\.js\?v=\d+/.test(pg));
  check('화면: 설정 스위치 문구·끈 뒤 안내 문구', pg.includes('id="acChat"') && pg.includes('대화 기록도 내 계정에 저장') && pg.includes('서버에 저장된 대화 기록을 지웠어요. 이 기기의 대화는 그대로예요.') && /AY\.setChat\(LSO, (true|false)\)/.test(pg));
  const sv = /save: function \(s2, log\) \{[^\n]*\n/.exec(pg)[0];
  check('화면: 대화 저장 직후 HS.note 만 부름(기다리지 않음 — await·then 없음)', /TH\.save\(LSO, TS\)\); if \(HS\) \{ try \{ HS\.note\(TS\.log\); \} catch/.test(sv) && !/await|\.then\(/.test(sv), sv);
  check('화면: 받은 줄은 대화창 absorb 로 끼워 넣음', /CHAT\.absorb\(list\)/.test(pg) && /absorb\(list\) \{/.test(read('assets/guide.js')));
  check('탈퇴: 화면은 먼저 지워 보고 userDelete 를 부름 · 끝까지 지우는 것은 서버(wkSync gone → purgeGone → wkGone)', /return wipeHist\(\)\.then\(\(\) => call\('userDelete'\)\)/.test(auth) && /purgeGone\(env, r\.gone\)/.test(read('worker/src/index.js')) && /action: 'wkGone'/.test(read('worker/src/index.js')));
  const txt = [HSJ, read('worker/src/chatstore.js'), pg.slice(pg.indexOf('id="acChat"') - 100, pg.indexOf('id="acChat"') + 1500)].join('\n');
  check('문구: 회사 이름·경쟁 앱 이름 없음', !/장대장부동산|호갱노노|직방|다방|아실|네이버부동산|KB부동산|부동산지인/.test(txt));
  check('asst-thread.js 는 그대로(서버로 보내는 코드 없음)', !/fetch\(|XMLHttpRequest|sendBeacon/.test(read('assets/asst-thread.js')));
}

/* ---------- ③ 구글 서버 chatAuth + ④ 화면 쪽(두 기기·새 휴대폰) — 구글 서버는 agent-backend.gs 를 가짜 시트 위에서 그대로, 새 서버는 진짜 코드 ---------- */
async function clientChecks(makeSql) {
  const head = read('tools/auth-test.js');
  const cut = head.slice(0, head.indexOf("\nconst rows = [];"));
  const H = new Function('require', '__dirname', cut + '\n;return { post, ctx, R, sheets, setUser: u => { kakaoUser = u; } };')(require, path.join(ROOT, 'tools'));
H.ctx.ACCT_FROM_MS = 0;   // 시험은 시행일 뒤로 가정
  const KID = 4012345678;
  const login = () => H.post({ action: 'kakaoLogin', code: 'abcDEF1234567890_-xyz', redirectUri: H.R });
  const sA1 = login(), sA2 = login();
  H.setUser({ id: 5099999999, kakao_account: { profile: { nickname: '다른회원' } } });
  const sB = login();
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const setCs = (s, cs) => H.post({ action: 'userSave', s: s.s, data: { cs } });

  /* ③ chatAuth */
  const snap = () => JSON.stringify(Object.keys(H.sheets).map(k => H.sheets[k].rows));
  let before = snap(), a = H.post({ action: 'chatAuth', s: sA1.s });
  check('chatAuth: 동의 전 → ok · 해시 32자 · 동의일 비어 있음', a.ok === true && /^[0-9a-f]{32}$/.test(a.u) && a.chat === '', a);
  check('chatAuth: 카카오 회원번호가 어디에도 없음', !JSON.stringify(a).includes(String(KID)) && Object.keys(a).sort().join() === 'chat,j,ok,u');
  check('chatAuth: 시트에 아무것도 쓰지 않음', snap() === before);
  const a2 = H.post({ action: 'chatAuth', s: sA2.s }), b = H.post({ action: 'chatAuth', s: sB.s });
  check('chatAuth: 같은 회원은 어느 세션이든 같은 해시 · 다른 회원은 다른 해시', a2.u === a.u && b.u !== a.u && /^[0-9a-f]{32}$/.test(b.u));
  setCs(sA1, { v: 'v1', at: today, asst: '', chat: today });
  check('chatAuth: 동의일을 그대로 따름', H.post({ action: 'chatAuth', s: sA2.s }).chat === today);
  setCs(sA1, { v: 'v1', at: today, asst: today, chat: '' });
  check('chatAuth: 동의를 거두면 바로 빈 값(비서 기록 동의와 별개)', H.post({ action: 'chatAuth', s: sA2.s }).chat === '');
  setCs(sA1, { v: 'v1', at: today, asst: '', chat: today });
  const bad = H.post({ action: 'chatAuth', s: 'f'.repeat(64) }), none = H.post({ action: 'chatAuth' }), short = H.post({ action: 'chatAuth', s: 'abc' });
  check('chatAuth: 가짜·없는·짧은 세션은 code auth', bad.ok === false && bad.code === 'auth' && none.code === 'auth' && short.code === 'auth');
  const sTmp = login(); H.post({ action: 'userLogout', s: sTmp.s });
  check('chatAuth: 로그아웃한 세션은 거절', H.post({ action: 'chatAuth', s: sTmp.s }).code === 'auth');

  /* 새 서버(진짜 코드) + 구글 서버(가짜 시트) 이어 붙이기 */
  const W = await import(path.join(TMP, 'index.mjs')), CS = await import(path.join(TMP, 'chatstore.mjs'));
  const Y = require('../assets/acct-sync.js'), HS = require('../assets/hist-sync.js');
  const WK = 'https://jipyebo-ai.chrisjangdaejang.workers.dev';
  globalThis.JDJ_SITE = { AI_WORKER_URL: WK, ACCT_SYNC_LIVE: true };
  const DOS = new Map();
  const CHATS = { idFromName: n => n, get: id => { if (!DOS.has(id)) { const sql = makeSql(); let alarm = null; DOS.set(id, { sql, inst: new CS.ChatStore({ storage: { sql: { exec: sql.exec }, transactionSync: f => f(), getAlarm: async () => alarm, setAlarm: async t => { alarm = t; }, deleteAlarm: async () => { alarm = null; }, deleteAll: async () => { sql.reset(); } } }, {}) }); } return DOS.get(id).inst; } };
  const env = { ALLOWED_ORIGINS: ORIGIN, GAS_URL: 'https://script.google.com/macros/s/TEST/exec', CHATS };
  const NET = { down: false, posts: [], gas: 0 };
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, opt) => {
    url = String(url);
    if (/script\.google\.com/.test(url)) { NET.gas++; return new Response(JSON.stringify(H.post(JSON.parse(opt.body)))); }
    if (/workers\.dev/.test(url)) {
      if (NET.down) throw new Error('offline');
      NET.posts.push({ path: new URL(url).pathname, body: JSON.parse(opt.body) });
      return W.default.fetch(new Request(url, { method: opt.method, headers: Object.assign({ Origin: ORIGIN }, opt.headers), body: opt.body }), env, { waitUntil() {} });
    }
    throw new Error('막힌 주소: ' + url);
  };
  CS.authCacheClear();
  const rowsOf = sess => { const u = H.post({ action: 'chatAuth', s: sess.s }).u, d = DOS.get('chat|' + u); return d ? d.sql.rows() : []; };

  /* 가짜 시계·타이머 */
  const TM = { t: 0, n: 0, q: [] };
  const tmr = { setTimeout: (f, ms) => { const id = ++TM.n; TM.q.push({ id, f, at: TM.t + ms }); return id; }, clearTimeout: id => { TM.q = TM.q.filter(x => x.id !== id); } };
  const settle = async () => { for (let i = 0; i < 12; i++) await new Promise(r => setImmediate(r)); };
  const advance = async ms => { TM.t += ms; const due = TM.q.filter(x => x.at <= TM.t).sort((p, q) => p.at - q.at); TM.q = TM.q.filter(x => x.at > TM.t); due.forEach(x => x.f()); await settle(); };
  const mkLS = () => { const m = new Map(); return { m, getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
  let logged = true;
  const mkDev = (sess, nick) => {
    const ls = mkLS(); ls.setItem('jdj_auth', JSON.stringify({ s: sess.s, nick, exp: '2099-12-31' }));
    const auth = { on: () => true, user: () => logged ? { nick } : null,
      load: () => { const j = H.post({ action: 'userLoad', s: sess.s }); return Promise.resolve({ nick: j.nick, data: j.data }); },
      update: fn => { const j = H.post({ action: 'userLoad', s: sess.s }); const d = JSON.parse(JSON.stringify(j.data)); fn(d); const r = H.post({ action: 'userSave', s: sess.s, data: d }); return r.ok ? Promise.resolve({ data: r.data }) : Promise.reject(new Error(r.err)); } };
    const dev = { ls, auth, sess, log: [], applied: [] };
    dev.hs = HS.create({ ls, auth, sync: Y, fetch: (u, o) => globalThis.fetch(u, o), now: () => Date.now(), url: () => WK, setTimeout: tmr.setTimeout, clearTimeout: tmr.clearTimeout, log: () => dev.log,
      onMerge: (list, all) => { dev.applied.push(list.map(m => m.id)); dev.log = all; } });
    dev.use = () => { globalThis.JDJ_AUTH = auth; return dev; };
    dev.say = (m, noteNow) => { dev.log.push(m); return noteNow === false ? true : dev.hs.note(dev.log); };
    return dev;
  };
  const T0 = Date.now() - 60000;
  const ask = (i, t) => ({ who: 'me', t, id: 'c' + i, at: T0 + i * 1000 });
  const ans = (i, t) => ({ who: 'bot', t, id: 'c' + i, at: T0 + i * 1000, card: { head: '카드 ' + i, rows: [['매매', '12억']] }, sid: 'buy_when' });
  const news = i => ({ who: 'bot', id: 'p:n' + i, at: T0 + i * 1000, am: { kind: 'hi', head: '신고가 ' + i } });

  /* 순수 함수 */
  const w1 = HS.toWire(ask(1, '은마 시세')), w2 = HS.toWire(ans(2, '12억이에요')), w3 = HS.toWire(news(3));
  check('보낼 모양: 질문 u · 답 a(카드·부가 칸 그대로) · 비서가 먼저 보낸 소식 bot', w1.role === 'u' && !w1.card && w2.role === 'a' && w2.card.card.head === '카드 2' && w2.card.sid === 'buy_when' && w3.role === 'bot' && w3.card.am.head === '신고가 3' && w3.text === '');
  const rt = HS.fromWire(JSON.parse(JSON.stringify(w2)));
  check('다시 화면 모양으로: 왼쪽(비서)·글·카드 복원 · 질문은 who me', rt.who === 'bot' && rt.t === '12억이에요' && rt.card.head === '카드 2' && rt.sid === 'buy_when' && rt.id === 'c2' && HS.fromWire(w1).who === 'me');
  check('입력 중 표시·id 없는 줄·시각 없는 줄은 보내지 않음', HS.toWire({ who: 'bot', t: '…', typing: 1, id: 'x', at: 5 }) === null && HS.toWire({ who: 'me', t: '안녕' }) === null && HS.toWire({ who: 'me', t: '안녕', id: 'z' }) === null);
  check('카드가 8KB 넘으면 글만(글도 없으면 보내지 않음)', (() => { const m = { who: 'bot', t: '긴 답', id: 'big', at: T0, card: { x: 'y'.repeat(9000) } }; const w = HS.toWire(m); const n = { who: 'bot', id: 'big2', at: T0, card: { x: 'y'.repeat(9000) } }; return w && !w.card && w.text === '긴 답' && HS.toWire(n) === null; })());
  check('지문: 같은 줄 같은 값 · 바뀐 줄 다른 값 · 줄/보낼 모양 같은 값', HS.sigOf(ans(2, '가')) === HS.sigOf(ans(2, '가')) && HS.sigOf(ans(2, '가')) !== HS.sigOf(Object.assign(ans(2, '가'), { done: 'on' })) && HS.sigOf(ans(2, '가')) === HS.sigOf(HS.toWire(ans(2, '가'))));
  let mg = HS.merge([ask(1, 'a'), ans(3, 'c')], [HS.toWire(ans(2, 'b')), HS.toWire(ans(3, 'c')), HS.toWire(ask(4, 'd'))], {});
  check('합치기: 시간 순서 · 같은 id 하나 · 새로 들어온 줄만 changed', mg.log.map(m => m.id).join() === 'c1,c2,c3,c4' && mg.changed.map(m => m.id).join() === 'c2,c4', mg);
  mg = HS.merge([ask(1, 'a'), ask(1, 'a')], [], {});
  check('합치기: 기기 안 같은 id 중복도 하나로', mg.log.length === 1);
  const loc = ans(3, '기기에서 고침'), rem = HS.toWire(ans(3, '다른 기기에서 고침'));
  check('합치기: 기기에서 아직 못 보낸 수정은 기기 쪽이 이김', HS.merge([loc], [rem], { c3: 'older' }).log[0].t === '기기에서 고침');
  check('합치기: 기기가 마지막으로 보낸 그대로면 다른 기기의 수정을 받음', (() => { const r = HS.merge([loc], [rem], { c3: HS.sigOf(loc) }); return r.log[0].t === '다른 기기에서 고침' && r.changed.length === 1; })());

  /* 두 기기 */
  setCs(sA1, { v: 'v1', at: today, asst: '', chat: '' });
  const phone = mkDev(sA1, '장대장').use(), pc = mkDev(sA2, '장대장');
  check('동의 전: note 는 아무것도 안 함(요청 없음)', phone.say(ask(1, '은마 시세')) === false && NET.posts.length === 0 && TM.q.length === 0);
  let r = await Y.setChat(phone.ls, true);
  check('동의 켜기(setChat): 서버·이 기기에 기록', r.ok && Y.consent(phone.ls).chat === true && H.post({ action: 'chatAuth', s: sA1.s }).chat === today);
  phone.log = []; let P = NET.posts.length;
  const ret = phone.say(ask(1, '은마 시세 알려줘'));
  check('보내기는 기다리지 않음: note 는 true 를 바로 돌려주고 요청은 아직 0', ret === true && typeof ret !== 'object' && NET.posts.length === P && TM.q.length === 1);
  phone.say(ans(2, '12억이에요')); phone.say(news(3)); phone.say(ask(4, '전세는요? 010-1234-5678'));
  check('디바운스: 여러 번 저장해도 타이머는 하나', TM.q.length === 1 && NET.posts.length === P);
  await advance(1999); check('2초 전에는 안 보냄', NET.posts.length === P);
  await advance(2);
  const pushes = NET.posts.slice(P).filter(x => x.path === '/hist/push');
  check('2초 뒤 한 번에 보냄(4줄) · 세션 포함', pushes.length === 1 && pushes[0].body.msgs.length === 4 && pushes[0].body.s === sA1.s, pushes.map(x => x.body.msgs && x.body.msgs.length));
  const srv = rowsOf(sA1);
  check('서버에 4줄 · 전화번호는 가려서 저장', srv.length === 4 && srv.find(x => x.id === 'c4').text === '전세는요? [전화]', srv.map(x => x.text));
  check('이 기기 표시에 대화 글 없음(지문·번호만)', !/은마|12억|신고가/.test(phone.ls.getItem('jdj_hsync')) && JSON.parse(phone.ls.getItem('jdj_hsync')).cur >= 0);
  P = NET.posts.length; phone.say(ask(5, '매수 시점은'));
  await advance(2500);
  const p2 = NET.posts.slice(P).filter(x => x.path === '/hist/push');
  check('바뀐 줄만 다시 보냄(새 1줄)', p2.length === 1 && p2[0].body.msgs.length === 1 && p2[0].body.msgs[0].id === 'c5');

  /* PC 에서 열기 */
  await Y.setChat(pc.use().ls, true);
  const st = await pc.use().hs.start();
  check('PC 열기: 휴대폰 대화 5줄을 시간 순서로 받음 · 받은 것을 다시 올리지 않음', st.ok && pc.applied.length === 1 && pc.applied[0].join() === 'c1,c2,p:n3,c4,c5' && pc.log.map(m => m.id).join() === 'c1,c2,p:n3,c4,c5' && pc.hs.stats.pushed === 0, [st, pc.applied]);
  check('PC: 카드·소식 모양도 그대로 · 질문은 오른쪽(me)', pc.log[1].card.head === '카드 2' && pc.log[2].am.head === '신고가 3' && pc.log[0].who === 'me' && pc.log[3].t === '전세는요? [전화]');
  pc.say(ans(6, 'PC 에서 이어서 물었어요'));
  await advance(2100);
  phone.use();
  const pl = await phone.hs.pull();
  check('휴대폰: PC 에서 쓴 줄만 새로 받음(내가 보낸 줄은 changed 아님)', pl.ok && pl.added === 1 && phone.applied[phone.applied.length - 1].join() === 'c6' && phone.log.map(m => m.id).join() === 'c1,c2,p:n3,c4,c5,c6' && pl.got >= 1, pl);
  const again = await phone.hs.pull();
  check('더 새 줄이 없으면 0개', again.ok && again.added === 0);

  /* 새 휴대폰 */
  H.setUser({ id: KID, kakao_account: { profile: { nickname: '장대장' } } });
  const sNew = login(); const neo = mkDev(sNew, '장대장'); await Y.setChat(neo.use().ls, true);
  await neo.hs.start();
  check('새 휴대폰: 처음 열면 전체 6줄을 시간 순서로', neo.log.map(m => m.id).join() === 'c1,c2,p:n3,c4,c5,c6' && neo.hs.stats.pushed === 0, [neo.log.map(m => m.id), neo.hs.stats]);

  /* 수정 전달 · 충돌 */
  phone.use(); phone.log.find(m => m.id === 'c2').done = 'on'; phone.hs.note(phone.log); await advance(2100);
  await pc.use().hs.pull();
  check('수정 전달: 휴대폰에서 바꾼 줄(done)이 PC 에도 반영', pc.log.find(m => m.id === 'c2').done === 'on');
  phone.use(); phone.log.find(m => m.id === 'c5').t = '휴대폰에서 고침'; phone.hs.note(phone.log); await advance(2100);
  pc.use(); pc.log.find(m => m.id === 'c5').t = 'PC 에서 먼저 고침';
  await pc.hs.pull();
  check('충돌: 아직 못 보낸 PC 수정은 지켜짐', pc.log.find(m => m.id === 'c5').t === 'PC 에서 먼저 고침');
  pc.hs.note(pc.log); await advance(2100);
  check('충돌: 그 수정이 이어서 서버로', rowsOf(sA2).find(x => x.id === 'c5').text === 'PC 에서 먼저 고침');

  /* 실패는 조용히 다시 */
  phone.use(); NET.down = true; P = NET.posts.length;
  phone.say(ask(7, '인터넷 끊긴 상태에서 물어요'));
  let threw = false; try { await advance(2100); } catch (e) { threw = true; }
  check('연결 안 됨: 오류 없이 조용히 · 다시 보내기 타이머(30초)', !threw && TM.q.length === 1 && TM.q[0].at - TM.t === 30000 && rowsOf(sA1).every(x => x.id !== 'c7'));
  NET.down = false; await advance(30000);
  check('연결되면 30초 뒤 저절로 보냄 · 타이머 정리', rowsOf(sA1).some(x => x.id === 'c7') && TM.q.length === 0);
  NET.down = true; phone.say(ask(8, '또 끊김')); await advance(2100); await advance(30000);
  check('계속 실패하면 간격이 늘어남(2분)', TM.q.length === 1 && TM.q[0].at - TM.t === 120000);
  NET.down = false; await advance(120000);
  check('복구되면 이어서 보냄', rowsOf(sA1).some(x => x.id === 'c8'));

  /* 켜지지 않은 경우 */
  const sCold = login(), cold = mkDev(sCold, '장대장').use();
  P = NET.posts.length;
  check('이 기기에 동의 표시가 없으면 보내지도 받지도 않음', cold.say(ask(1, '안녕')) === false && (await cold.hs.start()).state === 'off' && NET.posts.length === P);
  logged = false; check('로그아웃 상태면 아무것도 안 함', phone.use().hs.note(phone.log) === false && (await phone.hs.pull()).state === 'off'); logged = true;
  const ls2 = phone.ls.getItem('jdj_auth'); phone.ls.removeItem('jdj_auth'); check('세션이 없으면 아무것도 안 함', phone.hs.active() === false); phone.ls.setItem('jdj_auth', ls2);

  /* 다른 기기에서 동의를 거둠 → 서버가 403 → 이 기기도 멈춤 */
  setCs(sA2, { v: 'v1', at: today, asst: '', chat: '' }); CS.authCacheClear();
  phone.use(); phone.say(ask(9, '동의가 거둬진 뒤')); await advance(2100);
  check('다른 기기에서 동의를 거두면 이 기기도 곧 멈춤(서버 403 → 기기 표시 끔) · 서버에 새 줄 안 들어감', Y.consent(phone.ls).chat === false && phone.hs.active() === false && rowsOf(sA1).every(x => x.id !== 'c9'));
  setCs(sA2, { v: 'v1', at: today, asst: '', chat: today }); CS.authCacheClear(); await Y.setChat(phone.use().ls, true);

  /* 동의 끄기 → 서버 사본 삭제 */
  phone.use(); phone.say(ask(10, '끄기 직전 질문'), true);   // 보내기 타이머가 걸린 채
  const nBefore = rowsOf(sA1).length;
  r = await Y.setChat(phone.ls, false);
  check('동의 끄기: 서버 대화 기록 모두 삭제 · 기기 표시 지움 · wiped', r.ok && r.wiped === true && rowsOf(sA1).length === 0 && nBefore > 3 && phone.ls.getItem('jdj_hsync') == null && phone.ls.getItem('jdj_hsync_wipe') == null && Y.consent(phone.ls).chat === false, [r, rowsOf(sA1).length, phone.ls.getItem('jdj_hsync'), phone.ls.getItem('jdj_hsync_wipe')]);
  check('동의 끄기: 서버 동의일도 비움', H.post({ action: 'chatAuth', s: sA1.s }).chat === '');
  check('동의 끈 뒤 이 기기 대화는 그대로(지우지 않음)', phone.log.length >= 8);
  phone.hs.stop(); P = NET.posts.length; await advance(60000);
  check('끈 뒤 대기 중이던 보내기는 나가지 않음', NET.posts.length === P && rowsOf(sA1).length === 0);
  const pcPush = await CS.histOp(env, 'push', { s: sA2.s, msgs: [{ id: 'late', at: Date.now(), role: 'u', text: '늦게 온 보내기' }] });
  check('끈 뒤 다른 기기가 보내도 서버가 거절(동의 없음)', pcPush.status === 403 && rowsOf(sA1).length === 0);

  /* engine.wipe(): 타이머 정리 + 서버 지우기 */
  await Y.setChat(phone.use().ls, true); phone.say(ask(11, '다시 켠 뒤 질문')); await advance(2100);
  check('다시 켜면 이어서 보냄', rowsOf(sA1).length >= 1);
  phone.say(ask(12, '곧 끌 거예요'));
  const wr = await phone.hs.wipe();
  check('hs.wipe(): 보내기 타이머 취소 + 서버 지움 + 기기 표시 삭제', wr.ok && wr.wiped === true && TM.q.length === 0 && rowsOf(sA1).length === 0 && phone.ls.getItem('jdj_hsync') == null);

  /* 오프라인에서 끄면 표시를 남겼다가 다음에 지움 */
  await Y.setChat(phone.use().ls, true); phone.say(ask(13, '오프라인 끄기 전')); await advance(2100);
  NET.down = true; r = await Y.setChat(phone.ls, false);
  check('오프라인에서 끄기: 서버 사본은 남지만 지울 표시를 남김', r.ok && r.wiped === false && phone.ls.getItem('jdj_hsync_wipe') === '장대장' && rowsOf(sA1).length >= 1);
  NET.down = false; const wp = await Y.histWipePending(phone.ls);
  check('연결되면 지움(표시 삭제) — 그동안 다른 사람이 로그인했다면 지우지 않음', wp === true && rowsOf(sA1).length === 0 && phone.ls.getItem('jdj_hsync_wipe') == null);
  phone.ls.setItem('jdj_hsync_wipe', '다른회원'); await Y.setChat(phone.ls, true); phone.ls.setItem('jdj_hsync_wipe', '다른회원');
  phone.say(ask(14, '남의 표시')); await advance(2100);
  check('다른 사람 표시가 남아 있어도 내 사본을 지우지 않음', (await Y.histWipePending(phone.ls)) === false && rowsOf(sA1).length >= 1 && phone.ls.getItem('jdj_hsync_wipe') == null);

  /* 회원 B 는 A 의 대화를 못 봄 */
  const devB = mkDev(sB, '다른회원'); await Y.setChat(devB.use().ls, true);
  const stB = await devB.hs.start();
  check('다른 회원은 내 대화를 받지 못함', stB.ok && devB.log.length === 0);

  /* 가짜 시계 후 정리 */
  globalThis.fetch = realFetch; delete globalThis.JDJ_AUTH; delete globalThis.JDJ_SITE;
}

(async () => {
  const lg = console.warn; console.warn = () => {};
  try {
    await suite('[가짜 SQL]', mockSql);
    if (hasNodeSqlite()) await suite('[진짜 SQLite]', realSql); else console.log('  (이 컴퓨터에는 node:sqlite 가 없어 가짜 SQL 로만 확인했어요)');
  } catch (e) { fail++; console.log('  저장소 시험 중단:', e && e.stack || e); }
  console.warn = lg;
  staticChecks();
  try { await clientChecks(hasNodeSqlite() ? realSql : mockSql); } catch (e) { fail++; console.log('  화면 쪽 시험 중단:', e && e.stack || e); }
  console.log(`대화 기록 계정 저장(hist-sync): ${pass} 통과 · ${fail} 실패`);
  process.exit(fail ? 1 : 0);
})();
