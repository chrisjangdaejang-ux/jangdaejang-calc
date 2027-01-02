/* 알림 기록 '저장했다'는 답이 참말인지 — 실행: node tools/push-save-test.js (#1074 8298996480)
   실제 서버 전체(gs-harness)에서 알림 요청마다 쓰기(속성·시트 줄·시트 칸·저장 끝내기)를 모두 세고, 그 쓰기를 '하나씩' 실패시킴(쓰기 전에 실패 / 쓰고 나서 실패).
   ① 어느 쓰기가 실패해도 ok:true 라고 답하지 않음 ② 휴대폰이 다시 보내면 처음부터 잘된 것과 똑같이 남음(빠짐·겹침 0) ③ 이미 있음·대상 아님은 ok:true(다시 보내지 않음)
   ④ 휴대폰 보고는 보고 줄 한 곳에만 씀(다른 칸을 만들면 걸림) ⑤ 자정을 넘겨 다시 와도 원래 날에 같은 줄 ⑥ 기록 장애는 날짜마다 따로, 표식을 못 적어도 그날 둘째 0 ⑦ 화면·알림 일꾼의 대기 줄. 실제 발송·네트워크 0 */
'use strict';
const crypto = require('crypto'), MK = require('./gs-harness'), sha = s => crypto.createHash('sha256').update(String(s)).digest('hex');
let pass = 0, fail = 0; const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, JSON.stringify(got === undefined ? '' : got).slice(0, 900)); } };
const DAY = '2027-01-03', at = s => Date.parse(DAY + 'T' + s + '+09:00'), TOK = 'T'.repeat(32), OW = 'https://fcm.googleapis.com/fcm/send/own', O2 = OW + '2', GU = 'https://fcm.googleapis.com/fcm/send/guest', id = e => sha(e).slice(0, 32);
const OM = { mid: 'owner-20270103-v1', msha: sha('대표 원고') }, DY = { mid: 'daily-20270103-v1', msha: sha('공용 원고') }, SES = 'S'.repeat(64), REQ = 'ab'.repeat(8), T5 = at('08:31:00');
const KEY = () => { const e = crypto.createECDH('prime256v1'); e.generateKeys(); return { p: e.getPublicKey().toString('base64url'), a: crypto.randomBytes(16).toString('base64url') }; }, KS = { [OW]: KEY(), [O2]: KEY(), [GU]: KEY() };
/* '저장했다'고 답하는 대상이 아닌 것: 운영 기록(로그)·장애 표시·운영 메일 표시·지난 줄을 오늘 지웠다는 표시(실패하면 다음에 또 지움). 이 넷 말고는 예외 없음 */
const LOG = ['OWNER_SEND_LOG', 'PUSH_LOST', 'BRIEF_OPS', 'PUSH_DYC_TRIM'];
function env(pre) {
  const E = MK({ now: DAY + 'T07:00:00+09:00' }); Object.assign(E.props, { PUSH_TOKEN: TOK, PUSH_OPEN: '1', BRIEF_ADMIN_IDS: '["ADMIN"]', PUSH_TEST_ENABLED: '1', PUSH_TEST_DEVICE_ID: id(OW), PUSH_SECOND: 'all', ORDER_SALT: 'x' });
  const su = E.ctx.sessionUser; E.ctx.sessionUser = s => { if (s === SES) return { k: 'ADMIN' }; return su(s); };
  E.q = b => E.post(Object.assign({ tok: TOK }, b)); const ADM = E.ctx.hashOf('push|ADMIN').slice(0, 25);
  for (const e of [OW, O2, GU]) { const r = E.post({ action: 'pushSub', e, k: KS[e], m: 1, pv: 1, dg: 'cr120|app' }); if (!r.ok) throw Error('준비 ' + JSON.stringify(r)); }
  E.sheets['알림신청'].rows.slice(1).forEach((r, i) => { if (i < 2) r[9] = ADM; if (!i) r[8] = 1; r[4] = '2026-12-20'; });
  const must = r => { if (!r.ok) throw Error('준비 ' + JSON.stringify(r)); return r; };
  E.now = at('08:30:04'); if (pre !== 'none') { const c = must(E.q({ action: 'pushOmLedger', claim: true, ...OM, day: DAY })); must(E.q({ action: 'pushOmLedger', request: c.request, ...OM, day: DAY, n: 1, okN: 1, to: [id(OW)] }));
    const t = must(E.q({ action: 'pushDailyTargets', proto: 2, ...DY, day: DAY, request: 'aaaaaaaa-bbbbbbbb', limit: 9 })); if (t.items.length !== 1) throw Error('준비 공용 ' + JSON.stringify(t)); must(E.q({ action: 'pushDailyLedger', proto: 2, ...DY, day: DAY, request: 'aaaaaaaa-bbbbbbbb', res: [[id(GU), 'ok']] })); }
  E.now = at('08:32:00'); return E;
}
/** 쓰기를 세고, n 번째를 실패시킴. when 0 쓰기 전 · 1 쓰고 나서. names 에 무엇을 썼는지 */
function tap(E, n, when) {
  const S = { n: 0, names: [], hit: '' }, go = (nm, f) => { S.n++; S.names.push(nm); if (S.n !== n) return f(); if (when) f(); S.hit = nm; throw Error('일시 오류'); };
  const P0 = E.ctx.PropertiesService, b0 = E.ctx.SpreadsheetApp, wrap = (sh, nm) => new Proxy(sh, { get: (t, k) => k === 'appendRow' ? x => go(nm + ' 줄', () => t.appendRow(x)) : k === 'deleteRow' ? x => go(nm + ' 삭제', () => t.deleteRow(x)) : k === 'getRange' ? (...a) => { const r = t.getRange(...a); return new Proxy(r, { get: (q, m) => m === 'setValue' || m === 'setValues' ? v => go(nm + ' 칸', () => q[m](v)) : q[m] }); } : t[k] });
  const book = b0.getActive(), bk = new Proxy(book, { get: (t, k) => k === 'getSheetByName' ? n2 => { const s = t.getSheetByName(n2); return s && wrap(s, n2); } : k === 'insertSheet' ? n2 => wrap(t.insertSheet(n2), n2) : t[k] });
  E.ctx.PropertiesService = { getScriptProperties: () => { const p = P0.getScriptProperties(); return Object.assign({}, p, { setProperty: (k, v) => LOG.includes(k) ? p.setProperty(k, v) : go('속성 ' + k, () => p.setProperty(k, v)) }); } };
  E.ctx.SpreadsheetApp = Object.assign({}, b0, { getActive: () => bk, openById: () => bk, flush: () => go('저장 끝내기', () => {}) });
  S.off = () => { E.ctx.PropertiesService = P0; E.ctx.SpreadsheetApp = b0; }; return S;
}
const state = E => { const p = Object.assign({}, E.props); LOG.forEach(k => delete p[k]); return JSON.stringify([Object.keys(p).sort().map(k => [k, p[k]]), Object.fromEntries(['알림신청', '아침도착기록', '아침둘째기록', '공용발송기록'].map(n => [n, E.sheets[n] ? E.sheets[n].rows.map(r => Array.from(r, v => v === undefined ? '' : v)) : 0]))]); };
const A = b => E => E.post(Object.assign({ action: 'pushAck' }, b)), own = { id: id(OW) }, gu = { id: id(GU) };
const omt = E => { E.props.OM_TEST = JSON.stringify({ day: DAY, n: 1, req: T5, taken: T5 + 1, done: T5 + 2, toId: id(OW), r: {} }); };
/* [이름, 요청, 준비, 다시 보내면 똑같이 남는가(휴대폰 보고)] */
const JOBS = [
  ['대표 도착 rx', A({ t: 'rx', k: 'om', q: 'a', dl: 1, mid: OM.mid, ...own }), 0, 1], ['대표 표시 shown', A({ t: 'om', ...OM, ...own }), 0, 1], ['대표 누름 clk', A({ t: 'clk', k: 'om', mid: OM.mid, ...own }), 0, 1],
  ['공용 도착 rx', A({ t: 'rx', k: 'dy', mid: DY.mid, ...gu }), 0, 1], ['공용 표시 shown', A({ t: 'dy', ...DY, ...gu }), 0, 1], ['공용 누름 clk', A({ t: 'clk', k: 'dy', mid: DY.mid, ...gu }), 0, 1],
  ['시험 알림 도착', A({ t: 'rx', k: 'omt', ...own }), omt, 1], ['시험 알림 수신', A({ t: 'omt', req: T5, ...own }), omt, 1], ['시험 알림 누름', A({ t: 'clk', k: 'omt', ...own }), omt, 1],
  ['대표 열람(기기)', E => E.post({ action: 'pushTestShown', ...own, ...OM }), 0, 1], ['대표 열람(로그인 화면)', E => E.post({ action: 'pushTestShown', pv: 1, s: SES, ...OM }), 0, 1],
  ['앱 열림', E => E.post({ action: 'pushOpen', ...gu }), 0, 1], ['단계 집계', E => E.post({ action: 'pushStep', w: 'ios', s: 'add' }), 0, 2],
  ['대표 첫째 잡기', E => E.q({ action: 'pushOmLedger', claim: true, ...OM, day: DAY }), 'none', 0], ['대표 첫째 결과', E => E.q({ action: 'pushOmLedger', request: E.req, ...OM, day: DAY, n: 1, okN: 1, to: [id(OW)] }), E => { E.props.PUSH_TEST_LEDGER = '[]'; E.req = E.q({ action: 'pushOmLedger', claim: true, ...OM, day: DAY }).request; }, 0],
  ['예비 길 잡기', E => E.q({ action: 'pushTestClaim', request: '9-1', sha: 'a'.repeat(40), at: E.now, ...OM, mday: DAY }), 'none', 0], ['예비 길 결과', E => E.q({ action: 'pushTestDone', request: '9-1', sha: 'a'.repeat(40), status: 'accepted' }), E => { E.props.PUSH_TEST_LEDGER = '[]'; E.q({ action: 'pushTestClaim', request: '9-1', sha: 'a'.repeat(40), at: E.now, ...OM, mday: DAY }); }, 0],
  ['공용 잡기', E => E.q({ action: 'pushDailyTargets', proto: 2, ...DY, day: DAY, request: 'aaaaaaaa-bbbbbbbb', limit: 9 }), 'none', 0], ['공용 결과', E => E.q({ action: 'pushDailyLedger', proto: 2, ...DY, day: DAY, request: 'aaaaaaaa-bbbbbbbb', res: [[id(GU), 'ok']] }), E => { delete E.sheets['공용발송기록']; E.props.PUSH_DAILY_LEDGER = '[]'; const r = E.q({ action: 'pushDailyTargets', proto: 2, ...DY, day: DAY, request: 'aaaaaaaa-bbbbbbbb', limit: 9 }); if (r.items.length !== 1) throw Error('준비 공용 ' + JSON.stringify(r)); }, 0],
  ['둘째 길 잡기', E => E.q({ action: 'pushSecond', step: 'claim', req: REQ, day: DAY, om: OM, dy: DY }), E => { E.now = at('08:45:00'); }, 1], ['둘째 길 결과', E => E.q({ action: 'pushSecond', step: 'done', req: REQ, res: [[id(O2), 'accepted'], [id(GU), 'accepted']] }), E => { E.now = at('08:45:00'); const r = E.q({ action: 'pushSecond', step: 'claim', req: REQ, day: DAY, om: OM, dy: DY }); if (r.items.length !== 2) throw Error('준비 둘째 ' + JSON.stringify(r)); }, 1],
  ['확인 없는 날', E => E.q({ action: 'pushSecond', step: 'sum' }), E => { A({ t: 'rx', k: 'dy', mid: DY.mid, ...gu })(E); E.now = at('10:20:00'); }, 1]
];
let writes = 0; const seen = {};
for (const [nm, run, pre, again] of JOBS) {
  const start = () => { const E = env(pre === 'none' ? 'none' : ''); if (typeof pre === 'function') pre(E); return E; };
  const E0 = start(), T0 = tap(E0, 0), r0 = run(E0); T0.off(); const want = state(E0), N = T0.n; writes += N; seen[nm] = T0.names;
  check(nm + ': 정상이면 ok:true · 쓰기가 있음', r0.ok === true && N > 0, [r0, T0.names]);
  if (again === 1) { const r = run(E0); check(nm + ': 이미 있음 → ok:true · 그대로', r.ok === true && state(E0) === want, [r]); }
  for (let n = 1; n <= N; n++) for (const when of [0, 1]) {
    const E = start(), T = tap(E, n, when); let r; try { r = run(E); } catch (e) { r = { thrown: String(e) }; } T.off();
    check(nm + ' · ' + T.hit + (when ? ' 쓰고 나서' : ' 쓰기 전') + ' 실패 → ok:true 라고 하지 않음', r && r.ok === false, [r, n, T.names]);
    if (!again || again === 2 && when) continue;   // 단계 숫자는 누구 것인지 모르는 건수라, 쓰고 나서 답만 실패하면 한 번 더 셀 수 있음(다시 보내지도 않음)
    const r2 = run(E); check(nm + ' · ' + T.hit + (when ? ' 쓰고 나서' : ' 쓰기 전') + ' 실패 → 다시 오면 처음부터 잘된 것과 똑같음', r2.ok === true && state(E) === want, [r2, state(E), want]);
  }
}
/* 대상 아님은 다시 보내지 않게 ok:true · 기록 0 */
{ const E = env(), b = state(E); for (const [nm, f] of [['모르는 기기', A({ t: 'rx', k: 'om', mid: OM.mid, id: 'f'.repeat(32) })], ['받지 않은 기기의 열람', E1 => E1.post({ action: 'pushTestShown', ...gu, ...OM })], ['로그인 없는 화면', E1 => E1.post({ action: 'pushTestShown', pv: 1, ...OM })]]) { const r = f(E); check('대상 아님(' + nm + ') → ok:true · 저장 0', r.ok === true && !r.saved && state(E) === b, r); } }
/* ④ 휴대폰 보고의 쓰기는 보고 줄(과 그 시트의 제목)뿐 */
for (const nm of Object.keys(seen).filter(x => /^(대표|공용|시험 알림) (도착|표시|누름|열람|수신)|^시험 알림|^대표 열람/.test(x))) check(nm + ': 보고 줄 한 곳에만 씀', seen[nm].every(w => /^아침도착기록|^저장 끝내기$/.test(w)) && seen[nm].filter(w => w === '아침도착기록 줄').length === 1, seen[nm]);
/* 시트·속성 하나를 막음 */
const sheetBrk = (E, name, on) => { const sh = E.sheets[name] || E.ctx.uSheet(name, ['날짜', '기기번호', '종류', '시각', '방법', '원고']); if (on) { sh.ok0 = sh.appendRow; sh.appendRow = () => { throw Error('일시 오류'); }; } else sh.appendRow = sh.ok0; };
const brk = (E, k, f) => { const P0 = E.ctx.PropertiesService; E.ctx.PropertiesService = { getScriptProperties: () => { const p = P0.getScriptProperties(); return Object.assign({}, p, { setProperty: (x, v) => { if (x === k) throw Error('일시 오류'); return p.setProperty(x, v); } }); } }; const r = f(); E.ctx.PropertiesService = P0; return r; }, K = E => JSON.parse(E.props.BRIEF_OPS || '{}').k || [], lines = E => (E.sheets['아침도착기록'] || { rows: [[]] }).rows.slice(1);
const claim = E => E.q({ action: 'pushSecond', step: 'claim', req: REQ, day: DAY, om: OM, dy: DY }), sum = E => E.q({ action: 'pushSecond', step: 'sum' }), LED = E => E.q({ action: 'pushTestStatus' }).ledger[0];
/* ⑤ 어느 보고든 저장이 실패하고 자정을 넘겨 다시 와도, 제때 저장된 것과 똑같음 */
for (const [nm, run, pre, again] of JOBS.slice(0, 11)) { if (again !== 1) continue; const go = late => { const E = env(); if (typeof pre === 'function') pre(E); const q = E.post; if (late) { sheetBrk(E, '아침도착기록', 1); const r = run(E); sheetBrk(E, '아침도착기록', 0); E.now = Date.parse('2027-01-04T00:05:00+09:00'); E.post = b => q(Object.assign({ late: 933, fe: 'srv' }, b)); const r2 = run(E); E.post = q; return [E, r, r2]; } return [E, run(E)]; };
  const [a] = go(0), [b, r1, r2] = go(1); check('⑤ ' + nm + ': 저장 실패 → 자정 넘겨 다시 와도 원래 날·원래 시각의 같은 줄', r1.ok === false && r2.ok === true && JSON.stringify(lines(a)) === JSON.stringify(lines(b)) && lines(a).length === 1, [r1, r2, lines(a), lines(b)]); }
/* 통계: 기록 장애와 미수신을 나눔 · ⑥ 날짜마다 따로 */
const Y = '2027-01-02', yOM = { mid: 'owner-20270102-v1', msha: sha('어제 원고') };
for (const [nm, mark] of [['표식은 적힘', f => f()], ['표식 속성도 못 적음', (f, E) => brk(E, 'PUSH_LOST', f)]]) for (const mix of ['오늘만', '어제 보고도 실패']) {
  const E = env(), L = JSON.parse(E.props.PUSH_TEST_LEDGER); E.props.PUSH_TEST_LEDGER = JSON.stringify([{ request: 'cf-y', sha: 'cf', at: at('08:30:00') - 864e5, day: Y, ...yOM, status: 'accepted', via: 'cf', n: 1, okN: 1, to: [id(OW)] }].concat(L));
  sheetBrk(E, '아침도착기록', 1); const ans = mark(() => [A({ t: 'rx', k: 'om', mid: OM.mid, ...own })(E)].concat(mix === '오늘만' ? [] : [A({ t: 'rx', k: 'om', mid: yOM.mid, ...own, late: 1440 })(E)]), E); sheetBrk(E, '아침도착기록', 0);
  E.now = at('08:45:00'); const c = claim(E), n = E.q({ action: 'pushOmNoAck', ...OM }); E.now = at('10:20:00'); const z = sum(E);
  check('⑥ ' + nm + ' · ' + mix + ' → 둘째 0 · 수신 없음 경보 0 · 확인 없는 날 0 · 기록 장애로 날마다 한 번 알림', ans.every(r => r.ok === false) && !(c.items || []).length && n.skip === 'lost' && z.skip === 'lost' && !z.noany && K(E).filter(k => /^push-lost/.test(k)).length === (mix === '오늘만' ? 1 : 2) && !K(E).some(k => k === 'owner-noany-' + DAY || /^owner-noack/.test(k)), [ans, c, n, z, K(E), E.props.PUSH_LOST]); }
{ const E = env(); E.props.PUSH_LOST = '{깨짐'; E.now = at('08:45:00'); check('⑥ 장애 표식을 읽지 못하면 둘째 0', claim(E).skip === 'arr_fail'); E.props.PUSH_LOST = JSON.stringify({ [Y]: 3 }); check('⑥ 어제의 장애는 오늘을 막지 않음', claim(E).items.length === 2); }
{ const c = env(); c.now = at('08:45:00'); const n = c.q({ action: 'pushOmNoAck', ...OM }), n2 = c.q({ action: 'pushOmNoAck', ...OM }); check('(대조) 아무 보고도 없으면 수신 없음 경보 한 번', n.alerted === true && n2.skip === 'done' && LED(c).noack === 1, [n, n2]); }
/* 8300033599-2: 자정 바로 전 일이 다음 날 다시 와도(초 단위) 원고의 날 한 줄 · 실제 시각 그대로 */
for (const [nm, run] of JOBS.slice(0, 6).concat(JOBS.slice(9, 11)).map(x => [x[0], x[1]])) { const E = env(), q = E.post; E.now = Date.parse('2027-01-03T23:59:50+09:00'); const T0x = E.now; sheetBrk(E, '아침도착기록', 1); const r = run(E); sheetBrk(E, '아침도착기록', 0); E.now = Date.parse('2027-01-04T00:05:10+09:00'); E.post = b => q(Object.assign({ late: 5.3334, fe: 'srv' }, b)); const r2 = run(E), L = lines(E); check('⑤ ' + nm + ': 23:59:50 실패 → 00:05:10 재시도 → 1/3 한 줄', r.ok === false && r2.ok === true && r2.saved === true && L.length === 1 && L[0][0] === DAY && Math.abs(L[0][3] - T0x) < 1000, [r, r2, L]); }
/* 8300033599-4: 알림을 끈 기기 · 차례가 뒤섞인 지난 줄 */
{ const E = env(); A({ t: 'rx', k: 'om', mid: OM.mid, ...own })(E); A({ t: 'rx', k: 'dy', mid: DY.mid, ...gu })(E); E.now = at('10:30:00'); for (const e of [OW, GU]) E.post({ action: 'pushUnsub', id: id(e), e });
  const n = lines(E).length, v = E.post({ action: 'pushTestShown', ...own, ...OM, late: 100 }), w = A({ t: 'dy', ...DY, ...gu, late: 100 })(E); check('알림을 끈 기기의 늦은 보고(봤음·표시)는 지운 기록을 되살리지 않음', v.ok && !v.saved && w.ok && !w.saved && lines(E).length === n, [v, w, lines(E)]); }
{ const E = env(); E.ctx.uSheet('아침도착기록', ['날짜', '기기번호', '종류', '시각', '방법', '원고']); const sh = E.sheets['아침도착기록'], ln = d => [d, 'k' + id(GU), 'dy', at('08:31:00'), 'rx', 'daily-' + d.replace(/-/g, '') + '-v1:' + 'a'.repeat(64)]; ['2027-01-03', '2027-01-01', '2026-12-30', '2027-01-02', '2026-12-31'].forEach(d => sh.appendRow(ln(d))); E.ctx.push2Trim(E.ctx.PropertiesService.getScriptProperties(), at('10:15:00') + 864e5); check('보관: 줄 차례가 뒤섞여도 기한이 지난 줄만 모두 지움', sh.rows.slice(1).map(r => r[0]).join() === '2027-01-03,2027-01-02', sh.rows); }
/* 8301370559-1: 경보는 원고의 날로 판단 · 거른 날도 다음 날 판단 · 보고를 지운 기기는 '확인 없음'이 아님 · 경보와 둘째 판단은 집계 표에 기대지 않음(표는 다음 PR) */
const T4 = s => at(s) + 864e5, NO = E => E.q({ action: 'pushOmNoAck', ...OM }), keys = (E, re) => K(E).filter(k => re.test(k)), noted = (E, re) => JSON.parse(E.props.OWNER_SEND_LOG || '[]').filter(x => re.test(x.result)).length, off = (E, e) => E.post({ action: 'pushUnsub', id: id(e), e }), on = (E, e) => E.post({ action: 'pushSub', e, k: KS[e], m: 1, pv: 1, dg: 'cr120|app' });
{ const E = env(); E.now = T4('10:15:00'); sum(E); check('그날 집계를 거르면 다음 날 1/3 확인 없음을 알림 · 한 번만', keys(E, /^owner-noany/).join() === 'owner-noany-' + DAY && noted(E, /^noany:/) === 1, K(E)); E.props.BRIEF_OPS = '{}'; E.now = T4('10:25:00'); sum(E); check('이미 알린 날은 메일 표시가 비워진 뒤에도 다시 알리지 않음', !K(E).length && noted(E, /^noany:/) === 1, K(E)); }
{ const E = env(); E.now = at('10:15:00'); sum(E); const k1 = K(E).join(); E.props.BRIEF_OPS = '{}'; E.now = T4('10:15:00'); sum(E); check('그날 알린 것을 다음 날 또 알리지 않음', /owner-noany-2027-01-03/.test(k1) && !keys(E, /^owner-no/).length && noted(E, /^noany:/) === 1, [k1, K(E)]); }
{ const E = env(); E.now = at('10:15:00'); sum(E); A({ t: 'rx', k: 'om', mid: OM.mid, ...own, late: 100 })(E); E.props.BRIEF_OPS = '{}'; E.now = T4('10:15:00'); const z = sum(E); check('늦은 확인이 오면 다음 날 다시 계산해도 확인 없음이 아님', z.ok && !z.noany && !keys(E, /^owner-no/).length, [z, K(E)]); }
{ const E = env(); E.props.PUSH_LOST = JSON.stringify({ [DAY]: 1 }); E.now = T4('08:45:00'); const n = NO(E), z = (E.now = T4('10:15:00'), sum(E)); check('1/3 기록 장애 → 1/4 늦은 점검도 경보 0(원고의 날로 봄)', n.skip === 'lost' && !n.alerted && !keys(E, /^owner-no/).length && keys(E, /^push-lost/).join() === 'push-lost-' + DAY && z.ok, [n, z, K(E)]); }
{ const E = env(); E.props.PUSH_LOST = JSON.stringify({ '2027-01-04': 1 }); E.now = T4('08:45:00'); const n = NO(E); check('1/4 의 장애는 1/3 원고의 판단을 막지 않음', n.alerted === true, n); }
{ const E = env(); E.now = at('10:15:00'); const z1 = sum(E); E.now = at('10:18:00'); sheetBrk(E, '아침도착기록', 1); A({ t: 'rx', k: 'dy', mid: DY.mid, ...gu, late: 100 })(E); sheetBrk(E, '아침도착기록', 0); E.now = at('10:30:00'); const z2 = sum(E); check('집계 뒤 장애가 생기면 그날은 기록 장애로 바뀌어 알림 · 잠정 숫자를 남기지 않음', z1.noany === 1 && z2.skip === 'lost' && !z2.noany && keys(E, /^push-lost/).length === 1 && !E.sheets['아침도착률'], [z1, z2, Object.keys(E.sheets)]); }
for (const [nm, two, drop] of [['첫 기기', 0, OW], ['둘째 기기', 1, O2]]) for (const back of [0, 1]) { const E = env(); if (two) { E.now = at('08:40:05'); const c = claim(E); E.q({ action: 'pushSecond', step: 'done', req: REQ, res: c.items.map(x => [x.id, 'accepted']) }); } E.now = at('08:41:00'); A({ t: 'rx', k: 'om', mid: OM.mid, id: id(drop) })(E); E.now = at('08:42:00'); off(E, drop); if (back) { E.now = at('08:43:00'); on(E, drop); }
  E.now = at('08:45:00'); const n = NO(E), c2 = two ? { items: [] } : claim(E); E.now = at('10:15:00'); const z = sum(E); check(nm + '가 받은 뒤 알림을 끔' + (back ? '·다시 켬' : '') + ' → 지운 기록을 확인 없음으로 세지 않음(경보 0·확인 없는 날 0·둘째 0)', n.skip === 'off' && !z.noany && !(c2.items || []).some(x => x.kind === 'om') && !keys(E, /^owner-no/).length, [n, c2, z, K(E)]); }
/* 8301370559-3: 다시 구독하면 그 전의 보고는 받지 않음(정책) */
for (const [nm, b] of [['대표 rx', { t: 'rx', k: 'om', mid: OM.mid, ...own }], ['대표 shown', { t: 'om', ...OM, ...own }], ['공용 shown', { t: 'dy', ...DY, ...gu }], ['대표 열람', { action: 'pushTestShown', ...OM, ...own }]]) { const E = env(), e = b.id === own.id ? OW : GU; A(b)(E); E.now = at('08:35:00'); off(E, e); E.now = at('08:36:00'); on(E, e); E.now = at('08:40:00'); const r = A(Object.assign({}, b, { late: 8 }))(E), r2 = A(b)(E); check('다시 구독 → 그 전(08:32) 보고와 그 전에 보낸 원고의 보고를 받지 않음 · ' + nm, r.ok && !r.saved && r2.ok && !r2.saved && !lines(E).length, [r, r2, lines(E)]); }
{ const E = env('none'); E.now = at('08:20:00'); off(E, OW); E.now = at('08:25:00'); on(E, OW); { const R = E.sheets['알림신청'].rows, r = R[R.length - 1]; r[8] = 1; r[9] = R[1][9]; } E.now = at('08:30:04'); const c = E.q({ action: 'pushOmLedger', claim: true, ...OM, day: DAY }); E.q({ action: 'pushOmLedger', request: c.request, ...OM, day: DAY, n: 1, okN: 1, to: [id(OW)] }); E.now = at('08:32:00'); const r = A({ t: 'rx', k: 'om', mid: OM.mid, ...own })(E); check('다시 구독한 뒤에 보낸 원고의 보고는 받음', r.saved === true, [r, c, E.props.PUSH_TEST_LEDGER, E.sheets['알림신청'].rows.slice(1).map(x => x.slice(2)), lines(E)]); }
{ const E = env(), row = E.sheets['알림신청'].rows[1]; for (const v of [DAY, new Date(DAY + 'T00:00:00+09:00')]) { row[4] = v; const r = A({ t: 'rx', k: 'om', mid: OM.mid, ...own })(E); check('예전 줄(만든날이 날짜뿐)도 그날 보낸 원고의 보고를 받음', r.ok && lines(E).length === 1, [r, v]); } }
/* 수신·열람은 장부에 적지 않고 계산 · 알림 끄기·탈퇴 */
{ const E = env(); A({ t: 'om', ...OM, ...own })(E); E.now = at('08:33:00'); E.post({ action: 'pushTestShown', pv: 1, s: SES, ...OM }); const l = LED(E), raw = JSON.parse(E.props.PUSH_TEST_LEDGER)[0]; check('수신·열람은 보고 줄에서 계산해 보여 줌(장부에는 없음)', l.recv === at('08:32:00') && l.recvBy[0] === id(OW).slice(0, 6) && l.shown === at('08:33:00') && !('recv' in raw) && !('shown' in raw), [l, raw]);
  const u = E.post({ action: 'pushUnsub', id: id(OW), e: OW }); check('알림을 끄면 그 기기의 보고 줄도 지움(로그인 화면 줄은 기기 번호 없음)', u.ok && !lines(E).some(r => r[1] === 'k' + id(OW)), [u, lines(E)]);
  const ac = raw.ac; E.ctx.pushUserGone('ADMIN'); check('탈퇴하면 대표 발송 장부의 계정 표식도 지움(Codex 5120747764)', /^h/.test(ac) && !JSON.stringify(E.props).includes(ac) && !JSON.stringify(E.sheets).includes(ac), ac); }
{ const E = env(), ac = JSON.parse(E.props.PUSH_TEST_LEDGER)[0].ac; let t = 0; brk(E, 'PUSH_TEST_LEDGER', () => { try { E.ctx.pushUserGone('ADMIN'); } catch (e) { t = 1; } }); E.ctx.pushUserGone('ADMIN'); check('장부를 못 지우면 탈퇴 처리가 실패로 남아 다시 지움', t === 1 && !E.props.PUSH_TEST_LEDGER.includes(ac)); }
{ const E = env(), f = E.ctx.sessionUser; E.ctx.sessionUser = () => { throw Error('시트 오류'); }; const r = E.post({ action: 'pushTestShown', pv: 1, s: SES, ...OM }); E.ctx.sessionUser = f; check('로그인 확인 자체가 실패하면 ok:false(다시 보냄)', r.ok === false && !lines(E).length, r); }
/* Codex 5120668445: 예비 길로 첫째를 보낸 날에도 둘째가 계정을 확인하고 나감 */
{ const E = env('none'), c = E.q({ action: 'pushTestClaim', request: '9-1', sha: 'a'.repeat(40), at: E.now, ...OM, mday: DAY }); E.q({ action: 'pushTestDone', request: '9-1', sha: 'a'.repeat(40), status: 'accepted' }); E.now = at('08:45:00'); const q = () => E.q({ action: 'pushSecond', step: 'claim', req: REQ, day: DAY, om: OM }), row = E.sheets['알림신청'].rows[1], keep = row[9]; row[9] = 'h' + 'f'.repeat(24); const no = q(); row[9] = keep; const s = q();
  check('예비 길로 보낸 뒤 확인이 없으면 같은 계정의 다른 기기로 둘째 한 번 · 그사이 계정이 바뀌었으면 0', c.ok && !no.items.length && s.items.length === 1 && s.items[0].id === id(O2), [c, no, s]); }
if (process.argv.includes('-v')) Object.keys(seen).forEach(k => console.log(k + ': ' + seen[k].join(', ')));
console.log(`알림 기록 저장: 요청 ${JOBS.length}가지 · 쓰기 ${writes}곳을 하나씩 실패 — ${pass}개 통과, ${fail}개 실패`); process.exit(fail ? 1 : 0);
