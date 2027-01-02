/* 대표 기기 = 대표 카카오 로그인으로 확인된 '지금 이 휴대폰'(서버 v204 · sw · asst-push heal · worker) — 실행: node tools/owner-device-bind-test.js
   대표 12/23 08:44 '아침 비서톡 알림 또 안 왔네? 집예보 웹 안에는 내용이 있는데 — 한 달째'.
   12/23 그대로 재현: 알림 줄 두 개(예전 줄 OLD = 대표=1·고정 대표 번호, 지금 휴대폰 줄 NEW = 대표 아님·공용 원고 dy 를 받음).
   08:00 원고는 OLD 한 곳으로만 → 푸시 서비스 접수 1/1, 휴대폰 수신 없음. 고친 뒤:
   ① 휴대폰(NEW)이 대표 카카오 세션으로 앱을 열면(heal) 서버가 NEW 를 대표=1·고정 대표 번호로 — 대표 아닌 세션·세션 없음은 그대로(v168)
   ② 08:00 원고는 대표=1 기기 모두(OLD·NEW) · 기기마다 접수 기록(to) · 공용 원고는 대표 기기에 안 감
   ③ 2번 연속 OLD 미수신·NEW 수신 → OLD 대표 표시 뗌(마지막 대표 기기는 절대 안 뗌, 10분 안 기록은 아직 안 셈)
   ④ 08:20 미수신 경보 → 수신 확인 없는 대표 기기에 같은 원고 한 번만 다시 ⑤ 화면 heal: 기기 번호가 바뀌었거나 기록이 없어도 로그인 상태면 지금 주소를 알림
   ⑥ 서비스 워커: dy 도 '받음' 확인(마지막 도착), 같은 원고를 다시 받으면 소리 없이 같은 자리 */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, got === undefined ? '' : JSON.stringify(got).slice(0, 400)); } };
const RK = (() => { const e = crypto.createECDH('prime256v1'); e.generateKeys(); return { p: e.getPublicKey().toString('base64url'), a: crypto.randomBytes(16).toString('base64url') }; })();   // 실제로 암호화할 수 있는 키(#341)
const sha32 = s => crypto.createHash('sha256').update(String(s), 'utf8').digest('hex').slice(0, 32);

(async () => {
  const gs = fs.readFileSync(path.join(ROOT, 'tools', 'agent-backend.gs'), 'utf8');
  const cut = (a, b) => gs.slice(gs.indexOf(a), gs.indexOf(b, gs.indexOf(a)));
  const OWNER_MID = /^owner-(\d{8})-v\d{1,3}$/;
  const EOLD = 'https://fcm.googleapis.com/fcm/send/old-row-20f4e1', ENEW = 'https://fcm.googleapis.com/fcm/send/phone-now-3934f8';
  const IOLD = sha32(EOLD), INEW = sha32(ENEW), KEY = JSON.stringify({ p: RK.p, a: RK.a });
  const SES_OWNER = 'a'.repeat(64), SES_OTHER = 'b'.repeat(64);

  /* ---------- 서버(가짜 시트·속성) ---------- */
  const AO = 'h' + crypto.createHash('sha256').update('push|OWNER').digest('hex').slice(0, 24);   // 운영자 계정 표식(1/2 — 대표 원고는 이 표식이 있는 기기에만)
  const mkServer = () => {
    const rows = [['k' + IOLD, EOLD, 1, '', '2026-12-18', '2026-12-21', '2026-12-21', KEY, 1, AO], ['k' + INEW, ENEW, 1, '', '2026-12-05', '', '2026-12-05', KEY, '', '']];
    const props = { PUSH_TEST_ENABLED: '1', PUSH_TEST_DEVICE_ID: IOLD, PUSH_TEST_LEDGER: '[]' }, notes = [];
    const P = { getProperty: k => props[k] == null ? null : props[k], setProperty: (k, v) => { props[k] = String(v); } };
    const sh = {
      getLastRow: () => rows.length + 1,
      getRange: (r, c, nr, nc) => ({ setValue: v => { rows[r - 2][c - 1] = v; }, setValues: vs => { vs[0].forEach((v, j) => { rows[r - 2][c - 1 + j] = v; }); }, getValues: () => [['키', '대표']] }),
      appendRow: a => rows.push(a.slice()), deleteRow: i => rows.splice(i - 2, 1)
    };
    const src = [cut('function pushKept(', '\n'), cut('function pushKeyCell', 'function pushHeadFix'), cut('function pushHeadFix', '/** 대표 원고를 받을 기기'), cut('function ownerAdminAccts', '/** Cloudflare 08:00 발송 결과'),
      cut('function pushOmLedgerPlan', '/* v170 모든 사용자'), cut('function pushDailyTargetsPlan', 'function pushDailyLedgerGet'), cut('function pushGoneList(P)', '/** #196: 화면이 다시 구독하며'),
      cut('function pushLate(', 'function pushRxGet'), cut('function pushOmNoAckPlan', '/** v185 알림 신청 줄 진단'), cut('function ownerTestLedger', '/** v172 Cloudflare 발송 길이')].join('\n');
    const env = {
      PropertiesService: { getScriptProperties: () => P }, parseJ: (v, d) => { try { return v ? JSON.parse(v) : d; } catch (e) { return d; } }, /* 보고 줄 흉내: 이 시험에서는 장부 모양(recvBy)에 바로 붙임 — 실제 보고 줄은 push-save-test·push-second-test */
      pushSilent: () => '', pushTold: () => ({}), pushClosed: () => false, pushTell: (P0, n, key, mid, note, sub, lines) => { env.T1 = env.bOps(key, '', sub, lines) ? [key] : []; if (env.T1.length && note) env.ownerSendNote(P0, { mid, result: note }); }, pushMailOut: () => env.T1, pushHold: () => () => false, ownerLedgerText: L => JSON.stringify(L), ownerLedgerSeen: () => JSON.parse(props.PUSH_TEST_LEDGER), pushLatGet: () => ({}), pushLost: () => false, pushLostMail: () => {}, pushLostAdd: () => {}, kDay: t => new Date(t + 324e5).toISOString().slice(0, 10), hmK: () => '08:30', push2On: () => '', pushReports: () => [], push2Rows: () => [], pushReportAns: v => ({ ok: v !== 'fail', saved: v === 'new' }),
      pushReport: (_, x) => { const L = JSON.parse(props.PUSH_TEST_LEDGER), e = L.find(y => y.day === '2026-12-23' && y.mid === x.mid && y.msha === x.msha && y.to.includes(x.k.slice(1))); if (!e) return 'no'; e.recv = x.at; e.recvBy = (e.recvBy || []).concat([x.k.slice(1)]); props.PUSH_TEST_LEDGER = JSON.stringify(L); return 'new'; },
      SpreadsheetApp: { flush() {} }, omSendWindow: () => true, uSheet: () => ({ appendRow() {}, getLastRow: () => 1 }), book: () => ({ getSheetByName: n => n === '알림신청' ? sh : null }), pushSheet: () => sh, pushRows: () => rows.map(r => r.slice()),
      SH_PUSH: '알림신청', ymd: () => '2026-12-23', uKey: id => 'k' + id, cellSafe: s => s, pushId: e => sha32(e), pushCodes: () => [], pushIsOpen: () => false, PUSH_PV_MAX: 20, PUSH_MAX: 5000, pushDailyLedgerGet: () => [], hex: b => b.map(x => ('0' + (x & 255).toString(16)).slice(-2)).join(''), safeEq: (a, b) => a === b, Utilities: { DigestAlgorithm: {}, Charset: {}, computeDigest: (_, t) => [...crypto.createHash('sha256').update(String(t)).digest()] },
      DYC_TRY: 5, PUSH_ACCT: /^h[0-9a-f]{24}$/, hashOf: t => 'h' + crypto.createHash('sha256').update(t).digest('hex'), bAdminIds: () => ['OWNER'], pushAcctOf: b => b && b.s === SES_OWNER ? AO : '',
      PUSH_HOSTS: /^https:\/\/fcm\.googleapis\.com\//, OWNER_MID, ownerSendNote: (_, o) => notes.push(o.result), bOps: k => !notes.includes('메일 ' + k) && !!notes.push('메일 ' + k), ownerGoneAlert: () => false,
      sessionUser: s => { if (s === SES_OWNER) return { k: 'OWNER' }; if (s === SES_OTHER) return { k: 'FRIEND' }; throw Error('auth'); }, bIsAdmin: k => k === 'OWNER'
    };
    const names = Object.keys(env);
    const api = new Function(...names, src + '\nreturn { pushSub, pushOmTargetsPlan, ownerAuthRows, pushOmLedgerPlan, pushOmLedger, pushDailyTargetsPlan, pushAck, pushOmNoAck, pushOmResent, ownerResendPlan, ownerStalePlan, ownerStaleSweep };')(...names.map(k => env[k]));
    return Object.assign(api, { rows, props, notes, targets: () => api.pushOmTargetsPlan(api.ownerAuthRows(rows), props.PUSH_TEST_DEVICE_ID), daily: () => api.pushDailyTargetsPlan(rows, props.PUSH_TEST_DEVICE_ID, [], 'daily-20261223-v1', 'c'.repeat(64)) });
  };

  /* 12/23 08:00 그대로: 원고는 OLD 한 곳으로만, 공용 원고는 NEW 로 */
  let S = mkServer();
  check('재현: 고치기 전 상태 — 대표 원고 대상은 OLD 1곳, 공용 원고(dy)는 휴대폰 지금 줄 NEW', S.targets().map(t => t.id).join() === IOLD && S.daily().items.map(t => t.id).join() === INEW, { t: S.targets(), d: S.daily() });

  /* ① heal(대표 세션) → NEW 가 대표 */
  let r = S.pushSub({ e: ENEW, m: 1, g: [], pv: 0, s: SES_OWNER, k: JSON.parse(KEY) });
  check('① 대표 카카오 세션으로 지금 주소 알림 → NEW 대표=1 · 응답 o:1', r.ok && r.id === INEW && r.o === 1 && Number(S.rows[1][8]) === 1, r);
  check('① 고정 대표 번호(PUSH_TEST_DEVICE_ID)도 NEW 로 옮김 · 기록 device:bind', S.props.PUSH_TEST_DEVICE_ID === INEW && S.notes.some(x => /^device:bind /.test(x)), S.notes);
  check('② v220 08:00 원고 대상 = 대표 기기 1대(대표이면서 고정 번호인 NEW — OLD 는 대표 표시가 남아도 안 보냄)', S.targets().map(t => t.id).join() === INEW, S.targets());
  check('② 공용 원고(dy)는 대표 기기에 안 감(대표 원고와 겹치지 않게)', S.daily().items.length === 0 && S.daily().owner === 2, S.daily());
  let S2 = mkServer(); r = S2.pushSub({ e: ENEW, m: 1, g: [], pv: 0, s: SES_OTHER });
  check('① v168: 대표 아닌 카카오 세션은 대표가 되지 않음 · 고정 번호 그대로', r.ok && r.o === 0 && Number(S2.rows[1][8]) === 0 && S2.props.PUSH_TEST_DEVICE_ID === IOLD, r);
  S2 = mkServer(); r = S2.pushSub({ e: ENEW, m: 1, g: [], pv: 0 });
  check('① v168: 세션 없는 신청(서비스 워커 pushsubscriptionchange 등)은 대표 표시·고정 번호를 바꾸지 않음', r.ok && r.o === 0 && S2.rows[1][8] === '' && S2.props.PUSH_TEST_DEVICE_ID === IOLD, r);
  S2 = mkServer(); r = S2.pushSub({ e: 'https://fcm.googleapis.com/fcm/send/stranger', m: 1, g: [], pv: 0 });
  check('① 일반 공개 전: 세션 없는 새 기기는 신청 자체를 안 받음', !r.ok && r.code === 'closed', r);

  /* ② 08:00 결과 기록에 기기마다 접수(to) */
  const T = Date.parse('2026-12-23T08:01:00+09:00'), MID = 'owner-20261223-v1', MSHA = 'd'.repeat(64);
  const led = [{ request: 'cf-1', sha: 'cf', at: T, day: '2026-12-23', mid: MID, msha: MSHA, status: 'claimed', via: 'cf', n: 0, okN: 0 }];
  S.props.PUSH_TEST_LEDGER = JSON.stringify(led);
  const realNow = Date.now; Date.now = () => T + 5000;
  try { r = S.pushOmLedger({ request: 'cf-1', mid: MID, msha: MSHA, day: '2026-12-23', n: 2, okN: 2, gone: [], to: [IOLD, INEW] }); } finally { Date.now = realNow; }
  let L = JSON.parse(S.props.PUSH_TEST_LEDGER);
  check('② 발송 기록에 기기마다 접수(번호 전체 — 서버 안에서만, 알림 주소 없음)', r.ok && L[0].status === 'accepted' && L[0].to.join() === [IOLD, INEW].join() && !S.props.PUSH_TEST_LEDGER.includes('fcm'), L[0]);

  /* ③ 오래된 대표 줄 정리 */
  const E = (at, by) => ({ at, done: at, day: '2026-12-2x', mid: MID, msha: MSHA, status: 'accepted', to: [IOLD, INEW], recvBy: by });
  const ownRows = [['k' + IOLD, '', 1, '', '', '', '', KEY, 1], ['k' + INEW, '', 1, '', '', '', '', KEY, 1]], N0 = T + 86400000 * 2;
  check('③ 2번 연속 OLD 미수신·NEW 수신 → OLD 만 뗌', S.ownerStalePlan(ownRows, [E(T, [INEW]), E(T + 86400000, [INEW])], N0, '').join() === IOLD);
  check('③ 1/2 앞 6자만 같은 다른 번호의 수신은 판단에 안 씀', S.ownerStalePlan(ownRows, [E(T, [INEW.slice(0, 6) + 'f'.repeat(26)]), E(T + 86400000, [INEW.slice(0, 6) + 'f'.repeat(26)])], N0, '').length === 0);
  check('③ 1번만 못 받음 → 아직 안 뗌', S.ownerStalePlan(ownRows, [E(T, [IOLD, INEW]), E(T + 86400000, [INEW])], N0, '').length === 0);
  check('③ 두 기기 다 못 받음(휴대폰 쪽 문제일 수 있음) → 아무것도 안 뗌', S.ownerStalePlan(ownRows, [E(T, []), E(T + 86400000, [])], N0, '').length === 0);
  check('③ 대표 기기가 1대뿐이면 절대 안 뗌', S.ownerStalePlan([ownRows[0]], [E(T, []), E(T + 86400000, [])], N0, '').length === 0);
  check('③ 보낸 지 10분 안 기록은 아직 안 셈(늦게 오는 수신 확인)', S.ownerStalePlan(ownRows, [E(T, [INEW]), E(N0 - 60000, [INEW])], N0, '').length === 0);
  check('③ 방금 대표 세션으로 확인된 기기(keepId)는 안 뗌', S.ownerStalePlan(ownRows, [E(T, [INEW]), E(T + 86400000, [INEW])], N0, IOLD).length === 0);
  check('③ 예전 기록(to 없음)은 판단에 안 씀', S.ownerStalePlan(ownRows, [{ at: T, done: T, mid: MID, status: 'accepted', recvBy: [INEW] }, { at: T + 1, done: T + 1, mid: MID, status: 'accepted', recvBy: [INEW] }], N0, '').length === 0);
  /* 시트에 적용(수신 확인이 올 때 pushAck 안에서) */
  let S3 = mkServer(); S3.rows[1][8] = 1; S3.rows[1][9] = AO; S3.props.PUSH_TEST_DEVICE_ID = IOLD;
  S3.props.PUSH_TEST_LEDGER = JSON.stringify([E(T - 86400000 * 2, [INEW]), E(T - 86400000, [INEW]), Object.assign(E(T, []), { day: '2026-12-23' })]);
  Date.now = () => T + 30000;
  try { r = S3.pushAck({ id: INEW, t: 'om', mid: MID, msha: MSHA }); } finally { Date.now = realNow; }
  check('③ NEW 수신 확인 → 기록 recvBy · OLD 대표 표시 뗌(0) · 고정 번호 NEW 로', r.saved && Number(S3.rows[0][8]) === 0 && Number(S3.rows[1][8]) === 1 && S3.props.PUSH_TEST_DEVICE_ID === INEW && S3.notes.some(x => /^device:stale /.test(x)), { r, rows: S3.rows.map(x => x[8]), fx: S3.props.PUSH_TEST_DEVICE_ID === INEW, n: S3.notes });

  /* ④ 08:20 미수신 → 한 번 다시 */
  const items = S.targets();
  check('④ v220 접수된 원고는 수신 확인이 없어도 다시 보낼 기기 0대(ownerResendPlan 항상 [])', S.ownerResendPlan({ recvBy: [] }, items).length === 0 && S.ownerResendPlan({ recvBy: [INEW], recv: 0 }, items).length === 0);
  check('④ 이미 다시 보냈거나 받은 원고는 다시 안 보냄', S.ownerResendPlan({ resent: 1 }, items).length === 0 && S.ownerResendPlan({ recv: T }, items).length === 0);
  S.props.PUSH_TEST_LEDGER = JSON.stringify([Object.assign(E(T, []), { day: '2026-12-23' })]);
  Date.now = () => T + 19 * 60000;
  try { r = S.pushOmNoAck({ mid: MID, msha: MSHA }); } finally { Date.now = realNow; }
  check('④ v220 서버 pushOmNoAck: 경보만 · 다시 보낼 목록 없음([])', r.ok && r.alerted && Array.isArray(r.resend) && r.resend.length === 0, r);
  r = S.pushOmResent({ mid: MID, msha: MSHA, n: 2, okN: 2, to: [IOLD, INEW] });
  const r2 = S.pushOmResent({ mid: MID, msha: MSHA, n: 2, okN: 2, to: [IOLD, INEW] });
  L = JSON.parse(S.props.PUSH_TEST_LEDGER);
  check('④ 다시 보낸 결과는 같은 기록 칸에 한 번만(resent)', r.ok && r2.skip === 'done' && L[0].resent > 0 && L[0].rok === 2, { r, r2, L });
  Date.now = () => T + 40 * 60000;
  try { r = S.pushOmNoAck({ mid: MID, msha: MSHA }); } finally { Date.now = realNow; }
  check('④ 경보·다시 보내기는 원고마다 한 번', r.ok && r.skip === 'done', r);
  check('서버: PUSH_TOKEN 인증 pushOmResent · v204 · 요약 줄 · 사전 점검 2대 정상', /'pushOmResent'\) return pushTok\(b\) \? pushOmResent\(b\)/.test(gs) && /const SERVER_VERSION = 'v(20[4-9]|2[1-9]\d)';/.test(gs) && gs.indexOf('v204 변경 요약') >= 0 && gs.indexOf('v204 변경 요약') < gs.indexOf('v203 변경 요약'));

  /* ---------- Cloudflare 08:00·08:20 ---------- */
  const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'odb-'));
  fs.copyFileSync(path.join(ROOT, 'worker', 'src', 'morning.js'), path.join(TMP, 'morning.mjs'));
  const M = await import(path.join(TMP, 'morning.mjs'));
  const envW = { GAS_URL: 'https://script.google.com/x', PUSH_TOKEN: 't'.repeat(30), VAPID_PUBLIC_KEY: 'x', VAPID_PRIVATE_KEY: 'y' };
  const txt = '대표님 좋은 아침이에요\n오늘 서울 아파트 매매가 소폭 하락했고 전세는 올랐어요. 자세한 내용은 눌러서 확인해 보세요.';
  const om = { v: 2, send: true, date: '2026-12-23', from: '2026-12-23', to: '2026-12-23', id: MID, text: txt, sha256: crypto.createHash('sha256').update(txt).digest('hex') };
  const calls = [], sent = [];
  const gas = async b => {
    calls.push(b);
    if (b.action === 'pushTestStatus') return { ok: true, ledger: [], log: [] };
    if (b.action === 'pushOmTargets') return { ok: true, items: [{ id: IOLD, e: EOLD, p: 'p', a: 'a' }, { id: INEW, e: ENEW, p: 'p', a: 'a' }] };
    if (b.action === 'pushOmLedger') return b.claim ? { ok: true, request: 'cf-9' } : { ok: true };
    return { ok: true };
  };
  r = await M.morning(envW, Date.parse('2026-12-23T08:00:30+09:00'), { phase: 'send', om, gas, sendOne: async t => { sent.push(t.id); return { ok: true }; } });
  const fin = calls.find(b => b.action === 'pushOmLedger' && !b.claim);
  check('② wk15 Cloudflare 08:00: 서버가 2대를 주면(예전 서버) 한 대에도 안 보냄 · 칸도 안 잡음', r.act === 'skip' && r.why === 'targets_not_one' && sent.length === 0 && !calls.some(b => b.action === 'pushOmLedger'), { r, calls: calls.map(b => b.action) });
  { const c1 = [], s1 = []; const g1 = async b => { c1.push(b); return b.action === 'pushOmTargets' ? { ok: true, single: 1, items: [{ id: INEW, e: ENEW, p: 'p', a: 'a' }] } : gas(b); };
    r = await M.morning(envW, Date.parse('2026-12-23T08:00:30+09:00'), { phase: 'send', om, gas: g1, sendOne: async t => { s1.push(t.id); return { ok: true, code: 201 }; } });
    const f1 = c1.find(b => b.action === 'pushOmLedger' && !b.claim);
    check('② wk15 Cloudflare 08:00: 정해진 대표 기기 1대에만 보냄 · 결과에 기기 번호(to)', r.act === 'send' && r.n === 1 && s1.join() === INEW && f1 && f1.to.join() === INEW && f1.n === 1, { r, f1 }); }
  /* 08:20 */
  const T8 = Date.parse('2026-12-23T08:31:00+09:00'), c2 = [], s2 = [];
  const gas2 = async b => {
    c2.push(b);
    if (b.action === 'pushTestStatus') return { ok: true, ledger: [{ day: '2026-12-23', status: 'accepted', mid: MID, msha: om.sha256, at: T8, done: T8, recv: 0, noack: 0 }] };
    if (b.action === 'pushOmNoAck') return { ok: true, alerted: true, resend: [{ id: INEW, e: ENEW, p: 'p', a: 'a' }] };
    return { ok: true };
  };
  r = await M.omAckCheck(envW, T8 + 19 * 60000, { gas: gas2, om, sendOne: async (t, body) => { s2.push({ id: t.id, body: JSON.parse(body) }); return { ok: true }; } });
  const rs = c2.find(b => b.action === 'pushOmResent');
  check('④ wk15 Cloudflare 08:20: 경보만 — 예전 서버가 resend 목록을 줘도 같은 원고를 다시 보내지 않음 · pushOmResent 없음', s2.length === 0 && !rs && r.r.join() === 'alerted', { r, s2 });
  const c3 = []; r = await M.omAckCheck(envW, T8 + 19 * 60000, { gas: async b => { c3.push(b); return b.action === 'pushTestStatus' ? { ok: true, ledger: [{ day: '2026-12-23', status: 'accepted', mid: MID, msha: om.sha256, at: T8, done: T8 }] } : { ok: true, alerted: true }; }, om, sendOne: async () => { throw Error('보내면 안 됨'); } });
  check('④ 예전 서버(다시 보낼 목록 없음)면 다시 보내지 않음', !c3.some(b => b.action === 'pushOmResent'), c3);

  /* ---------- 화면 heal ---------- */
  const AP = fs.readFileSync(path.join(ROOT, 'assets', 'asst-push.js'), 'utf8');
  const runHeal = async (store, opt) => {
    const mem = {}, posts = [];
    if (store) mem.jdj_apush = JSON.stringify(store);
    const sub = { endpoint: opt.endpoint, toJSON: () => ({ keys: { p256dh: RK.p, auth: RK.a } }) };
    const win = {
      localStorage: { getItem: k => mem[k] == null ? null : mem[k], setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } },
      PushManager: function () {}, Notification: { permission: opt.perm || 'granted' }, crypto: crypto.webcrypto,
      JDJ_SITE: { PUSH_PUBLIC_KEY: 'BKey' }, JDJ_AGENTS: { api: 'https://script.google.com/macros/s/T/exec' }, JDJ_BASE: { SITE: '/jangdaejang-calc/' },
      JDJ_AUTH: { sessTok: () => opt.sess || '' }, location: { pathname: '/jangdaejang-calc/assistant/' }
    };
    const ctx = { window: win, globalThis: win, navigator: { serviceWorker: { getRegistration: async () => ({}), ready: Promise.resolve({ pushManager: { getSubscription: async () => opt.noSub ? null : sub, subscribe: async () => sub } }) }, userAgent: 'Android' },
      Notification: win.Notification, TextEncoder, fetch: async (u, o) => { posts.push(JSON.parse(o.body)); return { json: async () => ({ ok: true, id: sha32(opt.endpoint), o: opt.sess === SES_OWNER ? 1 : 0, k: 1 }) }; }, atob: s => Buffer.from(s, 'base64').toString('binary'), Promise, Date, JSON, Uint8Array };
    Object.assign(win, { navigator: ctx.navigator, fetch: ctx.fetch, atob: ctx.atob });
    vm.createContext(ctx); vm.runInContext(AP.replace("typeof window !== 'undefined' ? window : globalThis", 'window'), ctx);
    const res = await win.JDJ_APUSH.heal();
    return { res, posts, store: JSON.parse(mem.jdj_apush || 'null') };
  };
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  /* 12/23 그대로: 이 휴대폰 저장 번호 = OLD(대표), 실제 알림 주소 = NEW(꼬리 24자 기록 없음 — 예전 판) — 오늘 이미 한 번 알림 */
  let h = await runHeal({ id: IOLD, m: 1, kv: 1, h: today, os: SES_OWNER.slice(0, 8), o: 1 }, { endpoint: ENEW, sess: SES_OWNER });
  check('⑤ 저장 번호(OLD)와 지금 알림 주소 번호(NEW)가 다르면 바로 서버에 지금 주소 + 대표 세션', h.posts.length === 1 && h.posts[0].e === ENEW && h.posts[0].s === SES_OWNER && h.posts[0].prev === IOLD && h.store.id === INEW && h.store.o === 1, h);
  h = await runHeal(null, { endpoint: ENEW, sess: SES_OWNER });
  check('⑤ 이 기기 기록이 지워졌어도 알림 구독이 살아 있고 로그인 상태면 지금 주소를 알림', h.posts.length === 1 && h.posts[0].e === ENEW && h.posts[0].s === SES_OWNER && h.store && h.store.id === INEW, h);
  h = await runHeal(null, { endpoint: ENEW });
  check('⑤ 기록 없음 + 로그인 안 함 → 아무것도 안 보냄(일반 방문자 건드리지 않음)', h.posts.length === 0 && h.res.act === 'none', h);
  h = await runHeal(null, { endpoint: ENEW, sess: SES_OWNER, noSub: true });
  check('⑤ 기록·구독 둘 다 없음 → 로그인만으로 새로 구독하지 않음', h.posts.length === 0, h);
  h = await runHeal({ id: INEW, m: 1, kv: 1, h: today, os: SES_OWNER.slice(0, 8), o: 1, ep: ENEW.slice(-24) }, { endpoint: ENEW, sess: SES_OWNER });
  check('⑤ 번호 같음·대표 확인됨·오늘 이미 알림 → 다시 안 보냄(서버 부담 없음)', h.posts.length === 0, h);
  h = await runHeal({ id: INEW, m: 1, kv: 1, h: today, os: SES_OWNER.slice(0, 8), o: 0, ep: ENEW.slice(-24), hs: 0 }, { endpoint: ENEW, sess: SES_OWNER });
  check('⑤ 로그인 상태인데 서버가 아직 대표 기기로 확인 안 함(o:0) → 다시 알림', h.posts.length === 1 && h.posts[0].s === SES_OWNER, h);
  h = await runHeal({ id: INEW, m: 1, kv: 1, h: today, os: SES_OWNER.slice(0, 8), o: 0, ep: ENEW.slice(-24), hs: Date.now() - 60000 }, { endpoint: ENEW, sess: SES_OWNER });
  check('⑤ 그 재확인은 10분에 한 번까지', h.posts.length === 0, h);
  const html = fs.readFileSync(path.join(ROOT, 'assistant', 'index.html'), 'utf8');
  check('⑤ 내 비서 화면이 열 때마다 heal · 새 asst-push.js(v7 이상)', /PUSH\.tend\(\)/.test(html) && /asst-push\.js\?v=([7-9]|[1-9]\d)"/.test(html));

  /* ---------- 서비스 워커 ---------- */
  const SW = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const runSW = async (payload, kvHas) => {
    const ev = {}, shows = [], posts = [];
    const ctx = {
      self: null, console, URL, TextEncoder, crypto: crypto.webcrypto, AbortSignal, setTimeout, clearTimeout, location: new URL('https://chrisjangdaejang-ux.github.io/jangdaejang-calc/sw.js'),
      importScripts(u) { if (/ack-queue/.test(u)) vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/ack-queue.js'), 'utf8'), ctx); }, caches: { open: async () => ({}), keys: async () => [] },
      indexedDB: { open() { const rq = {}; setTimeout(() => { const store = { put() {}, get(k) { const g = {}; setTimeout(() => { g.result = kvHas && kvHas[k] || null; g.onsuccess && g.onsuccess(); }); return g; } }; rq.result = { transaction: () => { const tx = { objectStore: () => store }; setTimeout(() => tx.oncomplete && tx.oncomplete()); return tx; }, close() {} }; rq.onsuccess && rq.onsuccess(); }); return rq; } },
      fetch: async (u, o) => { if (/agents\.js$/.test(String(u))) return { text: async () => "const API = 'https://script.google.com/macros/s/TEST/exec';" }; posts.push(JSON.parse(o.body)); return { ok: true, json: async () => ({ ok: true }) }; }
    };
    ctx.self = { location: ctx.location, addEventListener: (n, f) => { ev[n] = f; }, registration: { showNotification: async (t, o) => { shows.push(o); }, pushManager: { getSubscription: async () => ({ endpoint: ENEW }) } }, clients: { claim() {}, matchAll: async () => [] }, skipWaiting() {} };
    vm.createContext(ctx); vm.runInContext(SW, ctx);
    let wait = null; ev.push({ data: { json: () => payload }, waitUntil: p => { wait = p; } }); await wait;
    return { shows, posts };
  };
  let w = await runSW({ t: 'dy', mid: 'daily-20261223-v1', msha: 'c'.repeat(64), day: '2026-12-23', ti: '내 비서', bd: '내년 1월 전국 1만 426가구 입주 예정' });
  check('⑥ 공용 원고(dy)도 띄운 뒤 받음 확인(기기 번호 + 원고 id·해시 — 12/27 ChatGPT #866 반례 ③: 같은 날 다른 원고 ACK 가 섞이지 않게, 본문 없음)', w.shows.length === 1 && w.posts.length === 1 && w.posts[0].action === 'pushAck' && w.posts[0].t === 'dy' && w.posts[0].id === INEW && w.posts[0].mid === 'daily-20261223-v1' && w.posts[0].msha === 'c'.repeat(64) && !('bd' in w.posts[0]), w);
  w = await runSW({ t: 'om', mid: MID, msha: MSHA, day: '2026-12-23', ti: 'a', bd: '오늘 소식' }, { omsend: ['2026-12-23', MID, MSHA] });
  check('⑥ 같은 원고를 다시 받으면(08:20 다시 보냄) 소리 없이 같은 자리(renotify:false) · 수신 확인은 보냄', w.shows.length === 1 && w.shows[0].renotify === false && w.shows[0].tag === 'jdj-asst' && w.posts.some(p => p.t === 'om' && p.id === INEW), w);
  w = await runSW({ t: 'om', mid: MID, msha: MSHA, day: '2026-12-23', ti: 'a', bd: '오늘 소식' }, {});
  check('⑥ 처음 받은 원고는 소리 있게(renotify:true)', w.shows.length === 1 && w.shows[0].renotify === true, w);
  check('⑥ 서비스 워커 새 판(jdj-v829 이상) · pushsubscriptionchange 도 공개 키를 보냄', +((/const V = 'jdj-v(\d+)'/.exec(SW) || [])[1] || 0) >= 829 && /pushsubscriptionchange[\s\S]{0,2600}j\.keys\.p256dh/.test(SW));

  console.log(`대표 기기 연결(지금 휴대폰 = 대표 기기, v204): ${pass}개 통과, ${fail}개 실패`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
