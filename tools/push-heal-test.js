/* 스스로 고치는 알림 — 실행: node tools/push-heal-test.js
   대표 12/27 20:36 '고객이 한 번 설정하면 알림이 계속 와야 한다. 계속 설정하라고 하면 아무도 안 쓴다.'
   (1) 앱을 열 때 허용(granted)이면 조용히 구독 확인·갱신  (2) 서비스 워커 pushsubscriptionchange → 예전 번호(prev)로 설정 이어받기
   (3) 만료(404·410) 주소는 서버가 기억 → 같은 죽은 주소를 다시 올리면 gone → 화면이 사용자 조작 없이 새로 구독
   (4) 보낸 날 3일 이상 도착 기록 없음 → stale → '알림이 끊겼어요 [다시 켜기]' 한 번  (5) 서비스 워커 판이 바뀌어도 구독을 끊지 않음
   (6) 카카오톡 안 화면·아이폰(홈 화면 추가 전) 안내   — 실발송·네트워크 0 */
const fs = require('fs'), path = require('path'), crypto = require('crypto'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, got === undefined ? '' : JSON.stringify(got).slice(0, 500)); } };
const sha = s => crypto.createHash('sha256').update(String(s), 'utf8').digest('hex').slice(0, 32);

(async () => {
  /* ---------- 서버(실제 함수 — owner-server-sim) ---------- */
  const SIM = require('./owner-server-sim.js');
  let now = Date.parse('2026-12-27T12:00:00Z');
  const s = SIM.make({ now: () => now });
  const P = s.fn('PropertiesService').getScriptProperties();
  const gp = s.fn('pushGonePlan'), stale = s.fn('pushStalePlan');
  let L = gp([], ['a'.repeat(32), 'b'.repeat(32), 'a'.repeat(32)], '2026-12-27');
  check('(3) 만료 기억: 번호 전체 32자·같은 것 한 번', L.length === 2 && L[0][0] === 'a'.repeat(32) && L[0][1] === '2026-12-27', L);
  L = gp([['c'.repeat(32), '2026-11-01']].concat(L), [], '2026-12-27');
  check('(3) 만료 기억: 30일 지난 것은 버림', L.length === 2 && !L.some(x => x[0] === 'c'.repeat(32)), L);
  let big = []; for (let i = 0; i < 400; i++) big = gp(big, [sha('g' + i)], '2026-12-27');
  check('(3) 만료 기억: 160개까지 · 9KB 안', big.length === 160 && JSON.stringify(big).length < 9000, [big.length, JSON.stringify(big).length]);
  /* 실제 doPost pushSub: 죽은 주소는 되살리지 않음 */
  const dead = 'https://fcm.googleapis.com/fcm/send/dead-endpoint-1';
  s.setProp('PUSH_GONE', JSON.stringify([[sha(dead), '2026-12-27']]));
  const r1 = s.post({ action: 'pushSub', e: dead, m: 1, g: [], pv: 1 });
  check('(3) 만료된 주소로 다시 신청 → gone:1 · 줄 안 만듦', r1.ok === false && r1.gone === 1 && r1.code === 'gone', r1);
  /* 알림 열기 전(닫힘): 처음 보는 기기는 거절, 예전 번호(prev)가 있는 기기의 주소 바뀜은 받음 */
  const e2 = 'https://fcm.googleapis.com/fcm/send/new-endpoint-2';
  const r2 = s.post({ action: 'pushSub', e: e2, m: 1, g: [], pv: 0 });
  check('전체 공개: 처음 보는 기기도 신청', r2.ok === true, r2);
  const r3 = s.post({ action: 'pushSub', e: e2, m: 1, g: [], pv: 0, prev: s.devId, chg: 1 });
  check('(2) 번호(prev)만 알고 증명이 없는 바뀜은 거절', r3.ok === false && r3.code === 'unproven', r3);
  const e3 = 'https://fcm.googleapis.com/fcm/send/new-endpoint-3';
  const r4 = s.post({ action: 'pushSub', e: e3, m: 1, g: [], pv: 0, prev: sha(dead) });
  check('(3) v2 만료 기억은 공개 제한을 넘는 근거가 아님(ChatGPT #881 P1) — 만료된 예전 번호를 대도 새 신청으로만 처리', r4.ok === true && r4.moved === 0, r4);
  const has = s.fn('pushGoneHas');
  s.setProp('PUSH_GONE', JSON.stringify([[sha(dead), '2026-11-01'], ['f'.repeat(10) + 'a'.repeat(22), '2026-12-27']]));
  check('(3) v2 조회 때도 30일 지난 만료 기억은 무시(추가 기록이 없어도)', has(P, sha(dead)) === false);
  check('(3) v2 앞 10자만 같은 다른 번호는 만료로 안 침', has(P, 'f'.repeat(10) + 'b'.repeat(22)) === false && has(P, 'f'.repeat(10) + 'a'.repeat(22)) === true);
  const gs = fs.readFileSync(path.join(ROOT, 'tools', 'agent-backend.gs'), 'utf8');
  /* ---------- 같은 기기 증명과 이동 — 실제 pushSub·pushOmPick·ownerCurBind 를 가짜 시트로 ---------- */
  const F = (a, b) => { const i = gs.indexOf(a), j = gs.indexOf(b, i + a.length); if (i < 0 || j < 0) throw Error(a); return gs.slice(i, j); }, full = t => crypto.createHash('sha256').update(t).digest('hex');
  const src = [F('function pushKept(', '\n'), F('function pushGoneList(P)', '/** #196: 화면이 다시 구독하며'), F('function pushUnsub(b)', '/** 앱을 열었다는 표시'), F('function pushDone(b)', '\n}\n') + '\n}\n', F('function ownerAdminAccts', 'function pushOmTargets()'), F('function pushKeyCell', '/** 대표 표시:')].join('\n');
  const EP = x => 'https://fcm.googleapis.com/fcm/send/' + x, KEY = () => { const c = crypto.createECDH('prime256v1'); c.generateKeys(); return { p: c.getPublicKey().toString('base64url'), a: crypto.randomBytes(16).toString('base64url') }; }, SO = 'o'.repeat(64), SX = 'x'.repeat(64);
  const AO = 'h' + crypto.createHash('sha256').update('push|OWNER').digest('hex').slice(0, 24);   // 운영자 계정 표식
  const mk = (rows, o) => {
    rows.forEach(r => { if (r[8] === 1 || (o && r[0] === 'k' + o.fixed)) r[9] = AO; });
    o = o || {}; const props = { PUSH_TEST_ENABLED: '1', PUSH_TEST_DEVICE_ID: o.fixed || '' }, PP = { getProperty: k => props[k] == null ? null : props[k], setProperty: (k, v) => { if (S.propFail) throw Error('속성'); props[k] = String(v); } }, S = { delFail: 0, arr: [] };   // arr: 보고 줄의 기기
    const sh = { getRange: (r, c) => ({ setValue: v => { rows[r - 2][c - 1] = v; }, setValues: vs => { if (vs[0].length > 2 && S.setFail > 0) { S.setFail--; throw Error('시트'); } vs[0].forEach((v, j) => { rows[r - 2][c - 1 + j] = v; }); } }), appendRow: a => rows.push(a.slice()), deleteRow: i => { if (S.delFail > 0) { S.delFail--; throw Error('시트'); } rows.splice(i - 2, 1); } };
    const env = { PropertiesService: { getScriptProperties: () => PP }, pushSheet: () => sh, pushRows: () => rows.map(r => r.slice()), ymd: d => (d || new Date()).toISOString().slice(0, 10), uKey: id => 'k' + id, cellSafe: x => x, pushId: sha, pushCodes: g => (g || []).map(String), pushIsOpen: () => !!o.open, PUSH_PV_MAX: 20, PUSH_MAX: 5000, PUSH_HOSTS: /^https:\/\/fcm\.googleapis\.com\//, SH_ARR: 'arr', pushLatGet: () => ({}), ownerLedgerSeen: () => [], pushReports: () => S.arr.map((k, j) => ({ i: j + 2, k })), book: () => ({ getSheetByName: () => ({ deleteRow: i => { if (S.propFail) throw Error('시트'); S.arr.splice(i - 2, 1); } }) }), pushHeadFix: () => {}, pushDgSave: () => {}, ownerSendNote: () => {}, ownerGoneAlert: () => {}, parseJ: (t, d) => { try { return JSON.parse(t) || d; } catch (e) { return d; } }, pushDailyLedgerGet: () => [], ownerTestLedger: () => [],
      hex: b => b.map(x => ('0' + (x & 255).toString(16)).slice(-2)).join(''), safeEq: (a, b) => a === b, Utilities: { DigestAlgorithm: {}, Charset: {}, computeDigest: (_, t) => [...crypto.createHash('sha256').update(String(t)).digest()] }, pushAcctOf: b => b && b.s === SO ? AO : '', PUSH_ACCT: /^h[0-9a-f]{24}$/, hashOf: t => 'h' + crypto.createHash('sha256').update(t).digest('hex'), bAdminIds: () => ['OWNER'], pushOwnerOf: b => !b || !b.s ? null : b.s === SO ? 1 : 0 };
    const ns = Object.keys(env), api = new Function(...ns, src + '\nreturn { pushSub, pushOmPick, ownerAuthRows, pushUnsub, pushDone };')(...ns.map(k => env[k])); return Object.assign(S, { api, rows, props, pick: () => api.pushOmPick(api.ownerAuthRows(rows), props.PUSH_TEST_DEVICE_ID).items.map(t => t.id) });
  };
  const K1 = KEY(), K2 = KEY(), KO = KEY(), O = EP('old'), N = EP('new'), OW = EP('own'), R = (e, k, m, g, own) => ['k' + sha(e), e, m, g || '', '2026-12-01', '', '', JSON.stringify(k), own || ''], pf = (k, e) => full(k.a + '|' + e), has2 = (x, e) => x.rows.filter(r => r[0] === 'k' + sha(e)).length;
  const mv = (o, extra) => Object.assign({ e: N, m: 1, g: [], pv: 0, prev: sha(O), chg: 1, k: K2, pf: pf(K1, N) }, extra);
  let M = mk([R(O, K1, 0, '11680')]), q = M.api.pushSub(mv());
  check('증명된 주소 바뀜: 닫혀 있어도 옮김 · 한 줄 · 아침 끔·지역 그대로', q.ok && q.moved === 1 && !has2(M, O) && has2(M, N) === 1 && M.rows[0][2] === 0 && M.rows[0][3] === '11680' && JSON.parse(M.rows[0][7]).a === K2.a, [q, M.rows]);
  for (const [n, x] of [['증명 없음', { pf: undefined }], ['다른 기기 값', { pf: pf(K2, N) }], ['다른 주소용 증명 재사용', { pf: pf(K1, EP('zz')) }], ['없는 번호', { prev: sha('none') }], ['새 열쇠 없음', { k: undefined }], ['모양 틀림', { pf: 'x' }]]) for (const open of [false, true]) { M = mk([R(O, K1, 0)], { open }); q = M.api.pushSub(mv(null, x)); check('옮기지 않음(' + n + ', 공개 ' + open + '): 예전 줄 그대로·새 줄 없음', q.ok === false && has2(M, O) === 1 && !has2(M, N) && M.rows[0][2] === 0, [q, M.rows]); }
  for (const [n, rows, fixed] of [['대표 줄', [R(OW, KO, 1, '', 1)], sha(OW)], ['대표 표시 없는 고정 기기', [R(OW, KO, 1)], sha(OW)]]) for (const s2 of [undefined, SX]) for (const chg of [0, 1]) for (const open of [false, true]) {
    M = mk(rows.map(r => r.slice()), { fixed, open }); q = M.api.pushSub({ e: N, m: 1, g: [], pv: 0, prev: sha(OW), chg, k: K2, pf: pf(KO, N), s: s2 }); check('보호: ' + n + ' 세션 ' + (s2 ? '남' : '없음') + ' chg' + chg + ' 공개' + open + ' → 고정 번호·08:00 대상 그대로 1대', has2(M, OW) === 1 && M.props.PUSH_TEST_DEVICE_ID === sha(OW) && M.pick().join() === sha(OW) && !M.rows.some(r => r[0] === 'k' + sha(N) && Number(r[8]) === 1), [q, M.rows, M.pick()]); }
  M = mk([R(OW, KO, 1, '', 1)], { fixed: sha(OW) }); q = M.api.pushSub({ e: N, m: 1, g: [], prev: sha(OW), k: K2, s: SO }); check('대표 세션이면 새 기기로 · 08:00 대상 1대', q.ok && q.o === 1 && M.pick().join() === sha(N), [q, M.pick()]);
  M = mk([R(O, K1, 1)]); M.delFail = 9; q = M.api.pushSub(mv()); check('옮기기는 지우기 없이 그 자리에서 한 번에(지우기 고장이어도 성공·한 줄)', q.ok && M.rows.length === 1 && has2(M, N) === 1, [q, M.rows]);
  M = mk([R(O, K1, 1)]); M.setFail = 1; q = M.api.pushSub(mv()); check('그 자리 쓰기 실패 → 실패로 답·예전 줄 그대로', q.ok === false && q.code === 'move' && M.rows.length === 1 && has2(M, O) === 1, [q, M.rows]); q = M.api.pushSub(mv()); check('다시 하면 성공', q.ok && M.rows.length === 1 && has2(M, N) === 1, q);
  M = mk([R(O, K1, 1), R(N, K2, 1)]); M.delFail = 1; q = M.api.pushSub(mv()); check('이미 두 줄 + 지우기 실패 → 성공이라 하지 않음', q.ok === false && q.code === 'move', q); q = M.api.pushSub(mv()); check('이미 두 줄 → 지워지면 성공·한 줄', q.ok && M.rows.length === 1 && has2(M, N) === 1, [q, M.rows]);
  q = M.api.pushSub(mv()); check('같은 요청을 다시 보내도(재생) 그대로', has2(M, N) === 1 && M.rows.length === 1, [q, M.rows]);
  { const k1 = sha(O).slice(0, 6), fill = x => { x.props.PUSH_DG = JSON.stringify({ [k1]: [1, 'cr'], bbbbbb: [1, 'sb'] }); x.arr.push('k' + sha(O), 'kbbbbbb'); x.props.OWNER_SEND_LOG = JSON.stringify([{ at: 1, mid: 'o', result: 'rx:' + k1 + ':a:+3m' }]); }, left = x => String(x.props.PUSH_DG).includes(k1) || x.arr.includes('k' + sha(O));
    M = mk([R(O, K1, 1)]); fill(M); M.api.pushSub(mv()); check('옮긴 뒤 예전 번호 기록 없음 · 다른 기기 기록·발송 로그는 그대로', !left(M) && /bbbbbb/.test(M.props.PUSH_DG) && M.arr.join() === 'kbbbbbb' && M.props.OWNER_SEND_LOG.includes('rx:'), M.props);
    M = mk([R(O, K1, 1)]); fill(M); q = M.api.pushUnsub({ e: O }); check('끄면 줄과 기기 기록 모두 지움', q.ok && !M.rows.length && !left(M), [q, M.props]);
    M = mk([R(O, K1, 1)]); fill(M); M.propFail = 1; q = M.api.pushUnsub({ e: O }); check('기록을 못 지우면 성공이라 하지 않음', q.ok === false, q); M.propFail = 0; q = M.api.pushUnsub({ e: O }); check('다시 하면 모두 지워짐', q.ok && !left(M), q); }
  { const kO = sha(O).slice(0, 6), kN = sha(N).slice(0, 6), fill = x => { x.props.PUSH_DG = JSON.stringify({ [kO]: [1, 'a'], [kN]: [1, 'b'] }); x.arr.push('k' + sha(O), 'k' + sha(N), 'k' + sha(O)); }, left = (x, k) => +String(x.props.PUSH_DG).includes(k) + x.arr.filter(z => z.includes(k)).length;
    M = mk([R(O, K1, 1), R(N, K2, 1)]); fill(M); q = M.api.pushSub(mv()); check('두 줄 정리 때도 예전 번호 기록을 지움', q.ok && M.rows.length === 1 && left(M, kO) === 0, [q, M.props]); M.api.pushUnsub({ e: N }); check('그 뒤 끄면 아무 기록도 없음', !M.rows.length && left(M, kN) === 0 && left(M, kO) === 0, M.props);
    for (const rows of [[R(O, K1, 1)], [R(O, K1, 1), R(N, K2, 1)]]) { M = mk(rows); fill(M); M.propFail = 1; q = M.api.pushSub(mv()); check('기록을 못 지우면 옮기지 않음(예전 줄 남아 다시 가능) · ' + rows.length + '줄', q.ok === false && q.code === 'move' && has2(M, O) === 1, q); M.propFail = 0; q = M.api.pushSub(mv()); check('다시 하면 옮기고 기록도 지움 · ' + rows.length + '줄', q.ok && M.rows.length === 1 && left(M, kO) === 0, q); } }
  /* 1년 모의: 기기 60대가 주소 바뀜·만료·앱 열기·서비스 워커 실패를 무작위로 겪음 → 켠 기기는 앱을 한 번 열면 언제나 살아 있는 줄 정확히 1개, 끈 기기는 0개, 아침 설정 유지 */
  {
    const D = [], bad = []; let c = 0; M = mk([], { open: true }); const rnd = Math.random, reopen = d => { let r = M.api.pushSub({ e: d.e, m: d.m, g: [], pv: 0, prev: d.id, k: d.k, pf: pf({ a: d.a }, d.e) }); if (r.gone) { d.e = EP('y' + ++c); d.k = KEY(); r = M.api.pushSub({ e: d.e, m: d.m, g: [], pv: 0, prev: d.id, k: d.k, pf: pf({ a: d.a }, d.e) }); } if (r.ok) { d.id = r.id; d.a = d.k.a; } return r.ok; };
    for (let i = 0; i < 60; i++) { const d = { e: EP('y' + ++c), k: KEY(), m: i % 5 ? 1 : 0, id: '', a: '', on: true }; const r = M.api.pushSub({ e: d.e, m: d.m, g: [], pv: 0, k: d.k }); d.id = r.id; d.a = d.k.a; D.push(d); }
    for (let day = 0; day < 365; day++) for (const d of D) { if (!d.on) continue;
      if (rnd() < .02) { d.e = EP('y' + ++c); d.k = KEY(); if (rnd() < .7) { if (rnd() < .1) M.delFail = 1; const r = M.api.pushSub({ e: d.e, m: 1, g: [], pv: 0, chg: 1, prev: d.id, k: d.k, pf: pf({ a: d.a }, d.e) }); M.delFail = 0; if (r.ok) { d.id = r.id; d.a = d.k.a; } } }
      if (rnd() < .005) { const j = M.rows.findIndex(r => r[0] === 'k' + d.id); if (j >= 0) { M.rows.splice(j, 1); M.props.PUSH_GONE = JSON.stringify([[d.id, new Date().toISOString().slice(0, 10)]]); } }
      if (rnd() < .3) { reopen(d); const mine = M.rows.filter(r => r[0] === 'k' + d.id); if (mine.length !== 1 || mine[0][1] !== d.e || mine[0][2] !== d.m) bad.push([day, d.m, mine]); } }
    D.forEach(reopen); check('1년 모의(60대): 앱을 열면 언제나 살아 있는 줄 1개·아침 설정 그대로', !bad.length, bad.slice(0, 2)); const live = D.filter(d => M.rows.some(r => r[0] === 'k' + d.id)).length; check('1년 뒤 60대 모두 받는 중 · 남은 옛 줄 없음', live === 60 && M.rows.length === 60, [live, M.rows.length]);
  }
  check('(3) 공용·대표 원고 발송 결과의 만료 번호를 기억', (gs.match(/pushGoneAdd\(/g) || []).length >= 3);
  /* 끊김 감지 */
  const row = (o) => Object.assign(['k' + 'd'.repeat(32), 'x', 1, '', '2026-12-01', '2026-12-23', '', '{}', ''], o || {});
  const dyL = ['2026-12-24', '2026-12-25', '2026-12-26'].map(d => ({ day: d, status: 'accepted', mid: 'daily-' + d.replace(/-/g, '') + '-v1' }));
  check('(4) 마지막 도착(12-23) 뒤 공용 원고 3일 보냄 · 도착 없음 → stale', stale(row(), dyL, [], 'd'.repeat(32)).stale === 1 && stale(row(), dyL, [], 'd'.repeat(32)).miss === 3);
  check('(4) 2일이면 아직 아님', stale(row(), dyL.slice(0, 2), [], 'd'.repeat(32)).stale === 0);
  check('(4) 보내지 않은 날(보류·실패)은 세지 않음', stale(row(), dyL.map(x => ({ ...x, status: 'failed' })), [], 'd'.repeat(32)).stale === 0);
  check('(4) 아침 끈 기기는 공용 원고 기준 안 셈', stale(row({ 2: 0 }), dyL, [], 'd'.repeat(32)).stale === 0);
  check('(4) 도착이 최근(12-26)이면 아님', stale(row({ 5: '2026-12-26' }), dyL, [], 'd'.repeat(32)).stale === 0);
  const omL = dyL.map(x => ({ day: x.day, status: 'accepted', mid: 'owner-x', to: ['d'.repeat(32)] }));
  check('(4) 대표 기기: 이 기기(to)로 보낸 대표 원고 3일 · 도착 없음 → stale', stale(row({ 8: 1 }), [], omL, 'd'.repeat(32)).stale === 1 && stale(row({ 8: 1 }), [], omL.map(x => ({ ...x, to: ['d'.repeat(6) + 'e'.repeat(26)] })), 'd'.repeat(32)).stale === 0);   // 앞 6자만 같은 다른 기기는 안 셈
  check('(4) 새로 켠 기기(만든날이 최근)는 만든날부터 셈', stale(row({ 4: '2026-12-26', 5: '' }), dyL, [], 'd'.repeat(32)).stale === 0);

  /* ---------- 화면(assets/asst-push.js heal) ---------- */
  const SRC = fs.readFileSync(path.join(ROOT, 'assets', 'asst-push.js'), 'utf8');
  const mkPage = (o) => {
    const store = { jdj_apush: JSON.stringify(o.saved || { id: sha('https://fcm.googleapis.com/fcm/send/old'), m: 1, kv: 1, h: '2026-01-01', ep: 'old' }) };
    let subN = 0, cur = o.noSub ? null : { endpoint: 'https://fcm.googleapis.com/fcm/send/old', toJSON: () => ({ keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) } }), unsubscribe: async () => { calls.unsub++; cur = null; return true; } };
    const calls = { unsub: 0, sub: 0, posts: [] }, kv = { pset: o.pset || null, bad: !!o.psetBad };
    const at = async n => { if (o.hook) await o.hook(n, { kv, cur: () => cur, drop: () => { cur = null; } }); };
    const regn = { active: {}, pushManager: { getSubscription: async () => { await at('get'); return cur; }, subscribe: async () => { await at('sub'); calls.sub++; subN++; cur = { endpoint: 'https://fcm.googleapis.com/fcm/send/new' + subN, toJSON: () => ({ keys: { p256dh: 'C'.repeat(87), auth: 'b'.repeat(22) } }), unsubscribe: async () => { calls.unsub++; cur = null; return true; } }; return cur; }, permissionState: async () => 'granted' } };
    const win = {
      localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { if (o.quota) throw Error('QuotaExceededError'); store[k] = String(v); }, removeItem: k => { delete store[k]; } },
      JDJ_ATHREAD: { kvSet: async (k, v) => { kv[k] = v; return true; }, kvPeek: async k => kv.bad ? undefined : kv[k] || null }, JDJ_AGENTS: { api: 'https://script.google.com/macros/s/TEST/exec' }, JDJ_SITE: { PUSH_PUBLIC_KEY: 'BAAA' }, JDJ_BASE: { SITE: '/jangdaejang-calc/' },
      PushManager: function () {}, Notification: { permission: o.perm || 'granted', requestPermission: async () => o.perm || 'granted' }, caches: { keys: async () => ['jdj-v1040'] }, matchMedia: () => ({ matches: false }),
      crypto: crypto.webcrypto, atob: x => Buffer.from(x, 'base64').toString('binary')
    };
    const ctx = { atob: win.atob, Notification: win.Notification, PushManager: win.PushManager, window: win, navigator: { userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/159', serviceWorker: { getRegistration: async () => regn, register: async () => regn, ready: Promise.resolve(regn) } }, fetch: async (u, op) => { const b = JSON.parse(op.body); calls.posts.push(b); if (b.action === 'pushSub') await at('post'); const r = o.server(b, calls.posts.length); if (b.action === 'pushSub') await at('posted'); return { json: async () => r }; }, TextEncoder, Uint8Array, Promise, JSON, Date, Math, String, Number, Array, Object, Buffer, console, setTimeout, module: { exports: {} } };
    ctx.globalThis = win; Object.assign(win, { navigator: ctx.navigator, fetch: ctx.fetch, TextEncoder });
    vm.createContext(ctx); vm.runInContext(SRC.replace(/\}\)\(typeof window !== 'undefined' \? window : globalThis\);\s*$/, '})(window);'), ctx);
    return { P: win.JDJ_APUSH, calls, store, kv };
  };
  /* (1) 매일 첫 열기: 조용히 서버와 맞춤 */
  let pg = mkPage({ server: (b) => ({ ok: true, id: sha(b.e), o: 0, k: 1 }) });
  let r = await pg.P.heal();
  check('(1) 허용 상태 · 하루 첫 열기 → 조용히 서버에 다시 알림(prev 함께) · 구독은 그대로', r.ok && r.act === 'sync' && pg.calls.posts.length === 1 && pg.calls.posts[0].prev === sha('https://fcm.googleapis.com/fcm/send/old') && pg.calls.unsub === 0 && pg.calls.sub === 0, [r, pg.calls]);
  r = await pg.P.heal();
  check('(1) 같은 날 두 번째 열기는 서버를 부르지 않음', r.act === 'none' && pg.calls.posts.length === 1, [r, pg.calls.posts.length]);
  /* (1) 구독이 사라졌으면 다시 구독 */
  pg = mkPage({ noSub: true, server: (b) => ({ ok: true, id: sha(b.e) }) });
  r = await pg.P.heal();
  check('(1) 브라우저 구독이 사라짐 → 사용자 조작 없이 다시 구독·서버 갱신', r.ok && r.act === 'resub' && pg.calls.sub === 1 && pg.calls.posts.length === 1, [r, pg.calls]);
  /* 알림의 [여기서는 그만 받기](#1017) 뒤 화면을 열면: 허용이 그대로여도 다시 구독하지 않고 기록 정리 · 다시 켠(번호가 다른) 기기는 그대로 계속 */
  pg = mkPage({ noSub: true, server: () => ({ ok: true }) }); pg.kv.pstop = Date.now(); await pg.P.tend();
  check('그만 받기 뒤 열어도 다시 켜지지 않음', pg.calls.sub === 0 && !pg.calls.posts.some(b => b.action === 'pushSub') && !pg.P.state().on, [pg.calls, pg.store]);
  { const nid = sha('https://fcm.googleapis.com/fcm/send/rotated'); pg = mkPage({ noSub: true, pset: { id: nid, a: 'a'.repeat(22), vk: '' }, server: () => ({ ok: true }) }); pg.kv.pstop = Date.now(); await pg.P.tend();
    check('화면이 닫힌 사이 주소가 바뀐 뒤 그만 받기를 눌러도 다시 켜지지 않음', pg.calls.sub === 0 && !pg.calls.posts.some(b => b.action === 'pushSub') && !pg.P.state().on, pg.calls); }
  { pg = mkPage({ noSub: true, server: b => ({ ok: true, id: sha(b.e), k: 1 }) }); pg.kv.pstop = Date.now() - 1000; await pg.P.tend(); const n0 = pg.calls.sub, on0 = pg.P.state().on; await pg.P.subscribe({ morning: true }, false); await pg.P.tend();
    check('구독이 이미 사라진 뒤 누른 그만 받기도 지킴 · 직접 다시 켜면 계속 받음', n0 === 0 && !on0 && pg.P.state().on, [n0, on0, pg.calls]); }
  { pg = mkPage({ server: b => ({ ok: true, id: sha(b.e), k: 1 }) }); pg.kv.pstop = Date.now() - 1000; const z = await pg.P.subscribe({ morning: true }, false); await pg.P.tend();
    check('그만 받기 뒤 같은 주소로 직접 다시 켜면 계속 받음(구독 해지가 실패했던 기기)', z.ok && pg.P.state().on && pg.calls.unsub === 0, [z, pg.calls]); }
  /* 8296266656: 표시를 읽지 못하면 '안 눌렀다'고 보지 않음 — 이번에는 다시 연결하지 않고 다음에 열 때 다시 봄 */
  { pg = mkPage({ noSub: true, server: b => ({ ok: true, id: sha(b.e), k: 1 }) }); pg.kv.pstop = Date.now(); pg.kv.bad = 1; await pg.P.tend(); const n = pg.calls.sub, p0 = pg.calls.posts.filter(b => b.action === 'pushSub').length; pg.kv.bad = 0; await pg.P.tend(); check('그만 받기 표시를 못 읽는 동안에는 다시 구독하지 않음 · 읽히면 그만 받기를 지킴', n === 0 && p0 === 0 && pg.calls.sub === 0 && !pg.P.state().on, [n, p0, pg.calls]); }
  /* 8308154700: 화면이 저절로 다시 연결하는 도중 어느 순간에 [여기서는 그만 받기]를 눌러도 끝나면 꺼져 있음(구독 0 · 서버 줄 0). 도중에 표시를 읽지 못하게 되어도 새로 등록하지 않음 */
  for (const noSub of [0, 1]) for (const [pt, nth] of [['get', 1], ['get', 2], ['get', 3], ['sub', 1], ['post', 1], ['posted', 1]]) for (const how of ['그만 받기', '읽기 실패']) { if (how === '읽기 실패' && /post/.test(pt) || !noSub && pt === 'sub') continue; const rows = new Set(noSub ? [] : ['https://fcm.googleapis.com/fcm/send/old']); let c = 0, hit = 0, end = null;
    pg = mkPage({ noSub, server: b => { if (b.action === 'pushSub') rows.add(b.e); if (b.action === 'pushUnsub' && b.e) rows.delete(b.e); return { ok: true, id: b.e ? sha(b.e) : '', k: 1 }; }, hook: async (n, x) => { end = x; if (n !== pt || ++c !== nth || hit) return; hit = 1; if (how === '읽기 실패') { x.kv.bad = 1; return; } x.kv.pstop = Date.now(); x.kv.poff = 1; const u = x.cur(); if (u) { rows.delete(u.endpoint); x.drop(); } } });
    await pg.P.tend(); const n = pg.calls.posts.filter(b => b.action === 'pushSub').length, ok = how === '그만 받기' ? !rows.size && !end.cur() && !pg.P.state().on : n === 0 && (noSub ? !end.cur() : !!end.cur()); check('다시 연결하는 도중(' + pt + nth + (noSub ? ' · 구독 없음' : '') + ') ' + how + ' → ' + (how === '그만 받기' ? '끝나면 꺼져 있음' : '새로 등록하지 않음'), !hit || ok, [[...rows], n, pg.calls.sub, pg.P.state().on, !!end.cur()]); if (!hit && nth === 1) check('(대조) 그 순간을 지남: ' + pt, false); }
  { pg = mkPage({ noSub: true, server: b => ({ ok: true, id: sha(b.e), k: 1 }) }); pg.kv.pstop = Date.now() - 1000; await pg.P.subscribe({ morning: true }, false); const on = pg.P.state().on; await pg.P.tend(); check('직접 다시 켜면 예전 그만 받기를 따르지 않음(표시를 지우지 않고 번호로 견줌)', on && pg.P.state().on && pg.calls.unsub === 0, pg.kv); }
  pg = mkPage({ server: b => ({ ok: true, id: sha(b.e), k: 1 }) }); pg.kv.pstop = Date.now() - 5000; { const z = JSON.parse(pg.store.jdj_apush); z.on = Date.now(); pg.store.jdj_apush = JSON.stringify(z); } await pg.P.tend();
  check('예전에 그만 받기를 눌렀어도 그 뒤 다시 켠 기기는 계속 받음', pg.P.state().on && pg.calls.unsub === 0 && pg.calls.posts.some(b => b.action === 'pushSub'), pg.calls);
  /* (3) 서버가 만료(gone) → 한 번 새로 구독 */
  pg = mkPage({ server: (b, n) => n === 1 ? { ok: false, gone: 1, code: 'gone' } : { ok: true, id: sha(b.e) } });
  r = await pg.P.heal();
  check('(3) 서버 gone → 예전 구독 끊고 새 주소로 다시(예전 번호 prev) · 결과 resub', r.ok && r.act === 'resub' && pg.calls.unsub === 1 && pg.calls.sub === 1 && pg.calls.posts.length === 2 && pg.calls.posts[1].e !== pg.calls.posts[0].e && !!pg.calls.posts[1].prev, [r, pg.calls]);
  pg = mkPage({ server: () => ({ ok: false, gone: 1 }) });
  r = await pg.P.heal();
  check('(3) 새 주소도 gone 이면 한 번에서 멈춤(무한 반복 없음)', r.ok === false && r.why === 'server' && pg.calls.posts.length === 2, [r, pg.calls.posts.length]);
  /* (4) stale → 결과에 표시, [다시 켜기] = repair */
  pg = mkPage({ server: (b) => ({ ok: true, id: sha(b.e), stale: 1, miss: 3 }) });
  r = await pg.P.heal();
  check('(4) 서버 stale → heal 결과 stale:1', r.ok && r.stale === 1, r);
  pg = mkPage({ server: (b, n) => ({ ok: true, id: sha(b.e), stale: n === 1 ? 1 : 0 }) }); r = await pg.P.tend();
  check('(4) 며칠째 도착 기록 없음 → 묻지 않고 새 주소로 다시 · 아침 설정 유지', r.ok && r.act === 'renew' && pg.calls.unsub === 1 && pg.calls.sub === 1 && pg.calls.posts[1].m === 1, [r, pg.calls]);
  pg = mkPage({ server: (b) => ({ ok: true, id: sha(b.e), stale: 1 }) }); await pg.P.tend(); const st1 = JSON.parse(pg.store.jdj_apush); st1.h = '2026-01-01'; pg.store.jdj_apush = JSON.stringify(st1); await pg.P.tend(); check('(4) 자동 재연결은 7일에 한 번까지', pg.calls.sub === 1, pg.calls);
  /* 새 주소로 바꿨는데 서버에 못 알림(ChatGPT #881) */
  for (const [n, o2] of [['끊김 자동 재연결 중 통신 실패', {}], ['구독이 사라져 새로 만들었는데 통신 실패', { noSub: true }]]) { let down = false; pg = mkPage(Object.assign({ server: (b, k) => { if (o2.noSub ? !down && k === 1 : !down && k === 2) { throw Error('net'); } return { ok: true, id: sha(b.e), stale: !o2.noSub && k === 1 ? 1 : 0 }; } }, o2)); await pg.P.tend(); check(n + ' → 받는 중으로 두지 않음', pg.P.state().bad === true, pg.P.state()); down = true; r = await pg.P.tend(); check(n + ' → 다음에 열면 저절로 회복', r.ok && pg.P.state().bad === false, [r, pg.P.state()]); }
  { let down = false; pg = mkPage({ saved: { id: sha('https://fcm.googleapis.com/fcm/send/before'), m: 1, kv: 1, h: '2026-01-01', ep: 'before', a: 'z'.repeat(22) }, server: b => { if (!down) throw Error('net'); return { ok: true, id: sha(b.e) }; } }); await pg.P.tend(); check('휴대폰이 스스로 주소를 바꾼 뒤 통신 실패 → 받는 중으로 두지 않음', pg.P.state().bad === true, pg.P.state()); down = true; r = await pg.P.tend(); check('그 뒤 다시 열면 저절로 회복', r.ok && !pg.P.state().bad, [r, pg.P.state()]); }
  pg = mkPage({ saved: { id: sha('https://fcm.googleapis.com/fcm/send/old'), m: 1, kv: 1, h: '2026-01-01', ep: 'https://fcm.googleapis.com/fcm/send/old'.slice(-24) }, server: () => { throw Error('net'); } }); await pg.P.tend(); check('주소 그대로 + 통신만 끊김 → 그대로 받는 중', pg.P.state().on && !pg.P.state().bad, pg.P.state());
  /* 끄기: 화면 → 서버 전체 길(ChatGPT #881). 서버가 지웠다고 답해야만 끝난 것으로 */
  for (const [n, f1] of [['서버가 기록 삭제 실패', () => ({ ok: false, code: 'trace' })], ['통신 끊김', () => { throw Error('net'); }]]) {
    let bad = true; const EO2 = 'https://fcm.googleapis.com/fcm/send/old'; pg = mkPage({ saved: { id: sha(EO2), m: 1, kv: 1, h: '2026-01-01', ep: EO2.slice(-24) }, server: b => b.action !== 'pushUnsub' ? { ok: true, id: sha(b.e) } : bad ? f1() : { ok: true } });
    r = await pg.P.unsubscribe(); check('끄기 · ' + n + ' → 기기는 바로 끊고, 서버는 아직이라고 답', r.ok && r.srv === false && r.later && !pg.P.state().on && pg.calls.unsub === 1 && pg.P.offLeft() === 1, [r, pg.calls]);
    r = await pg.P.unsubscribe(); check('끄기 다시 눌러도 끝났다고 하지 않음 · ' + n, r.srv === false && pg.P.offLeft() === 1, r); bad = false; await pg.P.tend(); check('앱을 다시 열면 저절로 지움 · 새로 구독하지 않음 · ' + n, pg.P.offLeft() === 0 && pg.calls.sub === 0 && pg.calls.posts.slice(-1)[0].action === 'pushUnsub' && pg.calls.posts.slice(-1)[0].e === EO2, pg.calls.posts); }
  /* 화면(실제 asst-push.js) ↔ 서버(실제 pushUnsub)를 이어서: 주소를 잃거나 바뀐 뒤 끄기 · 저장 공간 꽉 참 */
  { const EO2 = 'https://fcm.googleapis.com/fcm/send/old', EB = EP('before-rotate'), full3 = (x, ids) => { x.props.PUSH_DG = JSON.stringify(Object.fromEntries(ids.map(i => [i.slice(0, 6), [1, 'a']]))); x.arr = ids.map(i => 'k' + i); }, clean = x => !x.rows.length && !x.arr.length && x.props.PUSH_DG === '{}';
    const sv = x => b => b.action === 'pushUnsub' ? x.api.pushUnsub(b) : x.api.pushSub(b), sd = (e, a) => ({ id: sha(e), m: 1, kv: 1, h: '2026-01-01', ep: e.slice(-24), a });
    let X = mk([R(EB, K1, 1)], { open: true }); full3(X, [sha(EB)]); pg = mkPage({ noSub: true, saved: sd(EB, K1.a), server: sv(X) }); r = await pg.P.unsubscribe(); check('구독을 잃은 뒤 끄기 → 증명으로 서버 줄·기록까지 지움 · 새로 구독 안 함', r.srv === true && clean(X) && pg.calls.sub === 0, [r, X.rows, X.props]);
    X = mk([R(EB, K1, 1)], { open: true }); full3(X, [sha(EB)]); pg = mkPage({ saved: sd(EB, K1.a), server: sv(X) }); r = await pg.P.unsubscribe(); check('주소가 바뀐 뒤 끄기 → 예전 줄까지 지움', r.srv === true && clean(X) && pg.calls.posts.length === 2, [r, X.rows, X.props]);
    X = mk([R(EB, K1, 1)], { open: true }); full3(X, [sha(EB)]); pg = mkPage({ noSub: true, saved: sd(EB, K2.a), server: sv(X) }); r = await pg.P.unsubscribe(); check('증명이 틀리면 남의 줄을 지우지 않고 지웠다고도 하지 않음', r.srv === false && X.rows.length === 1, [r, X.rows]);
    X = mk([R(EB, K1, 1)], { open: true }); pg = mkPage({ noSub: true, saved: sd(EB, undefined), server: sv(X) }); r = await pg.P.unsubscribe(); check('증명값이 없는 옛 기기 → 지웠다고 하지 않음 · 자동으로 된다고도 하지 않음', r.srv === false && !r.later && X.rows.length === 1, r);
    check('번호만으로는 못 지움', X.api.pushUnsub({ id: sha(EB) }).ok === false && X.rows.length === 1 && X.api.pushUnsub({ id: sha(EB), pd: full(K1.a + '|' + 'off|' + sha(O)) }).ok === false);
    X = mk([R(EO2, K1, 1)], { open: true }); full3(X, [sha(EO2)]); X.propFail = 1; pg = mkPage({ saved: sd(EO2, K1.a), quota: true, server: sv(X) }); r = await pg.P.unsubscribe(); check('저장 공간 꽉 참 + 서버 실패 → 지웠다고도, 자동으로 된다고도 하지 않음', r.srv === false && r.later === false && pg.calls.posts.length === 1, r);
    X = mk([R(EO2, K1, 1)], { open: true }); full3(X, [sha(EO2)]); pg = mkPage({ saved: sd(EO2, K1.a), quota: true, server: sv(X) }); r = await pg.P.unsubscribe(); check('저장 공간 꽉 참 + 서버 정상 → 바로 요청해 지움', r.srv === true && clean(X) && pg.calls.posts.length === 1, [r, X.rows]);
    /* 만료(410)로 줄이 먼저 지워진 뒤 끄기 */
    X = mk([R(EB, K1, 1)], { open: true }); full3(X, [sha(EB)]); X.propFail = 1; X.api.pushDone({ gone: [sha(EB)] }); check('만료 정리: 기록을 못 지우면 줄을 남김', X.rows.length === 1); X.propFail = 0; X.api.pushDone({ gone: [sha(EB)] }); check('만료 정리: 기록과 줄을 함께 지움', clean(X), [X.rows, X.props]);
    X = mk([], { open: true }); full3(X, [sha(EB)]); pg = mkPage({ noSub: true, saved: sd(EB, K1.a), server: sv(X) }); r = await pg.P.unsubscribe(); check('줄은 없는데 옛 기록이 남음 → 지웠다고 하지 않음 · 다음 화면에서 되풀이하지 않음', r.srv === false && !r.later && pg.P.offLeft() === 0, r); r = await pg.P.unsubscribe(); check('다시 눌러도 지웠다고 하지 않음', r.srv === false && !r.later, r);
    /* 서비스 워커가 O→N 으로 바꿔 둔 뒤 구독을 잃음: 화면 저장소는 O, kv/pset 은 N */
    const E3 = EP('sw-new'), pset = { id: sha(E3), a: K2.a, vk: '' };
    X = mk([R(E3, K2, 1)], { open: true }); full3(X, [sha(E3)]); pg = mkPage({ noSub: true, saved: sd(EB, K1.a), pset, server: sv(X) }); r = await pg.P.unsubscribe(); check('서비스 워커가 바꿔 둔 새 줄까지 지움', r.srv === true && clean(X) && pg.calls.sub === 0, [r, X.rows, X.props]);
    X = mk([R(E3, K2, 1)], { open: true }); pg = mkPage({ noSub: true, saved: sd(EB, K1.a), pset: { id: sha(E3), a: K1.a }, server: sv(X) }); r = await pg.P.unsubscribe(); check('새 줄 증명이 틀리면 지웠다고 하지 않음', r.srv === false && X.rows.length === 1, r);
    X = mk([R(E3, K2, 1)], { open: true }); full3(X, [sha(E3)]); pg = mkPage({ noSub: true, saved: sd(EB, K1.a), pset, psetBad: true, server: sv(X) }); r = await pg.P.unsubscribe(); check('기기 저장소를 못 읽으면 완료라 하지 않고 그 값도 지우지 않음', r.srv === false && r.later === true && pg.kv.pset === pset && X.rows.length === 1, [r, pg.kv]);
    r = await pg.P.unsubscribe(); check('계속 못 읽으면 다시 눌러도 완료 아님', r.srv === false && X.rows.length === 1, r); pg.kv.bad = false; await pg.P.tend(); check('읽히면 앱을 열 때 마저 지움 · 새로 구독 안 함', clean(X) && pg.kv.pset === null && pg.calls.sub === 0 && !pg.store.jdj_apush_offp, [X.rows, X.props, pg.store]);
    /* 서비스 워커가 옮긴 응답을 받기 전에 끔 → 그 뒤 서비스 워커 삭제가 실패해 pset 만 남음 → 앱을 열면 마저 지움(ChatGPT #881) */
    X = mk([R(E3, K2, 1)], { open: true }); full3(X, [sha(E3)]); pg = mkPage({ noSub: true, saved: sd(EB, K1.a), pset: { id: sha(EB), a: K1.a }, server: sv(X) }); pg.kv.pmv = Date.now(); r = await pg.P.unsubscribe(); check('옮기는 중에 끔 → 아직이라고 함', r.srv === false && r.later === true && pg.kv.poff === 1, r);
    pg.kv.pmv = 0; pg.kv.pset = pset; await pg.P.tend(); check('앱을 다시 열면 늦게 옮겨진 줄·기록까지 지움', clean(X) && pg.calls.sub === 0 && pg.kv.pset === null, [X.rows, X.props]);
    X = mk([R(E3, K2, 1)], { open: true }); full3(X, [sha(E3)]); pg = mkPage({ noSub: true, saved: sd(EB, K1.a), pset: { id: sha(EB), a: K1.a }, server: sv(X) }); await pg.P.unsubscribe(); pg.kv.pset = pset; await pg.P.tend(); check('끈 뒤 남은 새 번호는 앱을 열 때 저절로 지움', clean(X) && pg.calls.sub === 0, [X.rows, X.props]); const np = pg.calls.posts.length; await pg.P.tend(); check('다 지운 뒤에는 더 묻지 않음', pg.calls.posts.length === np);
    /* 서비스 워커의 O→N 옮기기와 화면 끄기가 겹침: 옮기기 요청이 끄기의 어느 틈에 끼어도 서버에 줄이 남지 않음 */
    for (let slot = 0; slot <= 3; slot++) { X = mk([R(EB, K1, 1)], { open: true }); full3(X, [sha(EB)]); let n0 = 0; const move = () => X.api.pushSub({ e: EO2, m: 1, g: [], pv: 0, chg: 1, prev: sha(EB), k: { p: 'B'.repeat(87), a: 'a'.repeat(22) }, pf: pf(K1, EO2) }), base = sv(X); if (slot === 0) move(); pg = mkPage({ saved: sd(EB, K1.a), pset: { id: sha(EB), a: K1.a }, server: b => { const z = base(b); if (++n0 === slot) move(); return z; } }); r = await pg.P.unsubscribe(); check('겹침 ' + slot + ': 끄기 뒤 서버 줄·기록 0', !X.rows.length && (slot > 2 || r.srv === true), [slot, r, X.rows, n0]); if (slot === 3) X.rows.length = 0; }
    X = mk([R(EB, K1, 1)], { open: true }); full3(X, [sha(EB)]); X.propFail = 1; pg = mkPage({ noSub: true, saved: sd(EB, K1.a), server: sv(X) }); r = await pg.P.unsubscribe(); check('잃은 뒤 끄기 + 서버 실패 → 다음에 저절로', r.srv === false && r.later === true, r); X.propFail = 0; await pg.P.tend(); check('다시 열면 증명으로 마저 지움', clean(X) && pg.P.offLeft() === 0 && pg.calls.sub === 0, [X.rows, X.props]); }
  pg = mkPage({ server: () => ({ ok: true }) }); r = await pg.P.unsubscribe(); check('끄기 정상 → 서버까지 지움', r.srv === true && pg.P.offLeft() === 0 && !pg.P.state().on, r);
  /* 허용이 꺼졌거나 알림을 켠 적 없으면 아무것도 안 함 */
  pg = mkPage({ perm: 'denied', server: () => ({ ok: true }) });
  r = await pg.P.heal();
  check('허용이 꺼진 기기는 건드리지 않음(권한을 묻지 않음)', r.act === 'none' && pg.calls.posts.length === 0);
  pg = mkPage({ noSub: true, saved: {}, server: () => ({ ok: true }) });
  r = await pg.P.heal();
  check('알림을 켠 적 없는 기기는 새로 구독하지 않음', r.act === 'none' && pg.calls.sub === 0);

  /* ---------- 서비스 워커 ---------- */
  const SW = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const ev = {}, posts = [];
  const oldEp = 'https://fcm.googleapis.com/fcm/send/sw-old', newEp = 'https://fcm.googleapis.com/fcm/send/sw-new';
  const ctx = { self: null, console, URL, TextEncoder, crypto: crypto.webcrypto, AbortSignal, Uint8Array, atob: x => Buffer.from(x, 'base64').toString('binary'), setTimeout, clearTimeout, location: new URL('https://chrisjangdaejang-ux.github.io/jangdaejang-calc/sw.js'), importScripts(u) { if (/ack-queue/.test(u)) vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/ack-queue.js'), 'utf8'), ctx); }, caches: { open: async () => ({}), keys: async () => [] }, indexedDB: { open() { return {}; } },
    fetch: async (u, o) => { if (/agents\.js$/.test(String(u))) return { text: async () => "const API = 'https://script.google.com/macros/s/TEST/exec';" }; posts.push(JSON.parse(o.body)); return { ok: true, json: async () => ({ ok: true }) }; } };
  ctx.self = { location: ctx.location, addEventListener: (n, f) => { ev[n] = f; }, registration: { pushManager: { getSubscription: async () => null } }, clients: { claim() {}, matchAll: async () => [] }, skipWaiting() {} };
  vm.createContext(ctx); vm.runInContext(SW, ctx);
  let w = null;
  const OA = 'a'.repeat(22), NA = 'n'.repeat(22), fire = async (e, pset) => { posts.length = 0; const kv = { pset }; ctx.kvGet = async k => k in kv ? kv[k] : null; ctx.asstPut = async (k, v) => { kv[k] = v; return true; }; vm.runInContext('kvGet=globalThis.__g;asstPut=globalThis.__p;', Object.assign(ctx, { __g: ctx.kvGet, __p: ctx.asstPut })); ev.pushsubscriptionchange(Object.assign({ waitUntil: p => { w = p; } }, e)); await w; return kv; };
  const NS = { endpoint: newEp, toJSON: () => ({ keys: { p256dh: 'p', auth: NA } }) }, okPost = () => posts.length === 1 && posts[0].e === newEp && posts[0].prev === sha(oldEp) && posts[0].chg === 1 && posts[0].pf === full(OA + '|' + newEp);
  await fire({ oldSubscription: { endpoint: oldEp, options: {}, toJSON: () => ({ keys: { auth: OA } }) }, newSubscription: NS }, null); check('(2) 서비스 워커: 새 주소 + 예전 번호 + 같은 기기 증명', okPost(), posts);
  await fire({ oldSubscription: null, newSubscription: NS }, { id: sha(oldEp), a: OA, vk: '' }); check('(2) 브라우저가 예전 구독을 안 알려 줘도 기기에 남긴 값으로 증명', okPost(), posts);
  check('auth 값은 보내지 않음(예전 것)', !JSON.stringify(posts).includes(OA));
  { const base = { oldSubscription: null, newSubscription: Object.assign({ unsubscribe: async () => { offN++; return true; } }, NS) }; let offN = 0;
    const run = async (when, uok) => { posts.length = 0; offN = 0; const kv = { pset: { id: sha(oldEp), a: OA, vk: '' }, poff: when === 'before' ? 1 : null }; ctx.__g = async k => k in kv ? kv[k] : null; ctx.__p = async (k, v) => { kv[k] = v; return true; }; vm.runInContext('kvGet=globalThis.__g;asstPut=globalThis.__p;', ctx); const f0 = ctx.fetch; ctx.fetch = async (u, o) => { if (/agents\.js$/.test(String(u))) return f0(u, o); const b = JSON.parse(o.body); posts.push(b); if (b.action === 'pushSub' && /during|lost/.test(when)) kv.poff = 1; if (when === 'lost') throw Error('응답 유실'); return { ok: true, json: async () => b.action === 'pushUnsub' ? { ok: uok } : { ok: true, id: sha(b.e) } }; }; ev.pushsubscriptionchange(Object.assign({ waitUntil: p => { w = p; } }, base)); await w; ctx.fetch = f0; return kv; };
    let kv = await run('before', true); check('끈 뒤에는 서비스 워커가 자동으로 잇지 않음', posts.length === 0, posts); kv = await run('during', true); check('옮기는 사이 끔 → 서비스 워커가 방금 줄을 지우고 구독도 끊음', posts.length === 2 && posts[1].action === 'pushUnsub' && posts[1].e === newEp && offN === 1 && kv.pset.id === sha(oldEp), [posts, kv]);
    kv = await run('during', false); check('그 삭제가 실패하면 새 번호를 남겨 화면이 마저 지우게', kv.pset.id === sha(newEp) && kv.pset.a === NA, kv); kv = await run('lost', false); check('서버는 옮겼는데 응답만 잃고 삭제도 실패 → 새 번호를 스스로 계산해 남김', kv.pset.id === sha(newEp) && kv.pset.a === NA && !kv.pmv, kv);
    { const X = mk([R(newEp, { p: K2.p, a: NA }, 1)], { open: true }); pg = mkPage({ noSub: true, saved: {}, pset: kv.pset, server: b => X.api.pushUnsub(b) }); pg.kv.poff = 1; await pg.P.tend(); check('→ 앱을 다시 열면 그 줄까지 지움', !X.rows.length && pg.calls.sub === 0, X.rows); r = await pg.P.unsubscribe(); check('→ 그 뒤에야 다 지웠다고 함', r.srv === true, r); } kv = await run('no', true); check('끄지 않았으면 그대로 이어받음', posts.length === 1 && kv.pset.id === sha(newEp), [posts, kv]); }
  /* 8308154700: 뒤늦은 주소 바뀜 — 껐거나 껐는지 읽지 못하면 새로 구독하지도, 서버에 알리지도 않음. 도중에 꺼도 새 구독을 남기지 않음 */
  { const P0 = ctx.self.registration.pushManager, VK = 'A'.repeat(87); for (const mode of ['껐음', '읽기 예외', '읽기 오류', '읽기 멈춤', '구독하는 사이 끔', '(대조) 안 껐음']) for (const given of [0, 1]) { posts.length = 0; let subs = 0, cur = null, uns = 0; const mkS = ep => ({ endpoint: ep, toJSON: () => ({ keys: { p256dh: 'p', auth: NA } }), unsubscribe: async () => { uns++; cur = null; return true; } }), kv = { pset: { id: sha(oldEp), a: OA, vk: VK }, poff: mode === '껐음' ? 1 : null };
    ctx.__g = async (k, strict) => { if (k === 'poff' && /^읽기/.test(mode)) { if (mode === '읽기 예외') throw Error('x'); if (mode === '읽기 멈춤') return new Promise(() => {}); return strict ? undefined : null; } return k in kv ? kv[k] : null; }; ctx.__p = async (k, v) => { kv[k] = v; return true; }; vm.runInContext('kvGet=globalThis.__g;asstPut=globalThis.__p;', ctx);
    ctx.self.registration.pushManager = { getSubscription: async () => cur, subscribe: async () => { subs++; if (mode === '구독하는 사이 끔') kv.poff = 1; cur = mkS(newEp); return cur; } }; if (given) cur = mkS(newEp); if (given && mode === '구독하는 사이 끔') continue; const e0 = { oldSubscription: null, newSubscription: given ? cur : null }; ev.pushsubscriptionchange(Object.assign({ waitUntil: p => { w = p; } }, e0)); await w;
    const reg = posts.filter(b => b.action === 'pushSub').length, ok = /대조/.test(mode) ? reg === 1 && !!cur && subs === (given ? 0 : 1) : reg === 0 && (mode === '구독하는 사이 끔' ? subs === 1 && !cur : subs === 0) && (mode !== '껐음' || !cur); check('뒤늦은 주소 바뀜(' + mode + (given ? ' · 브라우저가 새 구독을 줌' : '') + ')', ok, [posts, subs, uns, !!cur]); } ctx.self.registration.pushManager = P0; }
  await fire({ oldSubscription: null, newSubscription: NS }, null); check('(2) 증명할 값이 없으면 아무것도 안 보냄(앱 열 때 맞춤)', posts.length === 0, posts);
  check('(5) 서비스 워커 설치·새 판 켜기(install·activate)에서 구독을 끊지 않음', !/unsubscribe\(/.test(SW.slice(SW.indexOf("addEventListener('install'"), SW.indexOf("addEventListener('fetch'"))) && !/pushManager\.subscribe|unsubscribe/.test(SW.slice(0, SW.indexOf("addEventListener('fetch'"))));
  check('(5) 서비스 워커 등록 주소·범위가 판마다 같음(구독은 등록에 붙어 있어 판이 바뀌어도 유지)', /register\(JB\.SITE \+ 'sw\.js', \{ scope: JB\.SITE \}\)/.test(SRC));

  /* 8308566390: 화면(다시 연결)·서비스 워커(주소 바뀜·그만 받기)·서버를 한 휴대폰처럼 함께 돌림. 어느 순간에 눌러도, 그 뒤 기기 저장소를 못 읽게 되어도
     '껐어요'라고 했으면 서버 줄 0(또는 구독 0)이고 화면도 켜졌다고 하지 않음. 못 껐으면 못 껐다고 함. 자물쇠(navigator.locks)가 있는 브라우저와 없는 브라우저 모두 */
  const tick = () => new Promise(r => setTimeout(r, 0)), settle = async () => { for (let i = 0; i < 40; i++) await tick(); };
  const mkLocks = () => { let q = Promise.resolve(), held = 0; return { max: () => mx, request: (n, o, f) => { const sg = o && o.signal; let dead = 0; const run = q.then(async () => { if (dead) return; held++; mx = Math.max(mx, held); try { return await f(); } finally { held--; } }); q = run.catch(() => {}); return sg ? Promise.race([run, new Promise((_, no) => sg.addEventListener('abort', () => { dead = 1; no(Error('abort')); }))]) : run; } }; }; let mx = 0;
  const phone = (o) => {
    const S = mk([R(o.ep, { p: K1.p, a: OA }, 1)], { open: true }), kv = { pset: { id: sha(o.ep), a: OA, vk: 'A'.repeat(87) } }, L = o.locks ? mkLocks() : null, D = { bad: 0, cur: null, n: 0, shown: [], unOk: o.unOk !== 0, posts: [], skew: 0 }; class FD extends Date { static now() { return D.still || Date.now() + D.skew; } }
    const at = async k => { if (D.hook) await D.hook(k); }, sub = (ep, a) => { const x = { endpoint: ep, options: {}, toJSON: () => ({ keys: { p256dh: K2.p, auth: a } }), unsubscribe: async () => { if (!D.unOk) return false; if (D.cur === x) D.cur = null; return true; } }; return x; };
    D.sub = sub; D.cur = o.noSub ? null : sub(o.cur || o.ep, o.cur ? K2.a : OA); const pm = { getSubscription: async () => { await at('get'); return D.cur; }, subscribe: async () => { await at('sub'); D.cur = sub(EP('re' + ++D.n), K2.a); return D.cur; }, permissionState: async () => 'granted' };
    const net = async (u, op) => { if (/agents\.js/.test(String(u))) return { text: async () => "const API = 'https://script.google.com/macros/s/TEST/exec';" }; const b = JSON.parse(op.body); D.posts.push(b); await at('pre:' + b.action); const r = b.action === 'pushSub' ? S.api.pushSub(b) : b.action === 'pushUnsub' ? S.api.pushUnsub(b) : { ok: true }; await at('post:' + b.action); return { ok: true, json: async () => r }; };
    const pg = mkPage({ server: () => ({ ok: true }), saved: { id: sha(o.ep), m: 1, kv: 1, h: '2026-01-01', ep: o.ep.slice(-24), a: OA } }), nav = { userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/159', serviceWorker: {} }; if (L) nav.locks = L;
    const regn = { active: {}, pushManager: pm }; nav.serviceWorker = { getRegistration: async () => regn, register: async () => regn, ready: Promise.resolve(regn) };
    const mkP = () => { const win = { localStorage: { getItem: k => (k in pg.store ? pg.store[k] : null), setItem: (k, v) => { if (D.full === k || D.full === '모두') throw Error('QuotaExceededError'); pg.store[k] = String(v); }, removeItem: k => { delete pg.store[k]; } }, JDJ_ATHREAD: { kvSet: async (k, v) => { if (D.kvBad) return false; if (v == null && /^(pstop|pon|ptk)$/.test(k)) D.cleared = 1; kv[k] = v; return true; }, kvPeek: async k => { const w = k === 'pstop' && D.slow; if (w) await w; return D.bad ? undefined : kv[k] == null ? null : kv[k]; } }, JDJ_AGENTS: { api: 'https://script.google.com/macros/s/TEST/exec' }, JDJ_SITE: { PUSH_PUBLIC_KEY: 'BAAA' }, JDJ_BASE: { SITE: '/jangdaejang-calc/' }, PushManager: function () {}, Notification: { permission: 'granted', requestPermission: async () => D.perm ? D.perm() : 'granted' }, caches: { keys: async () => { await at('dg'); return ['jdj-v1040']; } }, matchMedia: () => ({ matches: false }), crypto: crypto.webcrypto, atob: x => Buffer.from(x, 'base64').toString('binary'), navigator: nav, fetch: net, TextEncoder };
    const c1 = { atob: win.atob, Notification: win.Notification, PushManager: win.PushManager, window: win, navigator: nav, fetch: net, TextEncoder, Uint8Array, Promise, JSON, Date: FD, Math, String, Number, Array, Object, Buffer, console, setTimeout: (f, ms) => setTimeout(f, ms > 2000 ? (o.wait || ms) : ms), clearTimeout, AbortController, module: { exports: {} } }; c1.globalThis = win; vm.createContext(c1); vm.runInContext(SRC.replace(/\}\)\(typeof window !== 'undefined' \? window : globalThis\);\s*$/, '})(window);'), c1); return win.JDJ_APUSH; }, atob0 = x => Buffer.from(x, 'base64').toString('binary');
    const E2 = {}, c2 = { self: null, console, Date: FD, URL, TextEncoder, crypto: crypto.webcrypto, AbortSignal, AbortController, Uint8Array, atob: atob0, setTimeout: (f, ms) => setTimeout(f, ms > 2000 ? (o.wait || ms) : ms), clearTimeout, location: ctx.location, importScripts(u) { if (/ack-queue/.test(u)) vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/ack-queue.js'), 'utf8'), c2); }, caches: { open: async () => ({}), keys: async () => [] }, indexedDB: { open() { return {}; } }, fetch: net };
    c2.self = { location: ctx.location, navigator: L ? { locks: L } : {}, addEventListener: (n, f) => { E2[n] = f; }, registration: { pushManager: pm, showNotification: async (t, x) => { D.shown.push(x.body); } }, clients: { claim() {}, matchAll: async () => [] }, skipWaiting() {} }; vm.createContext(c2); vm.runInContext(SW, c2);
    c2.__g = async (k, strict) => D.bad ? (strict ? undefined : null) : kv[k] == null ? null : kv[k]; c2.__p = async (k, v) => { if (D.putBad === k) return false; kv[k] = v; return true; }; vm.runInContext('kvGet=globalThis.__g;asstPut=globalThis.__p;', c2);
    const ev1 = (n, e) => { let p; E2[n](Object.assign({ waitUntil: x => { p = x; } }, e)); return p; };
    return Object.assign(D, { S, kv, store: pg.store, P: mkP(), P2: mkP(), clear: () => { delete pg.store.jdj_apush; }, stop: () => ev1('notificationclick', { action: 'stop', notification: { close() {}, data: {} } }), chg: old => ev1('pushsubscriptionchange', { oldSubscription: old || null, newSubscription: D.give === 0 ? null : D.cur }) });
  };
  const said = D => /이제 아침 소식을 보내지 않아요/.test(D.shown.join()), alive = D => !!D.cur && D.S.rows.some(r => r[1] === D.cur.endpoint), seenPt = {};
  for (const locks of [1, 0]) for (const who of ['다시 연결', '주소 바뀜']) for (const pt of who === '다시 연결' ? ['get', 'sub', 'dg', 'pre:pushSub', 'post:pushSub'] : ['get', 'pre:pushSub', 'post:pushSub']) for (const bad of [0, 1]) for (const unOk of [1, 0]) for (const noSub of who === '다시 연결' ? [0, 1] : [0]) {
    if (pt === 'sub' && !noSub) continue;
    const D = phone({ ep: O, cur: who === '주소 바뀜' ? N : '', locks, unOk, noSub, wait: 120 }); let hit = 0, st = null; if (pt === 'get') D.give = 0;
    /* 자물쇠가 있으면 하던 일이 끝난 뒤에 꺼지므로, 이미 열려 있던 화면의 켜짐 표시는 다음에 열 때(아래 tend) 맞춰짐 */
    /* 그 순간에 누르고, 누른 일이 끝나거나(자물쇠가 없을 때) 기다리게 된 뒤(자물쇠가 있을 때) 하던 일을 이어 감. bad: 그 뒤로 기기 저장소를 못 읽음 */
    D.hook = async k => { if (k !== pt || hit) return; hit = 1; st = D.stop(); await Promise.race([st, settle()]); if (bad) D.bad = 1; };
    await (who === '다시 연결' ? D.P.tend() : D.chg()); await st; await settle(); const ok1 = said(D) ? !alive(D) && (locks || who !== '다시 연결' || !D.P.state().on) : D.shown.length === 1; if (said(D)) seenPt['끔'] = (seenPt['끔'] || 0) + 1; else seenPt['못 끔'] = (seenPt['못 끔'] || 0) + 1;
    D.hook = null; D.bad = 0; await D.P.tend(); const end = said(D) ? (!D.cur || !unOk) && !alive(D) && !D.P.state().on : true;
    check('함께 돌림(' + (locks ? '자물쇠' : '자물쇠 없음') + ' · ' + who + ' · ' + pt + (noSub ? ' · 구독 없음' : '') + (bad ? ' · 그 뒤 저장소 못 읽음' : '') + (unOk ? '' : ' · 구독 해지 실패') + ')', hit && ok1 && end, [hit, D.shown, D.S.rows.map(r => r[1].slice(-5)), D.cur && D.cur.endpoint.slice(-5), D.P.state().on, D.posts.map(b => b.action + (b.chg ? ':chg' : ''))]); }
  for (const locks of [1, 0]) { const D = phone({ ep: O, cur: locks ? '' : N, locks, wait: 60 }); let go; const wait = new Promise(r => { go = r; }); let busy; if (locks) { D.hook = async k => { if (k === 'pre:pushSub') await wait; }; busy = D.P.tend(); } else { D.hook = async k => { if (k === 'pre:pushSub') await wait; }; busy = D.chg(); } await settle(); await D.stop(); const no = /지금은 끄지 못했어요/.test(D.shown.join()) && !said(D) && !D.kv.pstop && !D.kv.poff && D.S.rows.length === 1; go(); await busy; D.hook = null; await D.stop(); check('다른 일이 오래 안 끝나면 아무것도 바꾸지 않고 못 껐다고 함 → 끝난 뒤 다시 누르면 꺼짐 · ' + (locks ? '자물쇠' : '자물쇠 없음'), no && said(D) && !D.S.rows.length && !D.cur, [D.shown, D.kv, D.S.rows]); }
  /* 8309862499: ① 화면의 끄기가 25초를 기다리다 먼저 끔 + 그 뒤 저장소 못 읽음 → 늦은 주소 바뀜·다시 연결이 되살리지 않음 ② '옮기는 중'을 못 적으면 옮기지 않음(화면이 다 지웠다고 잘못 말하지 않게) */
  for (const who of ['주소 바뀜', '다시 연결', '켜기']) for (const unOk of [1, 0]) for (const bad of [0, 1]) for (const closed of [0, 1]) { const D = phone({ ep: O, cur: who === '주소 바뀜' ? N : '', locks: 1, unOk, wait: 60 }); if (who === '주소 바뀜') D.clear(); let go; const wait = new Promise(r => { go = r; }), on0 = D.P.state().on; D.hook = async k => { if (k === 'pre:pushSub') await wait; };
    const job = who === '주소 바뀜' ? D.chg() : who === '켜기' ? D.P.subscribe({ morning: true }, false) : D.P.tend(); await new Promise(r => setTimeout(r, 5)); await settle(); const u = await D.P2.unsubscribe(); D.skew = 25100;   /* 두 번째 창에서 끔: 25초 기다려도 차례가 안 와 '나중에' */ if (bad) D.bad = 1; go(); const z = await job; await settle(); await settle(); D.hook = null; const a1 = alive(D), o1 = D.P.state().on;
    D.bad = 0; await D.P.tend(); check('25초 넘게 걸린 ' + who + ' 사이 다른 창에서 끔 → 나중에 누른 끄기가 이김' + (bad ? ' · 저장소 못 읽음' : '') + (unOk ? '' : ' · 구독 해지 실패'), u.ok && !u.srv && u.later && !a1 && !o1 && !(who === '켜기' && z.ok) && !alive(D) && !D.P.state().on, [u, z, a1, o1, D.S.rows.map(r => r[1].slice(-5)), D.posts.map(b => b.action)]); if (closed) break; }
  { const D = phone({ ep: O, locks: 1, wait: 60 }); let go; const wait = new Promise(r => { go = r; }); D.hook = async k => { if (k === 'pre:pushUnsub') await wait; }; const off = D.P.unsubscribe(); await new Promise(r => setTimeout(r, 5)); await settle(); const z = await D.P2.subscribe({ morning: true }, false); go(); await off; await settle(); D.hook = null; check('끄기가 오래 걸리는 사이 다른 창의 켜기는 못 켰다고 함(뒤늦게 켜지지 않음) → 다시 누르면 켜짐', !z.ok && !D.S.rows.length && !D.P.state().on && (await D.P2.subscribe({ morning: true }, false)).ok && D.P.state().on && alive(D), [z, D.S.rows]); }
  { const D = phone({ ep: O, locks: 1 }), a = D.P.unsubscribe(); await tick(); await new Promise(r => setTimeout(r, 2)); const z = D.P2.subscribe({ morning: true }, false); await a; const r = await z; await settle(); check('끈 바로 뒤 다른 창에서 켬 → 켜짐(나중에 누른 쪽이 이김)', r.ok && D.P.state().on && alive(D), [r, D.S.rows]); }
  /* 8311023953: 켜기를 누르고 허용 창을 띄워 둔 사이 다른 창에서 껐으면, 나중에 허용해도 켜지지 않음(허용을 거절해도 그대로) → 그 뒤 직접 켜면 켜짐 */
  for (const locks of [1, 0]) for (const ans of ['granted', 'denied']) for (const twice of [0, 1]) { const D = phone({ ep: O, locks }); let go; const ask = new Promise(r => { go = r; }); D.perm = async () => { await ask; return ans; }; const a = D.P.subscribe({ morning: true }, false), a2 = twice ? D.P.subscribe({ morning: true }, false) : null; await new Promise(r => setTimeout(r, 5)); const u = await D.P2.unsubscribe(); await new Promise(r => setTimeout(r, 5)); go(); const z = await a; if (a2) await a2; await settle(); const off = !z.ok && !D.S.rows.length && !D.P.state().on && !alive(D) && D.kv.poff === 1; D.perm = null; const r = await D.P.subscribe({ morning: true }, false); check('허용 창을 띄워 둔 사이 다른 창에서 끔(' + ans + (twice ? ' · 두 번 누름' : '') + (locks ? '' : ' · 자물쇠 없음') + ') → 켜지지 않음 · 그 뒤 직접 켜면 켜짐', u.ok && off && r.ok && D.P.state().on && alive(D), [u, z, r, D.S.rows.length, D.kv]); }
  for (const locks of [1, 0]) for (const bad of [0, 1]) { const D = phone({ ep: O, locks }); let go; const ask = new Promise(r => { go = r; }); D.perm = async () => { await ask; return 'granted'; }; const a = D.P.subscribe({ morning: true }, false); await new Promise(r => setTimeout(r, 5)); await D.stop(); if (bad) D.bad = 1; go(); const z = await a; await settle(); const off = !z.ok && !D.S.rows.length && !alive(D); D.bad = 0; await D.P.tend(); const off2 = !D.P.state().on && !alive(D); D.perm = null; const r = await D.P.subscribe({ morning: true }, false); check('허용 창을 띄워 둔 사이 알림에서 그만 받기' + (bad ? ' · 그 뒤 저장소 못 읽음' : '') + (locks ? '' : ' · 자물쇠 없음') + ' → 켜지지 않음 · 그 뒤 직접 켜면 켜짐', said(D) && off && off2 && r.ok && D.P.state().on, [D.shown, z, off, off2, r]); }
  /* 8311529324: 같은 1/1000초에 누름 · 저장 한 곳이 꽉 참 · 시계를 뒤로 돌림 · 기다리던 그만 받기보다 나중에 켬 — 언제나 나중에 누른 쪽이 이김. 그만 받기 번호를 지우는 일 없음 */
  for (const locks of [1, 0]) for (const by of ['다른 창', '알림']) for (const ord of ['켜기 → 끄기', '끄기 → 켜기']) for (const c of ['같은 순간', '끄기 표시 저장 꽉 참', '저장소 꽉 참', '시계 뒤로']) { const D = phone({ ep: O, locks }); let go; const ask = new Promise(r => { go = r; }); const offs = () => by === '알림' ? D.stop() : D.P2.unsubscribe(); if (c === '같은 순간') D.still = 1798900000000; if (/꽉/.test(c)) D.full = c === '저장소 꽉 참' ? '모두' : 'jdj_apush_want'; let z, u;
    if (ord === '켜기 → 끄기') { D.perm = async () => { await ask; return 'granted'; }; const a = D.P.subscribe({ morning: true }, false); await settle(); if (c === '시계 뒤로') D.skew = -864e5; if (!D.still) await new Promise(r => setTimeout(r, 3)); u = await offs(); go(); z = await a; await settle(); } else { u = await offs(); if (c === '시계 뒤로') D.skew = -864e5; if (!D.still) await new Promise(r => setTimeout(r, 3)); z = await D.P.subscribe({ morning: true }, false); if (!z.ok && by === '알림' && c === '시계 뒤로') z = await D.P.subscribe({ morning: true }, false);   /* 열려 있던 화면은 시계를 되돌린 사이의 번호를 한 번 읽어야 앎 */ await settle(); }
    const on1 = alive(D); D.still = 0; if (c !== '저장소 꽉 참') await D.P.tend(); const want = ord === '끄기 → 켜기', on2 = alive(D); check(ord + ' (' + by + ' · ' + c + (locks ? '' : ' · 자물쇠 없음') + ') → ' + (want ? '켜짐' : '꺼짐'), on1 === want && (c === '저장소 꽉 참' || on2 === want && D.P.state().on === want) && z.ok === want && !D.cleared, [z, u, on1, on2, D.kv, D.store]); }
  /* 8311796090: (A) 켠 뒤 시계가 조금 뒤로 가거나 켜기를 두 번 누른 뒤의 그만 받기 (B) 켤 때의 첫 읽기가 늦음 (C) 두 창 모두 저장이 꽉 찬 채 같은 순간 */
  for (const locks of [1, 0]) { for (const c of ['시계 -100ms', '같은 순간 두 번 켬', '두 번 켬 + 시계 -100ms', '그대로']) { const D = phone({ ep: O, locks }); D.still = 1798900000000; await D.P.subscribe({ morning: true }, false); if (/두 번/.test(c)) await D.P.subscribe({ morning: true }, false); if (/-100/.test(c)) D.still -= 100; await D.stop(); D.still = 0; await settle(); const a = alive(D); await D.P.tend(); check('켠 뒤 알림에서 그만 받기(' + c + (locks ? '' : ' · 자물쇠 없음') + ') → 꺼짐', said(D) && !a && !alive(D) && !D.P.state().on, [D.shown, D.kv]); }
    for (const by of ['알림', '다른 창(저장 꽉 참)']) { const D = phone({ ep: O, locks }); let go, go2; const ask = new Promise(r => { go = r; }), late = new Promise(r => { go2 = r; }); D.perm = async () => { await ask; return 'granted'; }; D.slow = late; const a = D.P.subscribe({ morning: true }, false); D.slow = null; await new Promise(r => setTimeout(r, 4)); if (by !== '알림') D.full = 'jdj_apush_want'; by === '알림' ? await D.stop() : await D.P2.unsubscribe(); go2(); await settle(); go(); const z = await a; await settle(); check('켤 때의 첫 읽기가 늦어도 그 뒤 ' + by + ' 끄기가 이김' + (locks ? '' : ' · 자물쇠 없음'), !z.ok && !alive(D) && !D.S.rows.length, [z, D.kv]); }
    { const D = phone({ ep: O, locks }); let go; const ask = new Promise(r => { go = r; }); D.full = '모두'; D.still = 1798900000000; D.perm = async () => { await ask; return 'granted'; }; const a = D.P.subscribe({ morning: true }, false); await settle(); const u = await D.P2.unsubscribe(); go(); const z = await a; await settle(); check('두 창 모두 저장이 꽉 찬 채 같은 순간에 켜기 → 끄기 → 꺼짐' + (locks ? '' : ' · 자물쇠 없음'), !z.ok && !alive(D) && !D.S.rows.length, [z, u, D.kv]); } }
  { const D = phone({ ep: O, locks: 1 }); let go; const wait = new Promise(r => { go = r; }); D.hook = async k => { if (k === 'pre:pushSub') await wait; }; const job = D.P.tend(); await settle(); const st = D.stop(); await new Promise(r => setTimeout(r, 5)); const a = D.P.subscribe({ morning: true }, false); await settle(); go(); await job; await st; const z = await a; await settle(); await D.P.tend(); check('알림의 그만 받기가 차례를 기다리는 사이 화면에서 켬 → 켜짐 · 껐다고 하지 않음', z.ok && alive(D) && D.P.state().on && !said(D), [z, D.shown, D.kv]); }
  { const D = phone({ ep: O, locks: 1 }); D.full = 'jdj_apush_want'; D.kvBad = 1; const u = await D.P.unsubscribe(); check('껐다는 표시를 두 곳 모두 못 적으면 다 지웠다고 하지 않음', u.ok && u.srv === false, u); }
  { const D = phone({ ep: O, locks: 1 }); await D.P.unsubscribe(); D.kv.pset = { id: sha(N), a: OA, vk: '' }; D.S.rows.push(R(N, { p: K1.p, a: OA }, 1)); await D.P.tend(); check('끈 뒤 늦게 남은 새 주소 줄도 다음에 열 때 지움', !D.S.rows.length && !D.P.state().on, D.S.rows); }
  for (const locks of [1, 0]) for (const unOk of [1, 0]) for (const how of ['pmv 못 적음', '(대조) 적음']) { const D = phone({ ep: O, cur: N, locks, unOk, wait: 60 }), A0 = { endpoint: O, options: {}, toJSON: () => ({ keys: { auth: OA } }) }; D.kv.pset = null; if (how === 'pmv 못 적음') D.putBad = 'pmv'; D.P.STORE && D.clear(); let u = null, hit = 0; D.hook = async k => { if (k !== 'pre:pushSub' || hit) return; hit = 1; u = D.P.unsubscribe(); await Promise.race([u, settle()]); };
    await D.chg(A0); if (!u) u = D.P.unsubscribe(); u = await u; await settle(); check('예전 기기(남긴 번호 없음)의 주소 바뀜 중에 끔 → 서버 줄이 남았으면 다 지웠다고 하지 않음 · ' + how + (locks ? '' : ' · 자물쇠 없음') + (unOk ? '' : ' · 구독 해지 실패'), (hit === 0) === (how === 'pmv 못 적음') && !(u.srv && D.S.rows.length && alive(D)), [hit, u, D.S.rows.map(r => r[1].slice(-5)), !!D.cur]); }
  check('(대조) 함께 돌린 것 가운데 실제로 꺼진 경우가 있음 · 자물쇠를 둘이 함께 쥔 적 없음', seenPt['끔'] > 10 && mx === 1, [seenPt, mx]);
  for (const locks of [1, 0]) { const D = phone({ ep: O, locks }); await D.P.tend(); const on = D.P.state().on, n = D.S.rows.length; await D.P.tend(); const u = await D.P.unsubscribe(); const off = !D.P.state().on && !D.S.rows.length && !D.cur, z = await D.P.subscribe({ morning: true }, false); check('(대조) 누르지 않으면 평소대로: 이어 받음 → 끄기 → 다시 켜기 · ' + (locks ? '자물쇠' : '자물쇠 없음'), on && n === 1 && u.ok && off && z.ok && D.P.state().on && D.S.rows.length === 1, [on, n, u, off, z, D.S.rows]);
    const Q = phone({ ep: O, cur: N, locks }); await Q.chg(); check('(대조) 누르지 않으면 바뀐 주소를 그대로 이어 받음 · ' + (locks ? '자물쇠' : '자물쇠 없음'), Q.S.rows.length === 1 && Q.S.rows[0][1] === N && !!Q.cur, Q.S.rows); }

  /* ---------- 화면 안내 ---------- */
  const H = fs.readFileSync(path.join(ROOT, 'assistant', 'index.html'), 'utf8');
  check('(6) 카카오톡 안 화면 안내(다른 브라우저로 열기 · Safari로 열기) · 카카오톡일 때만', /id="kakaoTip" hidden>/.test(H) && /다른 브라우저로 열기/.test(H) && /Safari로 열기/.test(H) && /kk = \/KAKAOTALK\/i\.test/.test(H));
  check('(6) 아이폰 홈 화면 추가 안내 유지', /id="iosTip"/.test(H) && /홈 화면에 추가/.test(H));
  check('(4) 앱을 열 때 자동 재연결',/PUSH\.tend\(\)\.then/.test(H));
  // check('(4) 끊김 안내: stale 일 때만 · 3일에 한 번 · [다시 켜기] = repair', /if \(r && r\.stale\) pushStaleTip\(\)/.test(H) && /3 \* 864e5/.test(H) && />다시 켜기<\/button>/.test(H) && /PUSH\.repair/.test(H) && !/내일 아침 비서톡부터 이 휴대폰으로 와요/.test(H));

  console.log('스스로 고치는 알림: ' + pass + '개 통과, ' + fail + '개 실패');
  process.exit(fail ? 1 : 0);
})();
