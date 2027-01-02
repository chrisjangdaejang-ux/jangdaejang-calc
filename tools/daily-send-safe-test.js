/* 공용 아침 비서톡 안전 발송(calc #341) — 실제 두 파일의 함수를 결합 실행: worker/src/morning.js(dailyMorning·morning·sendOne) + tools/agent-backend.gs(pushDispatch → pushDailyTargets·pushDailyLedger).
   시트·속성·잠금·푸시 중계는 가짜 — 실제 발송·네트워크 0.
   ① 201·1000대 누락 0 ② 부분 접수 뒤 거절 기기만 다시 ③ 동시 실행 한 기기 1회 ④ 응답 유실은 불명(다시 안 보냄) ⑤ 원장 저장 실패 ⑥ 기존 보호 ⑦ 구버전 혼합 ⑧ 이어 보내기 알람 ⑨ 응답 나누기
   실행: node tools/daily-send-safe-test.js */
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, got === undefined ? '' : JSON.stringify(got).slice(0, 500)); } };
const sha = s => crypto.createHash('sha256').update(String(s), 'utf8').digest('hex'), hex = i => sha('dev' + i).slice(0, 32);
const T0 = Date.parse('2026-12-28T23:30:00Z'), DAY = '2026-12-29', MIN = 60000;   // 12/29 08:30 KST
const TOK = 'safe-test-token-000000000000000', KY = JSON.stringify((() => { const e = crypto.createECDH('prime256v1'); e.generateKeys(); return { p: e.getPublicKey().toString('base64url'), a: crypto.randomBytes(16).toString('base64url') }; })());   // 앱 알림은 실제로 잠가야 하므로 진짜 모양의 키
const GS = fs.readFileSync(path.join(ROOT, 'tools', 'agent-backend.gs'), 'utf8');
const cut = (a, b) => { const i = GS.indexOf(a), j = GS.indexOf(b, i); if (i < 0 || j < 0) throw Error('원문 없음: ' + a); return GS.slice(i, j); };
const SRC = ["const pushKeyUsable = p => p !== 'BAD';" /* 이 시험의 키는 글자 표시용 — 키 모양 판정은 push-badkey-1229-test.js */, cut('const SH_PUSH = ', 'const PUSH_KEEP_DAYS'), cut('function pushRows(', 'function pushCodes('), cut('function pushDispatch(', '/* v169 원고를 알림에 직접'), cut('function withLock(', 'function uSheet('), cut('function omSendWindow(', 'function omCfFirst('), cut('const DAILY_MID = ', '/** 신청·바꾸기 {e:'), cut('function ownerAdminAccts', 'function pushOmTargetsPlan('), cut('function pushDgHas(', '/** 앱을 열었다는 표시'), cut('const SH_ARR = ', '/** 지난 줄 지우기'), cut('const PUSH_MOVED_MS', '/** 대표 표시')].concat(/function parseJ\(/.test(cut('const SH_PUSH = ', '/** 신청·바꾸기 {e:')) ? [] : ['function parseJ(t, d) { try { const j = JSON.parse(t); return j == null ? d : j; } catch (e) { return d; } }']).join('\n');

/** 가짜 시트: 쓰기는 flush 전까지 다른 실행에 안 보임(잠금을 풀 때 남아 있으면 stale 로 셈) */
function mkSheet(G, head) {
  const S = { rows: [], max: 3, fail: 0 };
  Object.assign(S, {
    getLastRow: () => S.rows.length + 1, getMaxRows: () => Math.max(S.max, S.rows.length + 1), insertRowsAfter: (a, n) => { S.max = Math.max(S.max, a) + n; },
    getRange: (r, c, nr, nc) => {
      if (r + nr - 1 > S.getMaxRows()) throw Error('범위를 벗어남');
      return {
        getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => { const x = (S.rows[r - 2 + i] || [])[c - 1 + j]; return x === undefined ? '' : x; })),
        setValues: v => { if (S.fail > 0) { S.fail--; throw Error('시트 저장 실패'); } if (!G.lock) G.unlocked++; G.dirty = true; if (v.length !== nr || v[0].length !== nc) throw Error('크기'); v.forEach((row, i) => { const t = S.rows[r - 2 + i] = S.rows[r - 2 + i] || []; row.forEach((x, j) => { t[c - 1 + j] = x; }); }); }
      };
    },
    deleteRow: i => { S.rows.splice(i - 2, 1); }, deleteRows: (i, n) => { S.rows.splice(i - 2, n); }
  });
  return S;
}
function mkGas(rows, o) {
  o = o || {};
  const G = { now: T0, lock: false, dirty: false, unlocked: 0, stale: 0, propFail: 0, calls: [], props: Object.assign({ PUSH_TOKEN: TOK, APP_PUSH_ON: '1' }, o.props), sheets: {} };
  G.sheets['알림신청'] = mkSheet(G); G.sheets['알림신청'].rows = rows;
  class D extends Date { constructor(...a) { if (a.length) super(...a); else super(G.now); } static now() { return G.now; } }
  const P = { getProperty: k => G.props[k] == null ? null : G.props[k], setProperty: (k, v) => { if (G.propFail > 0) { G.propFail--; throw Error('속성 저장 실패'); } if (G.propSkip && --G.propSkip === 0) throw Error('속성 저장 실패'); if (String(v).length > 9000) throw Error('9KB'); G.props[k] = String(v); } };
  const env = {
    Utilities: { DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' }, computeDigest: (a, s) => [...crypto.createHash(a).update(String(s), 'utf8').digest()].map(x => x > 127 ? x - 256 : x) },
    bAdminIds: () => G.admin || [], hashOf: t => 'h' + crypto.createHash('sha256').update(t).digest('hex'), Date: D, PropertiesService: { getScriptProperties: () => P }, book: () => ({ getSheetByName: n => G.sheets[n] || null }), uSheet: n => G.sheets[n] = G.sheets[n] || mkSheet(G), SpreadsheetApp: { flush: () => { G.dirty = false; } },
    LockService: { getScriptLock: () => ({ waitLock() { if (G.lock) throw Error('잠김'); G.lock = true; }, releaseLock() { if (G.dirty) G.stale++; G.lock = false; } }) }
  };
  const disp = new Function(...Object.keys(env), SRC + '\nreturn pushDispatch;')(...Object.values(env));
  G.post = b => JSON.parse(JSON.stringify(disp(JSON.parse(JSON.stringify(Object.assign({ tok: TOK }, b))))));
  /* Worker 가 부르는 모양: 비동기 · 오류는 null. o.lose(b, 번호) 가 참이면 서버는 처리했지만 답이 유실 */
  G.gas = async b => { G.calls.push(b.action); await new Promise(r => setImmediate(r)); if (o.before) await o.before(b, G); const r = G.post(b); return o.lose && o.lose(b, G) ? null : r; };
  G.led = () => JSON.parse(G.props.PUSH_DAILY_LEDGER || '[]'); G.dyc = () => (G.sheets['공용발송기록'] || { rows: [] }).rows;
  G.st = s => G.dyc().filter(r => r[3] === s).length;
  return G;
}
const row = (i, o) => Object.assign(['k' + hex(i), "'https://fcm.googleapis.com/fcm/send/" + i, 1, '', '', '', '', KY, ''], o || {});
const rowsN = n => Array.from({ length: n }, (_, i) => row(i));
/** 가짜 푸시: 기기별 호출 수. how(i, 몇 번째) → 응답 객체, 또는 'throw' */
function mkPush(how) {
  const cnt = {}, F = { cnt, total: 0 };
  F.send = async t => { const i = +/(\d+)$/.exec(t.e)[1]; cnt[i] = (cnt[i] || 0) + 1; F.total++; await new Promise(r => setImmediate(r)); const r = how ? how(i, cnt[i]) : { ok: true, code: 201 }; if (r === 'throw') throw Error('timeout'); return r; };
  F.max = () => Math.max(0, ...Object.values(cnt)); F.dev = () => Object.keys(cnt).length;
  return F;
}
const OK = { ok: true, code: 201 }, REJ = { ok: false, code: 429 };

(async () => {
  const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'dss-'));
  fs.copyFileSync(path.join(ROOT, 'worker', 'src', 'morning.js'), path.join(TMP, 'morning.mjs'));
  fs.writeFileSync(path.join(TMP, 'cf.mjs'), 'export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }');
  fs.writeFileSync(path.join(TMP, 'gasenv.mjs'), 'export const makeEnv = () => ({});');
  fs.writeFileSync(path.join(TMP, 'ledger.mjs'), fs.readFileSync(path.join(ROOT, 'worker', 'src', 'ledger.js'), 'utf8').replace("'cloudflare:workers'", "'./cf.mjs'").replace("'./gasenv.js'", "'./gasenv.mjs'").replace("'./morning.js'", "'./morning.mjs'"));
  const M = await import(path.join(TMP, 'morning.mjs'));
  const env = { GAS_URL: 'https://x', PUSH_TOKEN: TOK, VAPID_PUBLIC_KEY: 'p', VAPID_PRIVATE_KEY: 'q' };
  const mk = v => { const d = { id: 'daily-20261229-v' + v, day: DAY, text: '좋은 아침이에요! 12월 29일 화요일 아침 소식 ' + v + '번이에요.\n\n서울 매매 소식이 이어져요. 본문이 충분히 길어요.' }; d.sha256 = sha(d.text); return d; };
  const dy = mk(1), run = (G, F, at, d) => { G.now = at === undefined ? T0 : at; return M.dailyMorning(env, G.now, Object.assign({ dy, gas: G.gas, sendOne: F.send, clock: () => 0 }, d)); };
  const until = async (G, F, d, lim) => { const rs = []; for (let i = 0; i < (lim || 60); i++) { const r = await run(G, F, T0 + i * 1000, d); rs.push(r); if (r.act !== 'send' || !r.more) break; } return rs; };

  /* ① 전부 보내기 */
  for (const n of [1, 2, 50, 200, 201, 1000]) {
    const G = mkGas(rowsN(n)), F = mkPush(), rs = await until(G, F), L = G.led();
    check(`① ${n}대: 누락 0 · 중복 0 · 원장 ${n}`, F.dev() === n && F.max() === 1 && G.st('accepted') === n && L.length === 1 && L[0].okN === n && L[0].status === 'accepted' && rs.every(r => r.n <= 25), [F.dev(), F.max(), rs.length, L]);
    const c = F.total, r2 = await run(G, F, T0 + 10 * MIN);
    check(`① ${n}대: 정상 재실행 추가 발송 0(already_sent)`, F.total === c && r2.act === 'skip' && r2.why === 'already_sent', r2);
    check(`① ${n}대: 시트 쓰기는 모두 잠금 안 · 잠금 풀기 전에 저장 끝냄`, G.unlocked === 0 && G.stale === 0, [G.unlocked, G.stale]);
  }
  { /* 요청 수: 기본 한도 50 안 */
    const G = mkGas(rowsN(201)), F = mkPush(), r = await run(G, F);
    check('① 한 실행의 외부 요청(구글 서버 1번 = 2개) 50 이하 · 남은 기기 알림', 1 + G.calls.length * 2 + F.total <= 50 && r.more === true && r.n === 25, [G.calls.length, F.total, r]);
    /* 반례 #939(12/28): 답이 유실돼 다시 물어도 한도 안 — 유실될 수 있는 모든 자리(최대 12번 호출)와 한도별로 셈 */
    { const lost = async (pat, max, n) => { let k = 0; const g = mkGas(rowsN(n || 40), { lose: () => pat(k++) }), f = mkPush(), a = await run(g, f, T0, max ? { maxReq: max } : {}), used = 1 + g.calls.length * 2 + f.total; for (let i = 1; i < 30; i++) { const x = await run(g, f, T0 + i * 1000); if (!x.more) break; } return { used, a, f, g }; };
      let k = 0; const g = mkGas(rowsN(40), { lose: b => b.action === 'pushDailyLedger' && (k++, k >= 5 && k !== 7 && k <= 9 && k !== 10) }), f = mkPush(), a = await run(g, f);
      check('반례 #939: 40대 · 뒤쪽 결과 답을 두 번씩 유실 → 외부 요청 50 이하', 1 + g.calls.length * 2 + f.total <= 50 && f.max() === 1, [g.calls.length, f.total, a]);
      let worst = 0, dup = 0, miss = 0, cases = 0;
      for (const max of [0, 16, 17, 23, 30, 33, 47]) for (let m = 0; m < 4096; m += max ? 37 : 5) { const x = await lost(i => i < 12 && !!(m >> i & 1), max); cases++; worst = Math.max(worst, x.used - (max || 50)); if (x.f.max() > 1) dup++; }
      check(`반례 #939: 유실 조합 ${cases}가지 — 한도 넘김 0 · 중복 0`, worst <= 0 && dup === 0, [worst, dup]);
      const z = await lost(i => i > 0 && i < 7, 0); check('마지막까지 결과 저장 실패 → 5대에서 멈춤 · 한도 안 · 중복 0', z.used <= 50 && z.a.recorded === false && z.a.n === 5 && z.f.max() === 1, [z.used, z.a]); }
    const G2 = mkGas(rowsN(1000)), F2 = mkPush(), r2 = await run(G2, F2, T0, { maxReq: 5000 });
    check('① 한도가 넉넉하면(유료) 한 실행에서 1000대 · 구글 서버 호출 201번(결과 기록과 다음 5대 잡기를 한 번에)', r2.n === 1000 && F2.max() === 1 && !r2.more && G2.calls.length === 201, [r2, G2.calls.length]);
    let k = 0; const G3 = mkGas(rowsN(201)), F3 = mkPush(), r3 = await run(G3, F3, T0, { maxReq: 5000, clock: () => (k++) * 100000 });
    check('① 시간 한도: 도중에 멈추고 다음 실행이 이어 감', r3.more && r3.why === 'limit' && r3.n < 201 && (await until(G3, F3)) && F3.dev() === 201 && F3.max() === 1, r3);
    let q = 0; const G4 = mkGas(rowsN(100)), F4 = mkPush(), r4 = await run(G4, F4, T0 + 29 * MIN, { maxReq: 5000, clock: () => (q++) * 70000 });
    check('⑥ 08:59 시작이 09시를 넘기면 새 묶음을 잡지 않음', r4.more && r4.act === 'skip' && r4.why === 'limit' && F4.total === 0, r4);
  }

  /* ② 부분 접수 */
  for (const n of [2, 50, 201]) {
    const G = mkGas(rowsN(n)), F = mkPush((i, k) => i === 0 || k > 1 ? OK : REJ);
    const a = await until(G, F, { run: 'firstrun' }), L1 = G.led()[0];
    check(`② ${n}대 중 1대만 접수: 원장에 접수 1 · 거절 ${n - 1}`, L1.okN === 1 && L1.rej === n - 1 && F.max() === 1, [L1, a.length]);
    G.now = T0 + 10 * MIN; for (let i = 0; i < 10; i++) { const r = await run(G, F, G.now + i, { run: 'secondrun' }); if (!r.more) break; }
    check(`② ${n}대 다음 실행: 거절 ${n - 1}대만 다시 → 전부 접수 · 접수 기기 재발송 0`, F.cnt[0] === 1 && F.total === n + n - 1 && G.led()[0].okN === n && G.led()[0].rej === 0, [F.cnt[0], F.total, G.led()]);
  }
  { const G = mkGas(rowsN(3)), F = mkPush(() => REJ); let r; for (let i = 0; i < 8; i++) r = await run(G, F, T0 + i * 7 * MIN);
    check('② 계속 거절되는 기기는 5번까지만', F.max() === 5 && F.total === 15 && r.act === 'skip' && G.led()[0].status === 'failed', [F.total, r]); }

  { const G = mkGas(rowsN(50)), F = mkPush(i => i < 25 ? REJ : OK); await run(G, F); await run(G, F, T0 + 10 * MIN);
    check('② 거절 기기가 앞에 많아도 아직 안 보낸 기기가 먼저(뒤 기기 굶김 없음)', F.dev() === 50 && F.max() === 1 && G.led()[0].okN === 25, G.led()); }

  /* ③ 동시 실행 */
  { let w = 0, open; const gate = new Promise(r => { open = r; });
    const G = mkGas(rowsN(2), { before: async b => { if (b.action === 'pushDailyTargets' && w < 2) { if (++w === 2) open(); await gate; } } }), F = mkPush();
    const [a, b] = await Promise.all([run(G, F), run(G, F)]);
    check('③ 두 Worker 가 함께 명단을 물어도(문턱 맞춤) 2대에 총 2회', F.total === 2 && F.max() === 1 && [a, b].filter(x => x.act === 'send').length === 1, [a, b, F.cnt]);
    const G2 = mkGas(rowsN(201)), F2 = mkPush(); await Promise.all([1, 2, 3].map(() => until(G2, F2)));
    check('③ 셋이 겹쳐 201대: 기기마다 정확히 한 번', F2.dev() === 201 && F2.max() === 1 && G2.led()[0].okN === 201, [F2.dev(), F2.max()]); }

  /* ④ 결과 불명 */
  for (const [nm, how] of [['시간 초과(throw)', i => i === 0 ? 'throw' : OK], ['응답 번호 없음', i => i === 0 ? { ok: false } : OK], ['504', i => i === 0 ? { ok: false, code: 504 } : OK]]) {
    const G = mkGas(rowsN(3)), F = mkPush(how), r = await run(G, F); for (let i = 1; i < 4; i++) await run(G, F, T0 + i * 10 * MIN);
    check(`④ ${nm}: 불명으로 기록 · 다시 안 보냄`, r.unk === 1 && r.okN === 2 && F.total === 3 && G.st('unknown') === 1 && G.led()[0].unk === 1, [r, F.total, G.led()]);
  }
  { const G = mkGas(rowsN(2)), F = mkPush(() => 'throw'); await run(G, F); await run(G, F, T0 + 10 * MIN);
    check('④ 전부 불명이면 failed 가 아니라 unknown · 재발송 0', G.led()[0].status === 'unknown' && F.total === 2, G.led()); }

  /* ⑤ 원장 저장 실패·응답 유실 */
  { const G = mkGas(rowsN(2)), F = mkPush(), g0 = G.gas; const r = await run(G, F, T0, { gas: async b => b.action === 'pushDailyLedger' ? null : g0(b) });
    const r2 = await run(G, F, T0 + 10 * MIN);
    check('⑤ 발송 뒤 결과 저장이 아예 안 됨: recorded=false · 다음 실행 재발송 0 · 보내는 중으로 보존', r.recorded === false && F.total === 2 && r2.act === 'skip' && G.st('claimed') === 2 && G.led()[0].status === 'claimed' && G.led()[0].pend === 2, [r, r2, F.total]); }
  { const G = mkGas(rowsN(2)), F = mkPush(); F.send = (s => async t => { const r = await s(t); G.sheets['공용발송기록'].fail = 9; return r; })(F.send);
    const r = await run(G, F); G.sheets['공용발송기록'].fail = 0; const r2 = await run(G, F, T0 + 10 * MIN);
    check('⑤ 서버 시트 저장이 계속 실패: 재발송 0', r.recorded === false && F.total === 2 && r2.why === 'already_sent', [r, r2]); }
  { const G = mkGas(rowsN(2)), F = mkPush(); F.send = (s => async t => { const r = await s(t); G.propFail = 1; return r; })(F.send); const r = await run(G, F);
    check('⑤ 합계 저장이 한 번 실패해도 같은 결과를 다시 적어 맞춤', r.recorded === true && G.st('accepted') === 2 && G.led()[0].okN === 2, [r, G.led()]); }
  { let n = 0; const G = mkGas(rowsN(3), { lose: b => b.action === 'pushDailyLedger' && n++ === 0 }), F = mkPush(i => i === 1 ? REJ : OK), r = await run(G, F);
    check('⑤ 결과 저장 답만 유실: 다시 적어도 결과가 안 바뀜', r.recorded && G.led()[0].okN === 2 && G.led()[0].rej === 1, [r, G.led()]); }
  { let n = 0; const G = mkGas(rowsN(40), { lose: b => b.action === 'pushDailyTargets' && n++ === 0 }), F = mkPush(), rs = await until(G, F);
    check('⑤ 선점 답 유실: 같은 번호로 다시 물어 누락 0 · 중복 0', F.dev() === 40 && F.max() === 1 && G.dyc().length === 40, [rs, F.dev(), G.dyc().length]); }
  { const G = mkGas(rowsN(2), { lose: b => b.action === 'pushDailyTargets' }), F = mkPush(), r = await run(G, F);
    check('⑤ 선점 답을 끝내 못 받으면 안 보냄(기록에는 보내는 중)', r.act === 'skip' && F.total === 0 && G.st('claimed') === 2, r); }
  { const G = mkGas(rowsN(2)), F = mkPush(); G.sheets['공용발송기록'] = mkSheet(G); G.sheets['공용발송기록'].fail = 9; const r = await run(G, F);
    check('⑤ 선점 저장이 안 되면 한 대도 안 보냄', r.act === 'skip' && F.total === 0, r); }
  { const G = mkGas(rowsN(2)), F = mkPush(); await run(G, F); G.sheets['공용발송기록'].rows = []; const r = await run(G, F, T0 + 10 * MIN);
    delete G.sheets['공용발송기록']; const r2 = await run(G, F, T0 + 20 * MIN);
    check('⑤ 기기별 기록이 지워지면(시트 비움·탭 삭제) 안 보냄', r.act === 'skip' && r2.act === 'skip' && F.total === 2, [r, r2]);
    const G2 = mkGas(rowsN(2), { props: { PUSH_DAILY_LEDGER: '[{' } }), F2 = mkPush(), G3 = mkGas(rowsN(2), { props: { PUSH_DAILY_LEDGER: '[{}]' } });
    check('⑤ 합계 원장 손상이면 안 보냄(빈 원장으로 보지 않음)', (await run(G2, F2)).act === 'skip' && (await run(G3, F2)).act === 'skip' && F2.total === 0); }

  /* ⑥ 기존 보호 */
  { const rows = [row(0), row(1, { 2: 0 }), row(2, { 8: 1 }), row(3, { 7: '' }), row(4), row(0), row(5)], G = mkGas(rows, { props: { PUSH_TEST_ENABLED: '1', PUSH_TEST_DEVICE_ID: hex(4) } }), F = mkPush(), r = await run(G, F);
    check('⑥ 동의 끔·대표 표시·키 없음·고정 대표·중복 줄 제외 → 0번·5번만 한 번씩', F.dev() === 2 && F.cnt[0] === 1 && F.cnt[5] === 1 && F.total === 2 && r.total === 7, [F.cnt, r]);
    const G2 = mkGas(rowsN(60)), F2 = mkPush(); await run(G2, F2); G2.sheets['알림신청'].rows.forEach((x, i) => { if (i >= 35 && i < 45) x[2] = 0; }); await until(G2, F2);
    check('⑥ 묶음 사이에 동의를 끈 기기 10대는 안 보냄', F2.dev() === 50 && F2.max() === 1, F2.dev());
    const G3 = mkGas(rowsN(3)), F3 = mkPush(i => i === 1 ? { ok: false, gone: true, code: 410 } : OK); await run(G3, F3); await run(G3, F3, T0 + 10 * MIN);
    check('⑥ 만료 기기: 신청 줄 지움 · 다시 안 보냄', G3.sheets['알림신청'].rows.length === 2 && F3.total === 3 && G3.led()[0].gone === 1, G3.led());
    const G4 = mkGas(rowsN(2)), F4 = mkPush(), old = Object.assign({}, dy, { day: '2026-12-28', id: 'daily-20261228-v1' });
    check('⑥ 지난 날짜 원고 거절(Worker) · 서버 호출 0', /^msg_/.test((await run(G4, F4, T0, { dy: old })).why) && G4.calls.length === 0 && F4.total === 0);
    check('⑥ 지난 날짜·모양 틀린 요청 거절(서버)', G4.post({ action: 'pushDailyTargets', proto: 2, mid: old.id, msha: dy.sha256, day: '2026-12-28', request: 'aaaaaaaa-bbbbbbbb', limit: 5 }).err === 'message_invalid' && G4.post({ action: 'pushDailyTargets', proto: 2, mid: dy.id, msha: dy.sha256, day: DAY, request: 'x', limit: 5 }).err === 'request_invalid' && G4.post({ action: 'pushDailyTargets', tok: 'x', proto: 2 }).err === 'auth' && G4.dyc().length === 0);
    for (const [hm, t, ex] of [['08:00', T0 - 30 * MIN, 0], ['08:29:59', T0 - 1000, 0], ['08:30', T0, 2], ['08:59', T0 + 29 * MIN, 2], ['09:00', T0 + 30 * MIN, 0]]) { const G5 = mkGas(rowsN(2)), F5 = mkPush(); G5.now = t; await M.morning(env, t, { dy, om: null, gas: async b => /^pushDaily/.test(b.action) ? G5.gas(b) : null, sendOne: F5.send, clock: () => 0 }); check('⑥ 발송 창 ' + hm, F5.total === ex, F5.total); } }
  /* 반례 D(ChatGPT #996): 배포가 엇갈려 08:00 에 보내던 예전 Worker 가 남아 있어도 서버가 08:30 전·09:00 뒤에는 기기를 내주지 않음. 예전 Worker = 지금 Worker 의 발송 창만 08:00~ (과 아예 풀린 것)으로 되돌린 것 */
  { const src = fs.readFileSync(path.join(ROOT, 'worker', 'src', 'morning.js'), 'utf8'), mkOld = async (n, r) => { const z = src.replace(/SEND_FROM = \d+, SEND_TO = \d+/, r); if (z === src) throw Error('발송 창 상수를 못 찾음'); fs.writeFileSync(path.join(TMP, n), z); return import(path.join(TMP, n)); };
    const OLD = await mkOld('old8.mjs', 'SEND_FROM = 480, SEND_TO = 540'), ANY = await mkOld('any.mjs', 'SEND_FROM = 0, SEND_TO = 1440');
    for (const [nm, W, hm, d, ex] of [['예전', OLD, '08:00', -30, 0], ['예전', OLD, '08:10', -20, 0], ['예전', OLD, '08:29:59', -1 / 60, 0], ['예전', OLD, '08:30', 0, 3], ['예전', OLD, '08:59:59', 30 - 1 / 60, 3], ['창 없는', ANY, '06:00', -150, 0], ['창 없는', ANY, '09:00', 30, 0], ['창 없는', ANY, '15:00', 390, 0]]) {
      const G = mkGas(rowsN(3)), F = mkPush(), t = T0 + Math.round(d * MIN); G.now = t; await W.dailyMorning(env, t, { dy, gas: G.gas, sendOne: F.send, clock: () => t });
      check('⑥-D ' + nm + ' Worker + 새 서버 ' + hm + ' → ' + ex + '대', F.total === ex && G.dyc().length === ex, [F.total, G.dyc().length]); }
    { const G = mkGas(rowsN(3)), F = mkPush(); for (const m of [-30, -20, -10, 0, 10, 20]) { const t = T0 + m * MIN; G.now = t; await OLD.dailyMorning(env, t, { dy, gas: G.gas, sendOne: F.send, clock: () => t }); }
      check('⑥-D 예전 Worker 가 08:00 부터 10분마다 불러도 08:30 에 한 번씩만(일찍 거절된 것이 그날 발송을 막지 않음)', F.total === 3 && F.max() === 1 && G.st('accepted') === 3, [F.cnt]); }
    const Q = (r, x) => Object.assign({ action: 'pushDailyTargets', proto: 2, request: r, limit: 5, mid: dy.id, msha: dy.sha256, day: DAY }, x);
    { const G = mkGas(rowsN(12)); G.now = T0 + 29.9 * MIN; const a = G.post(Q('aaaaaaaa-bbbbbbbb')); G.now = T0 + 30 * MIN;
      const r = G.post(Q('aaaaaaaa-bbbbbbbb', { action: 'pushDailyLedger', limit: undefined, res: a.items.map(t => [t.id, 'ok']), next: { request: 'aaaaaaaa-cccccccc', limit: 5 } }));
      check('⑥-D 09:00 뒤 결과 기록은 받고 다음 기기는 내주지 않음', a.items.length === 5 && r.ok && r.next && r.next.err === 'not_send_window' && G.st('accepted') === 5 && G.dyc().length === 5, r); }
    { const G = mkGas(rowsN(3)); G.now = T0 + 29.9 * MIN; G.post(Q('aaaaaaaa-bbbbbbbb')); G.now = T0 + 30 * MIN; const b = G.post(Q('aaaaaaaa-bbbbbbbb')), c = G.post(Q('dddddddd-eeeeeeee', { free: 'aaaaaaaa-bbbbbbbb' }));
      check('⑥-D 답이 유실된 요청을 09:00 뒤 다시 물어도 명단을 주지 않음(기록은 그대로)', b.err === 'not_send_window' && c.err === 'not_send_window' && G.st('claimed') === 3, [b, c]); } }
  /* 앱 기기(FCM)도 한 실행 외부 요청 50번 안 · 설정 오류로 신청 줄을 지우지 않음(ChatGPT #998 반례 2종) */
  { const kp = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }), envA = Object.assign({}, env, { VAPID_PUBLIC_KEY: 'p', FCM_SA_JSON: JSON.stringify({ client_email: 'x@p', private_key: kp.privateKey.export({ type: 'pkcs8', format: 'pem' }), project_id: 'z' }) });
    const appRow = i => row(i, { 1: "'" + M.APP_PUSH + 'tok_' + i + ':' + 'x'.repeat(60) });
    for (const [nm, st1, body, lose, keep] of [['정상', 200, {}, 0, 1], ['401', 401, {}, 0, 1], ['403', 403, {}, 0, 1], ['404 설정 오류', 404, { error: { status: 'NOT_FOUND' } }, 0, 1], ['429', 429, {}, 0, 1], ['503', 503, {}, 0, 1], ['만료', 404, { error: { details: [{ errorCode: 'UNREGISTERED' }] } }, 0, 0], ['정상·답 유실', 200, {}, 1, 1], ['401·답 유실', 401, {}, 1, 1], ['403·답 유실', 403, {}, 1, 1], ['인증 서버 오류·답 유실', 'oauth', {}, 1, 1]]) {
      M.fcmReset(); let n = 0, oa = 0; const seen = {}, G = mkGas(Array.from({ length: 100 }, (_, i) => appRow(i)), lose ? { lose: b => { if (b.action !== 'pushDailyLedger') return false; const k = b.request; seen[k] = (seen[k] || 0) + 1; return seen[k] <= 2; } } : {});
      const net = async u => { n++; await new Promise(r => setImmediate(r)); if (/oauth2/.test(u)) { oa++; return new Response(JSON.stringify(st1 === 'oauth' ? {} : { access_token: 'A', expires_in: 3599 }), { status: st1 === 'oauth' ? 500 : 200 }); } return new Response(JSON.stringify(body), { status: st1 }); };
      G.now = T0; const r = await M.dailyMorning(envA, T0, { dy, gas: G.gas, fetch: net, clock: () => 0 }), req = 1 + n + 2 * G.calls.length;
      check('⑥-앱 ' + nm + ': 외부 요청 50 이하 · 결과 기록 끝남 · 인증 1번', req <= 50 && (r.recorded === true || r.act === 'skip' && r.why === 'app_rest' && G.st('released') > 0) && oa === 1 && G.st('claimed') === 0, [req, oa, r]);
      if ([401, 403, 'oauth'].includes(st1) || nm === '404 설정 오류') check('⑥-앱 ' + nm + ': 설정 고장은 기기 실패로 적지 않음(고치면 같은 날 다시 보냄)', G.st('rejected') === 0 && G.st('failed') === 0 && G.st('released') > 0, G.dyc().map(x => x[3]).join());
      check('⑥-앱 ' + nm + ': 신청 줄 ' + (keep ? '그대로' : '만료만 지움'), keep ? G.sheets['알림신청'].rows.length === 100 : G.sheets['알림신청'].rows.length === 100 - G.st('gone') && G.st('gone') > 0, G.sheets['알림신청'].rows.length); } }
  { const kp = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }), envA = Object.assign({}, env, { FCM_SA_JSON: JSON.stringify({ client_email: 'x@p', private_key: kp.privateKey.export({ type: 'pkcs8', format: 'pem' }), project_id: 'z' }) }), ap = i => row(i, { 1: "'" + M.APP_PUSH + 'tok_' + i + ':' + 'x'.repeat(60) });
    const go = async (rows, fcm, steps) => { M.fcmReset(); const G = mkGas(rows), hit = {}; let web = 0; const one = M.sendOne, rs = [];
      for (const at of steps) { G.now = T0 + at; const net = async (u, o) => { await new Promise(r => setImmediate(r)); if (/oauth2/.test(u)) return new Response(JSON.stringify({ access_token: 'A', expires_in: 3599 })); const k = +/tok_(\d+)/.exec(JSON.parse(o.body).message.token)[1], z = fcm(k, at); if (z[0] === 200) hit[k] = (hit[k] || 0) + 1; return new Response(JSON.stringify(z[1] || {}), { status: z[0] }); };
        rs.push(await M.dailyMorning(envA, G.now, { dy, gas: G.gas, clock: () => 0, sendOne: async (t, x, e, n) => M.isAppPush(t.e) ? one(t, x, e, n, net, '', 1) : (web++, OK) })); } return { G, hit, web, rs }; };
    const S6 = [0, 1000, 2000, 3000, 4000, 5000]; let z = await go(Array.from({ length: 30 }, (_, i) => ap(i)), k => k === 0 ? [403, { error: { details: [{ errorCode: 'SENDER_ID_MISMATCH' }] } }] : [200], S6);
    check('⑥-앱 한 대만 토큰이 다른 앱 것이면 나머지 29대는 한 번씩 받음 · 줄은 그대로', Object.keys(z.hit).length === 29 && Math.max(...Object.values(z.hit)) === 1 && z.G.st('failed') === 1 && z.G.sheets['알림신청'].rows.length === 30, [Object.keys(z.hit).length, z.rs]);
    z = await go(Array.from({ length: 30 }, (_, i) => i % 2 ? row(i) : ap(i)), () => [403, {}], S6); check('⑥-앱 설정이 고장 나도 웹 15대는 모두 받음 · 앱은 실패로 적지 않음', z.web === 15 && z.G.st('accepted') === 15 && z.G.st('rejected') + z.G.st('failed') + z.G.st('claimed') === 0, [z.web, z.rs]);
    z = await go(Array.from({ length: 30 }, (_, i) => i % 2 ? row(i) : ap(i)), (k, at) => at < 600000 ? [403, {}] : [200], S6.concat(S6.map(x => x + 600000))); check('⑥-앱 10분 뒤 설정이 고쳐지면 앱 15대도 한 번씩 받음', z.web === 15 && Object.keys(z.hit).length === 15 && Math.max(...Object.values(z.hit)) === 1 && z.G.st('accepted') === 30, [z.web, Object.keys(z.hit).length, z.rs]); }
  { const G = mkGas(rowsN(40)), F = mkPush(); await run(G, F); const v2 = mk(2); await run(G, F, T0 + 10 * MIN, { dy: v2 });
    check('⑥ 같은 날 v2 로 고쳐도 한 기기 하루 한 번 — 못 받은 15대만 v2', F.dev() === 40 && F.max() === 1 && G.led().map(x => x.okN).join() === '25,15', G.led());
    G.now = T0 + 24 * 60 * MIN; const d3 = { id: 'daily-20261230-v1', day: '2026-12-30', text: dy.text }; d3.sha256 = sha(d3.text); const F2 = mkPush(); await M.dailyMorning(env, G.now, { dy: d3, gas: G.gas, sendOne: F2.send, clock: () => 0, maxReq: 500 });
    check('⑥ 다음 날은 모두 다시 받음', F2.dev() === 40 && F2.max() === 1, F2.dev());
    G.now = T0 + 9 * 24 * 60 * MIN; const d4 = { id: 'daily-20270107-v1', day: '2027-01-07', text: dy.text }; d4.sha256 = sha(d4.text); await M.dailyMorning(env, G.now, { dy: d4, gas: G.gas, sendOne: mkPush().send, clock: () => 0, maxReq: 500 });
    check('⑥ 7일 지난 기기별 기록은 지움 · 기록에 주소·키 없음', G.dyc().length === 40 && G.dyc().every(r => /^daily-20270107/.test(r[0])) && !/https?:|"P"/.test(JSON.stringify([G.dyc(), G.led()])), G.dyc().length); }

  /* ⑥-2 암호화할 수 없는 키(#977): 보내지 않은 대수가 결과·기록에 남음 — '1/1 성공'처럼 보이지 않게 */
  const badRow = i => { const r = rowsN(i + 1)[i]; r[7] = JSON.stringify({ p: 'BAD', a: 'A' }); return r; };
  { const G = mkGas([0, 1, 2].map(badRow)), F = mkPush(), r = await run(G, F); check('⑥-2 모두 깨진 키: 안 보내고 badKey 3', F.total === 0 && r.act === 'skip' && r.why === 'no_target' && r.badKey === 3, r);
    check('⑥-2 대수만 기록(기기 번호·키·주소 없음)', /"2026-12-29":3/.test((G.props.PUSH_BADKEY || '')) && (G.props.PUSH_BADKEY || '').length < 40, (G.props.PUSH_BADKEY || '')); }
  { const G = mkGas([rowsN(1)[0], badRow(1), badRow(2), badRow(3)]), F = mkPush(), r = await run(G, F); check('⑥-2 정상 1 + 깨진 3: 1대 접수, badKey 3', F.total === 1 && r.okN === 1 && r.badKey === 3 && r.total === 4, r); }
  { const G = mkGas([rowsN(1)[0], badRow(1)]), q = { action: 'pushDailyTargets', proto: 2, request: 'aaaaaaaa-bbbbbbbb', limit: 5, mid: dy.id, msha: dy.sha256, day: DAY }; G.now = T0; const a = await G.gas(q), b = await G.gas(q); check('⑥-2 답이 유실돼 같은 요청을 다시 해도 badKey 를 알려 줌', a.badKey === 1 && b.badKey === 1 && b.items.length === 1, [a, b]); }

  /* ⑥-3 같은 계정은 하루 한 대(#978) — 실제 원장·Worker 흐름 */
  const AC = 'h' + 'a'.repeat(24), acR = i => { const x = rowsN(i + 1)[i]; x[9] = AC; return x; };
  { const G = mkGas([acR(0), acR(1), rowsN(3)[2]]), F = mkPush(), r = await run(G, F); check('⑥-3 같은 계정 2대 + 다른 1대: 2대만', F.total === 2 && F.max() === 1 && r.okN === 2 && r.dup === 1, r);
    const d1 = +Object.keys(F.cnt).find(i => i < 2), sh = G.sheets['알림신청']; sh.rows = sh.rows.filter(x => x[0] !== 'k' + hex(d1)); await run(G, F, T0 + 10 * MIN); await run(G, F, T0 + 20 * MIN, { dy: mk(2) });
    check('⑥-3 받은 기기가 신청을 지워도 다른 기기에 또 안 보냄(다시 실행·v2)', F.total === 2, F.cnt); check('⑥-3 Worker 에 주는 명단에 계정 표식 없음', !JSON.stringify(await (async () => { const G4 = mkGas([acR(0)]); return G4.gas({ action: 'pushDailyTargets', proto: 2, request: 'aaaaaaaa-cccccccc', limit: 5, mid: dy.id, msha: dy.sha256, day: DAY }); })()).includes(AC)); }
  { let first = null; const G = mkGas([acR(0), acR(1)]), F = mkPush(i => { if (first == null) first = i; return i === first ? REJ : OK; }), r = await run(G, F); if (F.total < 2) await run(G, F, T0 + 10 * MIN); check('⑥-3 고른 기기가 거절되면 다른 기기가 받음', F.dev() === 2 && G.st('accepted') === 1, [r, F.cnt]); await run(G, F, T0 + 20 * MIN); check('⑥-3 받은 뒤 거절됐던 기기에 다시 안 보냄', F.total === 2, F.cnt); }

  /* ⑥-4 계정 전환·대표 전환 중 응답 유실, 보낼 곳 없는 날의 7일 정리(#978) */
  const AX = AC, AY = 'h' + 'b'.repeat(24), acc = (i, a, o) => { const x = rowsN(i + 1)[i]; x[9] = a; return Object.assign(x, o || {}); };
  const tg = (G, rq, o) => G.gas(Object.assign({ action: 'pushDailyTargets', proto: 2, request: rq, limit: 1, mid: dy.id, msha: dy.sha256, day: DAY }, o)), led = (G, rq, res) => G.gas({ action: 'pushDailyLedger', proto: 2, request: rq, res, mid: dy.id, msha: dy.sha256, day: DAY });
  const Q1 = 'aaaaaaaa-bbbbbbbb', Q2 = 'cccccccc-dddddddd', st = G => G.sheets['알림신청'].rows;
  for (const r0 of ['ok', 'unk', null]) { const G = mkGas([acc(0, AX)]); G.now = T0; await tg(G, Q1); if (r0) await led(G, Q1, [[hex(0), r0]]); st(G)[0][9] = AY; st(G).push(acc(1, AY)); const r = await tg(G, Q2); check(`⑥-4 받은 기기가 다른 계정으로 바뀌어도(${r0 || '보내는 중'}) 그 계정의 다른 기기는 받음`, r.items.length === 1 && r.items[0].id === hex(1), r); }
  { const OA = 'h' + crypto.createHash('sha256').update('push|OWN').digest('hex').slice(0, 24), G = mkGas([acc(0, OA)]); G.admin = ['OWN']; G.now = T0; await tg(G, Q1); const b1 = await tg(G, Q1); check('⑥-4 그대로면 같은 요청에 같은 기기', b1.items.length === 1 && b1.items[0].id === hex(0), b1); st(G).push(acc(1, OA, { 8: 1 })); const r = await tg(G, Q1); check('⑥-4 답이 유실된 사이 대표 기기가 생기면 0대·시작 안 함', r.items.length === 0 && G.st('released') === 1, r); }
  { const G = mkGas([acc(0, AX)]); G.now = T0; await tg(G, Q1); st(G).push(acc(1, AY)); await tg(G, Q2); await led(G, Q2, [[hex(1), 'ok']]); st(G)[0][9] = AY; const r = await tg(G, Q1); check('⑥-4 답이 유실된 사이 이미 받은 계정으로 바뀌면 0대', r.items.length === 0, r); }
  for (const from of [AX, '']) { const G = mkGas([acc(0, from)]); G.now = T0; await tg(G, Q1); st(G)[0][9] = AY; st(G).push(acc(1, AY)); const r = await tg(G, Q1), z = await tg(G, Q2), y = await tg(G, 'eeeeeeee-ffffffff'); check(`⑥-4 답이 유실된 사이 계정이 바뀌면(${from ? '다른 계정' : '새로 로그인'}) 놓아주고 새 계정에 한 대만`, r.items.length === 0 && z.items.length === 1 && y.items.length === 0, [r, z, y]); }
  { const G = mkGas([acc(0, AX), acc(1, AX)]); G.now = T0; const a1 = await tg(G, Q1); st(G)[1][6] = '2026-12-31'; st(G)[0][6] = '2026-12-31'; const b1 = await tg(G, Q1); check('⑥-4 다시 물어도 이미 잡은 기기를 바꾸지 않음', b1.items.length === 1 && b1.items[0].id === a1.items[0].id, [a1, b1]); }
  { const G = mkGas([acc(0, AX)]); G.now = T0; await tg(G, Q1); await led(G, Q1, [[hex(0), 'ok']]); G.sheets['알림신청'].rows = []; G.now = T0 + 8 * 24 * 60 * MIN; const d = { id: 'daily-20270106-v1', day: '2027-01-06', text: dy.text }; d.sha256 = sha(d.text); const r = await tg(G, Q2, { mid: d.id, msha: d.sha256, day: d.day }); check('⑥-4 보낼 곳이 없는 날에도 7일 지난 기록·계정 표식을 지움', r.ok && r.items.length === 0 && G.dyc().length === 0, [r, G.dyc()]); }

  { const G = mkGas([acc(0, AX)]); G.now = T0; await tg(G, Q1); await led(G, Q1, [[hex(0), 'ok']]); G.sheets['알림신청'].rows = []; G.now = T0 + 8 * 24 * 60 * MIN; const d = { id: 'daily-20270106-v1', day: '2027-01-06', text: dy.text }; d.sha256 = sha(d.text); const o = { mid: d.id, msha: d.sha256, day: d.day }, S = G.sheets['공용발송기록'], del = S.deleteRows; S.deleteRows = () => { throw Error('일시 오류'); }; const r1 = await tg(G, Q1, o); const left = G.dyc().length; S.deleteRows = del; const r2 = await tg(G, Q2, o); check('⑥-4 지우기가 한 번 실패해도 발송은 그대로, 다음 요청에서 지움', r1.ok && left === 1 && r2.ok && G.dyc().length === 0, [r1, left, r2, G.dyc()]); }

  /* ⑦ 구버전 혼합 */
  { const F = mkPush(), r = await run({ gas: async b => b.action === 'pushDailyTargets' ? { ok: true, items: rowsN(2).map((x, i) => ({ id: hex(i), e: x[1].slice(1), p: 'P', a: 'A' })), sent: false, total: 2, withKey: 2, owner: 0 } : { ok: true } }, F);
    check('⑦ 새 Worker + 예전 서버: 안 보냄', r.act === 'skip' && r.why === 'server_old' && F.total === 0, r);
    const G = mkGas(rowsN(2)), t = G.post({ action: 'pushDailyTargets', mid: dy.id, msha: dy.sha256 });   // 예전 Worker 의 요청 모양 — !ok 면 skip('targets')
    check('⑦ 예전 Worker + 새 서버: 명단을 안 줌', t.ok === false && t.err === 'daily_protocol' && !t.items && G.dyc().length === 0, t);
    for (const okN of [1, 0]) { const G2 = mkGas(rowsN(2)), F2 = mkPush(); G2.post({ action: 'pushDailyLedger', mid: dy.id, msha: dy.sha256, day: DAY, n: 2, okN, gone: [] }); const r2 = await run(G2, F2), r3 = await run(G2, F2, T0 + MIN, { dy: mk(2) });
      check(`⑦ 예전 Worker 가 이미 보낸 날(접수 ${okN}): 새 Worker 는 같은 원고도 v2 도 안 보냄`, F2.total === 0 && r2.why === 'legacy' && r3.why === 'legacy', [r2, r3]); }
    const G3 = mkGas(rowsN(40)), F3 = mkPush(); await run(G3, F3); G3.post({ action: 'pushDailyLedger', mid: dy.id, msha: dy.sha256, day: DAY, n: 40, okN: 40, gone: [] }); await run(G3, F3, T0 + MIN);
    check('⑦ 이어 보내는 도중 예전 Worker 결과가 끼면 거기서 멈춤', F3.total === 25, F3.total); }

  /* ⑧ 이어 보내기 알람(장부 객체 'daily-send') — 1000대를 08시대 안에 */
  { const { Ledger } = await import(path.join(TMP, 'ledger.mjs'));
    const G = mkGas(rowsN(1000)), F = mkPush(i => i % 100 === 7 ? REJ : OK), kv = new Map(); let al = null, t = T0, alarms = 0;
    const D0 = Date.now, F0 = globalThis.fetch, st = { get: async k => Array.isArray(k) ? new Map() : kv.get(k), put: async (k, v) => { kv.set(k, v); }, delete: async k => kv.delete(k), getAlarm: async () => al, setAlarm: async x => { al = x; } };
    const kp = await crypto.webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']), jw = await crypto.webcrypto.subtle.exportKey('jwk', kp.privateKey), pub = M.b64u(Buffer.concat([Buffer.from([4]), Buffer.from(jw.x, 'base64url'), Buffer.from(jw.y, 'base64url')]));
    G.sheets['알림신청'].rows.forEach(r => { r[7] = JSON.stringify({ p: pub, a: M.b64u(new Uint8Array(16).fill(7)) }); });
    let req = 0, maxReq = 0; const log0 = console.log;
    globalThis.fetch = async (u, o) => { req++; u = String(u); if (/daily-msg\.json/.test(u)) return new Response(JSON.stringify(dy)); if (/owner-msg\.json/.test(u)) return { ok: false }; if (u === env.GAS_URL) { req++; G.now = t; return new Response(JSON.stringify(await G.gas(JSON.parse(o.body)))); } const r = await F.send({ e: u }); return { status: r.code }; };
    Date.now = () => t;
    const env2 = Object.assign({}, env, { VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: jw.d }), L = new Ledger({ storage: st, blockConcurrencyWhile: f => f() }, env2);
    const arm = () => L.dailyArm(), drain = async () => { while (al !== null) { t = Math.max(t, al); al = null; req = 0; alarms++; console.log = () => {}; try { await L.alarm(); } finally { console.log = log0; } maxReq = Math.max(maxReq, req); t += 30000; } };
    try {
      const m = await M.morning(env2, t, { om: null, dy: undefined, dailyArm: arm, gas: async () => null });
      await drain(); const t1 = t;
      check('⑧ 10분 예약 실행은 맡기기만 하고 · 알람이 1000대를 이어 보냄(알람마다 요청 50 이하 · 알람 한 번에 30초로 쳐도 08시대 안)', m.dy.act === 'queued' && F.dev() === 1000 && F.max() === 1 && maxReq <= 50 && alarms === 40 && t1 < T0 + 59 * MIN, [m, F.dev(), F.max(), maxReq, alarms, (t1 - T0) / MIN]);
      check('⑧ 이어 보내는 동안에는 거절 기기를 바로 다시 두드리지 않음', G.led()[0].rej === 10 && G.led()[0].okN === 990, G.led());
      t = T0 + 10 * MIN; await arm(); await drain();
      check('⑧ 다음 10분 실행: 거절 10대만 다시', F.total === 1010 && F.max() === 2, F.total);
      const n0 = F.total; t = T0 + 60 * MIN; await arm(); await drain(); check('⑧ 09시 이후 알람은 아무것도 안 함', F.total === n0 && !kv.has('daily'));
    } finally { Date.now = D0; globalThis.fetch = F0; console.log = log0; }
    const G5 = mkGas(rowsN(40)), F5 = mkPush(), m5 = await M.morning(env, T0, { om: null, dy, dailyArm: async () => { throw Error('x'); }, gas: async b => /^pushDaily/.test(b.action) ? G5.gas(b) : null, sendOne: F5.send, clock: () => 0 });
    check('⑧ 맡기기에 실패하면 그 자리에서 조금만(요청 30 안) 보내고 나머지는 다음 실행', m5.dy.act === 'send' && m5.dy.n === 10 && m5.dy.more === true && F5.max() === 1, m5.dy); }

  /* ⑩ ChatGPT #939 반례(12/28 22:08) + 변형 */
  { const at = s => Date.parse('2026-12-29T' + s + '+09:00');
    const timed = async (n, start, claimMs, sendMs, d) => {   // 선점 답·5대 묶음이 걸리는 시간을 가짜 시계로
      const G = mkGas(rowsN(n)), F = mkPush(); let t = at(start), k = 0; const starts = [], g0 = G.gas; const now = t;
      const r = await M.dailyMorning(env, now, Object.assign({ dy, clock: () => t, gas: async b => { G.now = t; const x = await g0(b); if (b.action === 'pushDailyTargets') t += claimMs; return x; },
        sendOne: async x => { starts.push(t); const y = await F.send(x); if (++k % 5 === 0) t += sendMs; return y; } }, d));
      return { G, F, r, starts, t: () => t };
    };
    let x = await timed(5, '08:59:55', 10000, 0);
    check('⑩ 08:59:55 시작 · 선점 답 10초 → 09시 이후 시작 0 · 5대 모두 안 보냄으로 정리 ', x.F.total === 0 && x.r.act === 'skip' && x.r.more && x.G.st('released') === 5 && x.G.led()[0].n === 0, [x.r, x.F.total]);
    x = await timed(12, '08:59:50', 0, 15000);
    check('⑩ 08:59:50 시작 12대 · 첫 5대 뒤 09:00:05 → 뒤 7대 시작 0', x.F.total === 5 && x.r.okN === 5 && x.r.more && x.G.st('accepted') === 5 && x.G.dyc().length === 5, x.r);
    x = await timed(12, '08:32:00', 230000, 15000);
    check('⑩ 240초 예산: 선점 230초 · 첫 5대 뒤 245초 → 뒤 7대 시작 0', x.F.total === 5 && x.G.dyc().length === 5 && x.r.more, x.r);
    await run(x.G, x.F, at('08:40:00'));
    check('⑩ 남은 7대는 다음 실행이 보냄 · 접수 5대는 그대로(누락·중복 0)', x.F.dev() === 12 && x.F.max() === 1 && x.G.led()[0].okN === 12 && x.G.led()[0].held === 0, x.G.led());
    x = await timed(5, '08:59:59', 999, 0); check('⑩ 경계: 08:59:59.999 는 보냄', x.F.total === 5, x.r);
    x = await timed(5, '08:59:59', 1000, 0); check('⑩ 경계: 09:00:00.000 은 안 보냄', x.F.total === 0, x.r);
    for (const s of ['08:29:59', '09:00:00', '23:59:59', '00:00:00']) { x = await timed(3, s, 0, 0); check('⑩ 창 밖 직접 호출 ' + s + ' → 선점도 발송도 0', x.F.total === 0 && x.G.dyc().length === 0, x.r); }
    { /* 이미 나간 것(응답 없음)은 불명 그대로, 시작 안 한 것만 되돌림 */
      const G = mkGas(rowsN(12)); let t = at('08:59:50'), k = 0; const hit = {};
      const r = await M.dailyMorning(env, t, { dy, clock: () => t, gas: G.gas, sendOne: async y => { hit[y.id] = 1; if (++k === 5) t += 15000; if (k % 2) throw Error('timeout'); return OK; } });
      check('⑩ 마감 때 나가 있던 요청은 불명·접수 그대로', r.unk === 3 && r.okN === 2 && r.more && G.dyc().length === 5 && G.st('unknown') === 3 && Object.keys(hit).length === 5, r); }
    { /* 한 묶음 안에서도 기기마다 · 실제 sendOne 의 암호화 뒤 네트워크 직전 */
      const G = mkGas(rowsN(5)), F = mkPush(); let c = 0; const r = await M.dailyMorning(env, T0, { dy, gas: G.gas, sendOne: F.send, clock: () => ++c > 5 ? 999999 : 0 });
      check('⑩ 5대 묶음 안에서도 기기마다 다시 확인', F.total === 3 && r.held === 2, [r, F.total]);
      const kp = await crypto.webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']), jw = await crypto.webcrypto.subtle.exportKey('jwk', kp.privateKey), pub = M.b64u(Buffer.concat([Buffer.from([4]), Buffer.from(jw.x, 'base64url'), Buffer.from(jw.y, 'base64url')]));
      const real = async lim => { const G2 = mkGas([row(0, { 7: JSON.stringify({ p: pub, a: M.b64u(new Uint8Array(16).fill(7)) }) })]); let q = 0, hit = 0; const r2 = await M.dailyMorning(Object.assign({}, env, { VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: jw.d }), T0, { dy, gas: G2.gas, clock: () => ++q > lim ? 999999 : 0, fetch: async () => { hit++; return { status: 201 }; } }); return [r2.held, hit]; };
      const a = await real(3), b = await real(99);   // 시계 읽기: 시작·선점 전·부르기 직전 다음이 네트워크 직전
      check('⑩ 암호화하는 사이 마감되면 네트워크로 안 나감(대조: 시간이 남으면 나감)', a.join() === '1,0' && b.join() === '0,1', [a, b]); }
    { /* 겹친 실행이 마감 정리 중이어도 */
      const G = mkGas(rowsN(40)), F = mkPush(); let c = 0; await Promise.all([M.dailyMorning(env, T0, { dy, gas: G.gas, sendOne: F.send, clock: () => ++c > 12 ? 999999 : 0 }), run(G, F)]); await until(G, F);
      check('⑩ 한 실행이 시간 한도로 멈추고 다른 실행이 겹쳐도 40대 정확히 한 번', F.dev() === 40 && F.max() === 1, [F.dev(), F.max()]); }

    { /* 결과 기록과 함께 잡은 다음 5대도 답이 마감을 넘기면 */
      const G = mkGas(rowsN(12)), F = mkPush(); let t = at('08:59:50'); const r = await M.dailyMorning(env, t, { dy, clock: () => t, sendOne: F.send, gas: async b => { const x = await G.gas(b); if (b.next) t += 15000; return x; } });
      check('⑩ 함께 잡은 다음 5대의 답이 09시를 넘기면 5대 모두 시작 0 · 안 보냄으로 정리', F.total === 5 && r.held === 5 && G.st('released') === 5 && G.st('claimed') === 0, r); }

    /* ⑪ ChatGPT #939 22:25 반례: 보내는 도중 받을 대상이 바뀜 */
    const change = async (nm, n, f, ex, o) => { const G = mkGas(rowsN(n), o), F = mkPush(); let hit = 0; const s0 = F.send, keys = {}; F.send = async t => { const i = +/(\d+)$/.exec(t.e)[1]; keys[i] = t.p; if (F.total === 2 && !hit++) f(G.sheets['알림신청'].rows, G); return s0(t); };
      await until(G, F); check('⑪ ' + nm, ex(F, G, keys) && F.max() === 1 && G.st('claimed') === 0, [F.cnt, G.led()]); };
    const J = i => r => r[0] === 'k' + hex(i), without = (...x) => F => F.dev() === 12 - x.length && x.every(i => !F.cnt[i]);
    await change('첫 5대 보내는 중 8번 아침 끔 · 9번 대표 전환 → 둘 다 새 발송 0, 나머지 10대 접수', 12, R => { R.find(J(8))[2] = 0; R.find(J(9))[8] = 1; }, without(8, 9));
    { /* 1/2 #1074 지적 1: 대표=1 이 남았지만 지금 운영자 목록에 없는 계정 → 대표 원고 대상이 아니므로 보통 이용자처럼 공용 원고를 받음. 운영자이면 공용 원고 0 */
      const ac = k => 'h' + crypto.createHash('sha256').update('push|' + k).digest('hex').slice(0, 24);
      for (const [n, adm, want] of [['지금 운영자', ['OWN'], 0], ['운영자 목록에서 빠짐', ['ETC'], 1], ['운영자 목록 비움', [], 1]]) { const G = mkGas([row(0, { 8: 1, 9: ac('OWN') }), row(1)]), F = mkPush(); G.admin = adm; await until(G, F);
        check('⑪ 대표 표시가 남은 줄 · ' + n + ' → 공용 원고 ' + want, (F.cnt[0] || 0) === want && F.cnt[1] === 1, F.cnt); } }
    await change('탈퇴(줄 삭제) → 안 보냄 · 줄이 당겨져도 다른 기기 누락 0', 12, R => { R.splice(R.findIndex(J(7)), 1); }, without(7));
    await change('이미 보낸 기기가 탈퇴해 줄이 당겨져도 누락 0', 12, R => { R.splice(R.findIndex(J(1)), 1); }, F => F.dev() === 12);
    await change('고정 대표 번호가 10번으로 바뀜 → 10번 안 보냄', 12, (R, G) => { G.props.PUSH_TEST_DEVICE_ID = hex(10); }, without(10), { props: { PUSH_TEST_ENABLED: '1', PUSH_TEST_DEVICE_ID: hex(99) } });
    await change('키 삭제 → 안 보냄', 12, R => { R.find(J(6))[7] = ''; }, without(6));
    await change('키 변경 → 새 키로 보냄', 12, R => { R.find(J(11))[7] = JSON.stringify({ p: 'NEW', a: 'A' }); }, (F, G, k) => F.dev() === 12 && k[11] === 'NEW' && k[5] === JSON.parse(KY).p);
    await change('다음 묶음 하나 앞 경계(5번 = 바로 다음 묶음 첫 기기) 아침 끔', 12, R => { R.find(J(5))[2] = 0; }, without(5));
    await change('보내는 중 새로 신청한 기기 · 아침을 다시 켠 기기도 받음', 12, R => { R.push(row(50)); R.find(J(3))[2] = 1; }, F => F.dev() === 13);
    await change('200대 중 뒤 100대가 한꺼번에 아침 끔 → 100대만', 200, R => { R.forEach((r, i) => { if (i >= 100) r[2] = 0; }); }, F => F.dev() === 100 && Object.keys(F.cnt).every(i => i < 100));
    for (const who of ['pushDailyTargets', 'next']) { /* 잡은 답이 유실되고 다시 묻는 사이 바뀜 */
      let c = 0; const G = mkGas(rowsN(12), { lose: (b, g) => { if ((who === 'next' ? b.next : b.action === who) && !c++) { const R = g.sheets['알림신청'].rows, i = who === 'next' ? 6 : 1; R.find(J(i))[2] = 0; return true; } } }), F = mkPush(); await until(G, F);
      const i = who === 'next' ? 6 : 1; check('⑪ 답 유실(' + who + ') 뒤 다시 묻는 사이 아침 끔 → 안 보냄 · 나머지 누락 0', F.dev() === 11 && !F.cnt[i] && F.max() === 1 && G.st('released') === 1 && G.st('claimed') === 0 && G.st('unknown') === 0, [F.cnt, G.led()]);
      G.sheets['알림신청'].rows.find(J(i))[2] = 1; await run(G, F, T0 + 10 * MIN); check('⑪ (' + who + ') 다시 켜면 다음 실행에서 한 번', F.cnt[i] === 1 && F.max() === 1, F.cnt); }
    { let mx = 0, wait = 0; const G = mkGas(rowsN(60)), F = mkPush(); F.send = (s => async t => { wait = G.st('claimed'); mx = Math.max(mx, wait); return s(t); })(F.send); await until(G, F); check('⑪ 잡아 놓은 기기는 언제나 5대 이하(동시에 보내는 수와 같음)', mx === 5, mx); }

    /* 원장 무결성 */
    const dmg = async (nm, f, stop, n) => { const G = mkGas(rowsN(n || 3)), F = mkPush(); await run(G, F); const c = F.total; f(G.dyc(), G); const r = await run(G, F, T0 + 10 * MIN); check('⑩ 원장: ' + nm, stop ? F.total === c && r.act === 'skip' && r.why === 'targets' : F.total === (n || 3) && F.max() === 1, [r, F.cnt]); };
    await dmg('둘째 줄이 첫 줄 복사로 바뀜(줄 수 3 그대로) → 멈춤', d => { d[1] = d[0].slice(); }, true);
    await dmg('한 줄 사라짐 → 멈춤', d => { d.splice(1, 1); }, true);
    await dmg('줄이 하나 더 복사됨 → 멈춤', d => { d.push(d[0].slice()); }, true);
    await dmg('접수 → 거절로 바뀜 → 멈춤', d => { d[0][3] = 'rejected'; }, true);
    await dmg('기기 번호만 바뀜 → 멈춤', d => { d[2][1] = 'k' + hex(77); }, true);
    await dmg('선점 번호 칸이 비워짐 → 멈춤', d => { d[2][2] = ''; }, true);
    await dmg('합계 원장이 사라짐 → 멈춤', (d, G) => { delete G.props.PUSH_DAILY_LEDGER; }, true);
    await dmg('합계 원장이 빈 목록으로 → 멈춤', (d, G) => { G.props.PUSH_DAILY_LEDGER = '[]'; }, true);
    await dmg('줄 순서만 뒤섞임 → 정상(재발송 0)', d => { d.reverse(); }, false);
    await dmg('50대 보내던 중 줄 순서 뒤섞임 → 나머지 25대 정상 발송', d => { d.sort((a, b) => a[1] < b[1] ? -1 : 1); }, false, 50);
    { const G = mkGas(rowsN(6)), F = mkPush((i, k) => i < 3 && k === 1 ? REJ : OK); await run(G, F); G.dyc().reverse(); await run(G, F, T0 + 10 * MIN); G.dyc().reverse(); await run(G, F, T0 + 20 * MIN);
      check('⑩ 거절 뒤 다시 보내 접수된 날 순서가 뒤섞여도 합계·재발송 정확', F.total === 9 && G.led()[0].okN === 6 && G.led()[0].rej === 0, [F.total, G.led()]); }
    for (const all of [false, true]) { const G = mkGas(rowsN(70)), F = mkPush(); let hurt = false; const s0 = F.send; F.send = async x => { if (!hurt && F.total === 7) { hurt = true; const d = G.dyc(); if (all) d.length = 0; else d[1] = d[0].slice(); } return s0(x); };
      const r = await run(G, F, T0, { maxReq: 5000 }), c = F.total; await run(G, F, T0 + 10 * MIN);
      check('⑩ 보내는 도중 ' + (all ? '그 묶음 줄 전부' : '한 줄') + ' 소실 → 결과 저장 거절 · 다음 묶음도 다음 실행도 0', c === 10 && F.total === 10 && r.recorded === false && F.max() === 1, [r, F.total]); }
    for (const k of [1, 2]) { const G = mkGas(rowsN(5)), F = mkPush(); G.propSkip = k; const r = await run(G, F); check(`⑩ 선점 중 합계 ${k}번째 저장이 실패해도 같은 번호로 다시 물어 5대 한 번씩`, F.dev() === 5 && F.max() === 1 && G.dyc().length === 5 && r.recorded, [r, G.dyc().length]); }

    /* 응답 분류 */
    for (const [code, total] of [[408, 1], [429, 2], [500, 1], [502, 1], [503, 1], [504, 1], [599, 1], [600, 1], [400, 1], [403, 1], [413, 1], [404, 1], [410, 1]]) {
      const G = mkGas(rowsN(1)), F = mkPush((i, k) => k > 1 ? OK : { ok: false, code }); await run(G, F); const L = G.led()[0]; await run(G, F, T0 + 10 * MIN);
      check(`⑩ ${code} → 모두 ${total}번 호출`, F.total === total && (code === 429 ? L.rej : code === 404 || code === 410 ? L.gone : code < 500 && code !== 408 ? L.bad : L.unk) === 1, [F.total, L]); }

    /* 이어 보내기 알람 도중 마감 */
    { const { Ledger } = await import(path.join(TMP, 'ledger.mjs')), kv = new Map(), G = mkGas(rowsN(200)); let al = null, t = at('08:59:30'), late = 0, hits = 0, n = 0; const D0 = Date.now, F0 = globalThis.fetch, L0 = console.log;
      const kp = await crypto.webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']), jw = await crypto.webcrypto.subtle.exportKey('jwk', kp.privateKey), pub = M.b64u(Buffer.concat([Buffer.from([4]), Buffer.from(jw.x, 'base64url'), Buffer.from(jw.y, 'base64url')]));
      G.sheets['알림신청'].rows.forEach(r => { r[7] = JSON.stringify({ p: pub, a: M.b64u(new Uint8Array(16).fill(7)) }); });
      const L = new Ledger({ storage: { get: async k => Array.isArray(k) ? new Map() : kv.get(k), put: async (k, v) => { kv.set(k, v); }, delete: async k => kv.delete(k), getAlarm: async () => al, setAlarm: async v => { al = v; } }, blockConcurrencyWhile: f => f() }, Object.assign({}, env, { VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: jw.d }));
      Date.now = () => t; globalThis.fetch = async (u, o) => { u = String(u); if (/daily-msg/.test(u)) return new Response(JSON.stringify(dy)); if (u === env.GAS_URL) { G.now = t; t += 3000; return new Response(JSON.stringify(G.post(JSON.parse(o.body)))); } hits++; if (t >= at('09:00:00')) late++; if (++n % 5 === 0) t += 1000; return { status: 201 }; };
      try { console.log = () => {}; await L.dailyArm(); while (al !== null) { t = Math.max(t, al); al = null; await L.alarm(); } } finally { Date.now = D0; globalThis.fetch = F0; console.log = L0; }
      check('⑩ 알람으로 이어 보내다 09시가 되면 새 요청 0 · 남은 선점은 안 보냄으로 정리 · 알람 끝', late === 0 && hits > 5 && hits < 200 && G.st('accepted') === hits && G.st('claimed') === 0 && G.st('released') > 0 && !kv.has('daily'), [late, hits, G.st('released')]); }
  }

  /* ⑪ 답이 유실된 사이 계정이 바뀜(#978, ChatGPT 12/29 23:55) — 08:50 마지막 예약 실행에서도 마감 전에 새 계정 기준으로 한 번씩. 실제 장부 객체(알람) + 실제 서버 함수 */
  { const { Ledger } = await import(path.join(TMP, 'ledger.mjs')), A = i => 'h' + sha('acct' + i).slice(0, 24), at = s => Date.parse(DAY + 'T' + s + '+09:00');
    const kp = await crypto.webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']), jw = await crypto.webcrypto.subtle.exportKey('jwk', kp.privateKey), pub = M.b64u(Buffer.concat([Buffer.from([4]), Buffer.from(jw.x, 'base64url'), Buffer.from(jw.y, 'base64url')]));
    const K2 = JSON.stringify({ p: pub, a: M.b64u(new Uint8Array(16).fill(7)) });
    const kr = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }), SA = () => JSON.stringify({ client_email: 'x@p', private_key: kr.privateKey.export({ type: 'pkcs8', format: 'pem' }), project_id: 'z' });
    const doRun = async (n, o) => {   // o: ac(i) 처음 계정 · lose(b, 몇 번째 서버 요청, G) 참이면 처리하고 답만 유실 · from 시작 시각 · ms 서버 한 번에 걸리는 시간
      const G = mkGas(Array.from({ length: n }, (_, i) => { const r = row(i); r[7] = K2; r[9] = o.ac(i); if (o.own && o.own(i)) r[8] = 1; if (o.own && o.ac(i) === o.ac(0)) r[9] = 'h' + crypto.createHash('sha256').update('push|OWN').digest('hex').slice(0, 24); if (o.fcm && o.app(i)) r[1] = "'" + M.APP_PUSH + 'tok_' + i + ':' + 'x'.repeat(60); return r; }), 'off' in o ? { props: { APP_PUSH_ON: o.off } } : {}), kv0 = o.own && (G.admin = ['OWN']), kv = new Map(), cnt = {}; if (o.fcm) M.fcmReset(); let web = 0, al = null, t = at(o.from || '08:50:00'), k = 0, req = 0, maxReq = 0, alarms = 0, late = 0, mg = 0; const cron = (o.cron || []).map(at);
      const D0 = Date.now, F0 = globalThis.fetch, L0 = console.log, st = { get: async x => Array.isArray(x) ? new Map() : kv.get(x), put: async (x, v) => { kv.set(x, v); }, delete: async x => kv.delete(x), getAlarm: async () => al, setAlarm: async v => { al = v; } };
      const L = new Ledger({ storage: st, blockConcurrencyWhile: f => f() }, Object.assign({}, env, { VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: jw.d }, o.fcm ? { FCM_SA_JSON: SA() } : {}));
      Date.now = () => t; globalThis.fetch = async (u, x) => { req++; u = String(u); if (/daily-msg/.test(u)) { mg++; if (o.msg && o.msg(mg)) throw Error('net'); return new Response(JSON.stringify(o.dy ? o.dy(k) : dy)); }
        if (u === env.GAS_URL) { req++; G.now = t; if (o.down && o.down(t)) { t += 40000; k++; throw Error('timeout'); } t += o.ms || 1000; const b = JSON.parse(x.body), r = G.post(b); if (o.lose(b, ++k, G)) throw Error('timeout'); return new Response(JSON.stringify(r)); }
        if (o.fcm && /oauth2/.test(u)) return new Response(JSON.stringify({ access_token: 'A', expires_in: 3599 }));
        if (o.fcm && /fcm\.googleapis\.com\/v1/.test(u)) { const i = +/tok_(\d+)/.exec(JSON.parse(x.body).message.token)[1], c = o.fcm(t, i); if (c === 200) cnt[i] = (cnt[i] || 0) + 1; if (t >= at('09:00:00')) late++; return new Response('{}', { status: c }); }
        web++; const i = +/(\d+)$/.exec(u)[1]; cnt[i] = (cnt[i] || 0) + 1; if (t >= at('09:00:00')) late++; return { status: 201 }; };
      try { console.log = () => {}; await L.dailyArm(); while ((al !== null || cron.length) && alarms < 90) { if (cron.length && (al === null || cron[0] <= Math.max(t, al))) { t = Math.max(t, cron.shift()); await L.dailyArm(); continue; } t = Math.max(t, al); al = null; req = 0; alarms++; await L.alarm(); maxReq = Math.max(maxReq, req); } } finally { Date.now = D0; globalThis.fetch = F0; console.log = L0; }
      if (o.fcm) M.fcmReset();
      return { G, dev: Object.keys(cnt).length, max: Math.max(0, ...Object.values(cnt)), late, maxReq, alarms, cnt, end: !kv.has('daily'), web, fail: kv.get('dailyFail') };
    };
    const good = (r, n) => r.dev === n && r.max === 1 && r.late === 0 && r.maxReq <= 50 && r.end && r.G.st('claimed') === 0 && r.G.st('accepted') === n, show = r => [r.dev, r.max, r.late, r.maxReq, r.alarms, r.G.dyc().map(x => x[3])];
    const chg = (G, ids, v) => ids.forEach(i => { G.sheets['알림신청'].rows[i][9] = v(i); });
    /* ⑬ 앱 알림 스위치(APP_PUSH_ON)가 꺼져 있으면(기본) 앱 기기에는 한 번도 부르지 않고 웹은 그대로. 고장이 아니므로 기다리거나 장애로 남기지 않음 */
    for (const v of ['0', '', undefined]) { const ac = i => i < 20 ? A(Math.floor(i / 2)) : '', r = await doRun(30, { ac, app: i => i % 2 === 1, fcm: () => 200, lose: () => false, off: v === undefined ? null : v });
      check(`⑬ 스위치 ${v === undefined ? '없음' : "'" + v + "'"}: 앱 호출 0 · 같은 계정은 웹 한 대 · 웹 15대 한 번씩 · 장애 기록 없음`, r.dev === 15 && Object.keys(r.cnt).every(i => i % 2 === 0) && r.max === 1 && r.end && !r.fail && r.alarms <= 3 && r.G.st('accepted') === 15, [show(r).slice(0, 5), r.fail]); }
    /* FCM 이 고장 나 쉬는 중에 스위치를 끔: 고장이 아니라 꺼짐 — 재시도 알람·장애 기록 없음(ChatGPT #998 1/1) */
    for (const from of ['08:50:00', '08:58:30']) { const r = await doRun(30, { ac: A, from, app: i => i % 2 === 1, lose: (b, k, G) => { if (k === 2) G.props.APP_PUSH_ON = '0'; return false; }, fcm: () => 403 });
      check(`⑬ ${from} 고장 중 스위치를 끔 → 웹 15대만 · 재시도·장애 기록 없음`, r.dev === 15 && r.max === 1 && r.end && !r.fail && r.alarms <= 4 && r.G.st('claimed') === 0, [show(r).slice(0, 5), r.fail]); }
    for (const sec of [1, 30]) { M.fcmReset(); const e2 = Object.assign({}, env, { FCM_SA_JSON: SA() }), G = mkGas(Array.from({ length: 2 }, (_, i) => { const r = row(i); r[1] = "'" + M.APP_PUSH + 'tok_' + i + ':' + 'x'.repeat(60); return r; }));
      const go = t => { G.now = t; return M.dailyMorning(e2, t, { dy, gas: G.gas, clock: () => 0, fetch: async u => new Response(JSON.stringify(/oauth2/.test(u) ? { access_token: 'A', expires_in: 3599 } : {}), { status: /oauth2/.test(u) ? 200 : 403 }) }); };
      const a = await go(T0); G.props.APP_PUSH_ON = '0'; const z = await go(T0 + sec * 1000); M.fcmReset();
      check(`⑬ 쉬는 중(${sec}초 뒤) 이어진 실행: 켜져 있을 때는 기다리고, 끄면 기다리지 않음(꺼짐 2대로만 셈)`, a.wait === 2 && z.wait === undefined && z.appOff === 2, [a, z]); }
    /* ⑫ 앱 발송 설정이 잠시 고장(ChatGPT #998 12/30 21:42): 08:50 마지막 예약 실행 뒤 풀려도 마감 전에 모두 한 번씩, 웹은 기다리지 않음 */
    for (const code of [401, 403, 404]) for (const [nm, app] of [['앱 30대', () => true], ['앱 15대 · 웹 15대', i => i % 2 === 0]]) for (const [dn, sec] of [['1분', 60], ['3분', 180], ['7분', 420]]) {
      const r = await doRun(30, { ac: A, app, fcm: t => t < at('08:50:00') + sec * 1000 ? code : 200, lose: () => false }); check(`⑫ ${code} ${dn} 뒤 복구 · ${nm} — 모두 한 번씩`, good(r, 30) && !r.fail, [show(r).slice(0, 5), r.fail]); }
    for (const [nm, app, w] of [['앱 30대', () => true, 0], ['앱 15대 · 웹 15대', i => i % 2 === 0, 15]]) { const r = await doRun(30, { ac: A, app, fcm: () => 403, lose: () => false });
      check(`⑫ 끝까지 고장 · ${nm} — 웹은 모두 받고 앱은 못 보낸 대수가 장애로 남음 · 09시 뒤 0`, r.dev === w && r.late === 0 && r.maxReq <= 50 && r.end && r.G.st('claimed') === 0 && r.G.st('rejected') + r.G.st('failed') === 0 && r.fail && r.fail.why === 'app_rest' && r.fail.total === 30 - w, [show(r).slice(0, 5), r.fail]); }
    for (const [nm, f, rec] of [['정상', () => 200, 1], ['1분 고장 뒤 복구', t => t < at('08:51:00') ? 403 : 200, 1], ['끝까지 고장', () => 403, 0]]) {   // ChatGPT #998 12/30 22:00 — 앱을 명단에서 먼저 빼면 대표 계정 보호가 풀림
      let r = await doRun(3, { ac: i => A(i === 2 ? 9 : 1), own: i => i === 0, app: i => i !== 1, fcm: f, lose: () => false });
      check(`⑫ ${nm}: 대표 앱·같은 계정 웹에는 공용 원고 0 · 일반 앱만`, !r.cnt[0] && !r.cnt[1] && (r.cnt[2] || 0) === rec && (rec ? !r.fail : r.fail && r.fail.total === 1), [r.cnt, r.fail]);
      r = await doRun(3, { ac: i => A(i === 2 ? 9 : 1), app: i => i !== 1, fcm: f, lose: () => false });
      check(`⑫ ${nm}: 같은 계정 앱·웹은 한 대만 · 못 보낸 수는 사람 기준`, (r.cnt[0] || 0) + (r.cnt[1] || 0) === 1 && (r.cnt[2] || 0) === rec && (rec ? !r.fail : r.fail && r.fail.total === 1), [r.cnt, r.fail]);
      r = await doRun(2, { ac: i => A(i), app: () => true, fcm: f, lose: () => false, own: i => i === 0 }); check(`⑫ ${nm}: 대표 앱은 못 보낸 수에도 넣지 않음`, !r.cnt[0] && (r.cnt[1] || 0) === rec && (rec ? !r.fail : r.fail && r.fail.total === 1), [r.cnt, r.fail]); }
    { const r = await doRun(30, { ac: A, from: '08:30:00', cron: ['08:40:00', '08:50:00'], app: () => true, fcm: t => t < at('08:41:30') ? 403 : 200, lose: (b, k) => k === 2 || k === 9 }); check('⑫ 고장 중 10분 예약 실행이 겹치고 서버 답도 유실 — 모두 한 번씩', good(r, 30), show(r).slice(0, 5)); }
    for (const [nm, a0, a1] of [['다른 계정으로', A, i => A(100 + i)], ['로그인', () => '', A], ['로그아웃', A, () => '']]) for (const n of [1, 6]) {
      const r = await doRun(n, { ac: a0, lose: (b, k, G) => k === 1 && (chg(G, [0, 1, 2, 3, 4].filter(i => i < n), a1), true) });
      check(`⑪ 08:50 답 유실 사이 ${nm} · ${n}대 — 모두 한 번씩`, good(r, n), show(r)); }
    { const r = await doRun(6, { ac: A, lose: (b, k, G) => k === 1 && (chg(G, [0, 1], i => A(100 + i)), true) }); check('⑪ 5대 가운데 2대만 바뀜 — 6대 모두 한 번씩', good(r, 6), show(r)); }
    { const r = await doRun(5, { ac: A, lose: (b, k, G) => k === 1 && (chg(G, [0, 1], i => A(100 + i)), true) }); check('⑪ 마지막 묶음에서 2대만 바뀜 — 놓아준 2대도 이어서', good(r, 5), show(r)); }
    { const r = await doRun(11, { ac: A, lose: (b, k, G) => k === 2 && (chg(G, [5, 6, 7, 8, 9], i => A(100 + i)), true) }); check('⑪ 이어 잡는 도중(결과 기록의 답) 유실 — 11대 모두 한 번씩', good(r, 11), show(r)); }
    { const r = await doRun(11, { ac: A, lose: (b, k, G) => k === 2 ? (chg(G, [5, 6, 7, 8, 9], i => A(100 + i)), true) : k === 3 }); check('⑪ 놓아준 답까지 유실돼도 11대 모두 한 번씩', good(r, 11), show(r)); }
    { const r = await doRun(1, { ac: A, lose: (b, k, G) => b.action === 'pushDailyTargets' && k % 2 === 1 && k < 11 && (chg(G, [0], () => A(100 + k)), true) }); check('⑪ 다시 잡을 때마다 또 바뀌어도 다음 알람이 이어 감', good(r, 1) && r.alarms > 1, show(r)); }
    { const r = await doRun(2, { ac: () => A(1), lose: (b, k, G) => k === 1 && (chg(G, [0, 1], () => A(2)), true) }); check('⑪ 같은 계정 두 대가 함께 바뀌어도 한 대에만', r.dev === 1 && r.max === 1 && r.end, show(r)); }
    for (const n of [1, 6]) for (const ch of [1, 0]) for (const m of [2, 3, 4, 7]) {   // ChatGPT 12/30 00:04 — 첫 명단 답이 잇달아 유실
      const r = await doRun(n, { ac: A, lose: (b, k, G) => k <= m && (k === 1 && ch && chg(G, [0, 1, 2, 3, 4].filter(i => i < n), i => A(100 + i)), true) }); check(`⑪ 첫 명단 답이 ${m}번 잇달아 유실 · ${n}대 · 계정 ${ch ? '바뀜' : '그대로'} — 모두 한 번씩`, good(r, n), show(r)); }
    { const r = await doRun(6, { ac: A, msg: n => n <= 2, lose: () => false }); check('⑪ 원고를 받지 못해도(연결 문제) 조금 뒤 다시', good(r, 6), show(r)); }
    { const r = await doRun(11, { ac: A, lose: (b, k) => k >= 2 && k <= 4 }); check('⑪ 결과 기록 답이 세 번 유실 — 11대 모두 한 번씩, 이어 잡은 5대도 빠지지 않음', good(r, 11), show(r)); }
    { let n = 0; const r = await doRun(11, { ac: A, lose: (b, k, G) => { if (b.action === 'pushDailyLedger' && n < 3) { n++; if (n === 1) chg(G, [5, 6, 7], i => A(100 + i)); return true; } return false; } }); check('⑪ 결과 기록 답 유실 + 이어 잡은 기기 계정 바뀜', good(r, 11), show(r)); }
    { const r = await doRun(6, { ac: A, from: '08:40:00', down: t => t >= at('08:40:00') + 900 && t < at('08:52:00'), cron: ['08:50:00'], lose: (b, k) => k === 1 }); check('⑪ 서버가 12분 끊겨도(그사이 10분 예약 실행이 새로 맡겨도) 잡아 둔 기기까지 09시 전에 한 번씩', good(r, 6), show(r)); }
    { const r = await doRun(6, { ac: A, down: () => true, lose: () => false }); check('⑪ 끝까지 끊기면 09시에 멈춤(보냄 0 · 알람 끝)', r.dev === 0 && r.late === 0 && r.alarms <= 22, show(r)); }
    for (const n of [1, 6, 11]) for (const m of [2, 4, 5, 6, 7]) for (const ch of [0, 1]) {   // ChatGPT 12/30 00:13 — 답을 못 받은 사이 원고가 새 판으로(두 번까지)
      const v = [dy, mk(2), mk(3)], r = await doRun(n, { ac: A, dy: k => v[k >= 5 ? 2 : k >= 2 ? 1 : 0], lose: (b, k, G) => k <= m && (k === 1 && ch && chg(G, [0, 1], i => (i < n ? A(100 + i) : '')), true) });
      check(`⑪ 답 ${m}번 유실 사이 원고 교체 · ${n}대 · 계정 ${ch ? '바뀜' : '그대로'} — 새 원고로 모두 한 번씩`, good(r, n), show(r)); }
    for (const n of [1, 6, 11]) for (const [nm, seq, st] of [['v1→v5(번마다 2회)', [1, 2, 3, 4, 5], 2], ['v1→v9(번마다 2회)', [1, 2, 3, 4, 5, 6, 7, 8, 9], 2], ['v1→v7(번마다 1회)', [1, 2, 3, 4, 5, 6, 7], 1], ['v1→v2→v1 되돌림', [1, 2, 1], 2], ['v1→v2→v1→v2', [1, 2, 1, 2], 2], ['v1→v2→v1→v3', [1, 2, 1, 3], 4]]) {   // ChatGPT 12/30 00:26 — 원고가 여러 번 바뀜(판 수 제한 없음)
      const v = seq.map(mk), r = await doRun(n, { ac: A, dy: k => v[Math.min(v.length - 1, Math.floor(k / st))], lose: (b, k) => k <= st * (v.length - 1) });
      check(`⑪ 답 유실 사이 원고 ${nm} · ${n}대 — 모두 한 번씩`, good(r, n), show(r)); }
    for (const n of [1, 6, 11]) for (const [nm, V] of [['v1 A→v2 B→v3 B(본문 같은 새 판)', [[1, 'A'], [2, 'B'], [3, 'B']]], ['v1 A→v2 A', [[1, 'A'], [2, 'A']]], ['A→B→B→A', [[1, 'A'], [2, 'B'], [3, 'B'], [4, 'A']]], ['번호 같고 본문만 바뀜', [[1, 'A'], [1, 'B'], [1, 'C']]]]) for (const st of [2, 4]) {   // ChatGPT 12/30 00:37
      const v = V.map(([i, b]) => { const d = { id: 'daily-20261229-v' + i, day: DAY, text: '좋은 아침이에요! 12월 29일 화요일 아침 소식 본문 ' + b + '예요.\n\n서울 매매 소식이 이어져요. 본문이 충분히 길어요.' }; d.sha256 = sha(d.text); return d; });
      const r = await doRun(n, { ac: A, dy: k => v[Math.min(v.length - 1, Math.floor(k / st))], lose: (b, k) => k <= st * (v.length - 1) }); check(`⑪ 답 유실 사이 원고 ${nm} · ${n}대 · ${st}회 — 모두 한 번씩`, good(r, n), show(r)); }
    for (const n of [1, 6, 11]) for (const c of [11, 12, 13, 16, 19]) {   // ChatGPT 12/30 00:47 — 합계 12줄 경계
      const v = Array.from({ length: c + 1 }, (_, i) => mk(i + 1)), r = await doRun(n, { ac: A, dy: k => v[Math.min(c, Math.floor(k / 2))], lose: (b, k) => k <= 2 * c });
      check(`⑪ 원고 ${c}번 교체 · ${n}대 — 모두 한 번씩 · 기록까지`, good(r, n) && r.G.led().length <= 12 && r.G.props.PUSH_DAILY_LEDGER.length < 8800, show(r)); }
    { const v = Array.from({ length: 15 }, (_, i) => mk(i + 1)), r = await doRun(6, { ac: A, dy: k => v[Math.min(14, Math.floor(k / 2))], lose: (b, k) => k <= 28 }), G = r.G, st = JSON.stringify(G.dyc()), P = x => G.post(Object.assign({ action: 'pushDailyTargets', proto: 2, mid: v[14].id, msha: v[14].sha256, day: DAY, request: 'aaaaaaaa-' + x, limit: 5 }));
      check('⑪ 옛 판을 묶은 뒤에도 정상 확인', P('dddddddd').ok === true);
      const rows = G.sheets['공용발송기록'].rows, i0 = rows.findIndex(z => z[3] === 'released'); const z0 = rows[i0]; rows.splice(i0, 1); check('⑪ 묶은 옛 판의 줄이 하나라도 사라지면 멈춤', P('eeeeeeee').err === 'claims_lost'); rows.splice(i0, 0, z0);
      z0[3] = 'accepted'; check('⑪ 묶은 옛 판의 상태가 바뀌어도 멈춤', P('ffffffff').err === 'claims_lost'); z0[3] = 'released'; check('⑪ 되돌리면 정상', JSON.stringify(G.dyc()) === st && P('gggggggg').ok === true); }
    { const G = mkGas([row(0)]), old = Array.from({ length: 11 }, (_, i) => ({ at: 1, day: '2026-12-' + (10 + i), mid: 'daily-202612' + (10 + i) + '-v1', msha: 'a'.repeat(64), status: 'accepted', via: 'cf', p: 2, n: 1, okN: 1, dg: ['x'] })); G.props.PUSH_DAILY_LEDGER = JSON.stringify(old); const F = mkPush(); await run(G, F); check('⑪ 지난 날 기록 11줄은 그대로 두고 오늘 줄 추가', G.led().length === 12 && G.led()[0].day === '2026-12-10' && F.total === 1, G.led().length); }
    { const v = [dy, mk(2)]; const r = await doRun(11, { ac: A, dy: k => v[k >= 4 ? 1 : 0], lose: (b, k) => k >= 2 && k <= 4 }); check('⑪ 보낸 5대의 결과 저장이 유실되고 원고가 바뀜 — 11대 모두 한 번씩(이미 보낸 기기에는 새 원고도 안 보냄)', r.dev === 11 && r.max === 1 && r.end, show(r)); }
    { const v = [dy, mk(2)]; const r = await doRun(11, { ac: A, down: t => t >= at('08:50:00') + 1900 && t < at('08:53:00'), dy: k => v[k >= 3 ? 1 : 0], lose: () => false }); check('⑪ 보낸 결과가 끝내 저장되지 않고 원고가 바뀌어도 이미 보낸 기기에는 다시 안 보냄', r.max === 1 && r.dev === 11 && r.end, show(r)); }
    { const G = mkGas([row(0, { 9: A(0) })]), P = (x) => G.post(Object.assign({ proto: 2, mid: dy.id, msha: dy.sha256, day: DAY }, x)), rq = 'aaaaaaaa-bbbbbbbb'; P({ action: 'pushDailyTargets', request: rq, limit: 5 }); G.sheets['알림신청'].rows[0][9] = A(9); P({ action: 'pushDailyTargets', request: rq, limit: 5 });
      P({ action: 'pushDailyLedger', request: rq, res: [[hex(0), 'ok']] }); const x = P({ action: 'pushDailyTargets', request: 'aaaaaaaa-cccccccc', limit: 5 }); check('⑪ 늦게 처리된 앞 요청이 놓아줬어도 보낸 결과가 오면 다시 고르지 않음', G.st('accepted') === 1 && x.items.length === 0, [G.dyc(), x]); }
    { const r = await doRun(1, { ac: A, from: '08:59:58', ms: 3000, lose: (b, k, G) => k === 1 && (chg(G, [0], i => A(9)), true) }); check('⑪ 그사이 09시가 되면 보내지 않음(서버가 명단을 거절 — 잡아 둔 줄은 보냄으로 바뀌지 않고 그대로)', r.dev === 0 && r.end && r.G.st('accepted') === 0 && r.G.st('claimed') === 1, show(r)); }
    { const r = await doRun(1, { ac: A, lose: (b, k, G) => k === 1 && (G.sheets['알림신청'].rows[0][2] = 0, true) }); check('⑪ 그사이 아침을 끄면 다시 잡지 않고 끝', r.dev === 0 && r.end && r.alarms === 1, show(r)); }
  }

  /* ⑨ 응답 나누기 · 실제 sendOne 으로 나가기 전 실패 */
  const c = x => M.dailyClass(x);
  check('⑨ 접수·만료·거절·불명 나누기', c(OK) === 'ok' && c({ ok: false, gone: true, code: 410 }) === 'gone' && c({ ok: false, code: 404 }) === 'gone' && c(REJ) === 'rej' && [400, 401, 403, 413, 499, 'host'].every(k => c({ ok: false, code: k }) === 'bad') && [408, 500, 502, 503, 504, 599, 600, 204, 302, 'err', undefined].every(k => c({ ok: false, code: k }) === 'unk') && c(null) === 'unk');
  { const G = mkGas(rowsN(1)); let hit = 0; const r = await M.dailyMorning(env, T0, { dy, gas: G.gas, clock: () => 0, fetch: async () => { hit++; } });
    check('⑨ 키가 잘못돼 요청이 나가지도 않은 기기는 불명이 아니라 거절', r.rej === 1 && r.unk === 0 && hit === 0, r); }
  check('⑨ index.js 예약 실행이 알람에 맡김', /dailyArm: \(\) => env\.LEDGER\.get\(env\.LEDGER\.idFromName\('daily-send'\)/.test(fs.readFileSync(path.join(ROOT, 'worker', 'src', 'index.js'), 'utf8')));

  console.log(`공용 아침 비서톡 안전 발송(#341): ${pass}개 통과, ${fail}개 실패`); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('시험 오류', e && e.stack); process.exit(1); });
