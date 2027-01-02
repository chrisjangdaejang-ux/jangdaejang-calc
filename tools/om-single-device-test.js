/* 대표 아침 비서톡 단일 기기·불명 전송 중복 방지 회귀 시험(12/25 engine #132 · calc #613 · #196 comment 8049255904 ChatGPT 안전 조건) — 실행: node tools/om-single-device-test.js
   조건 ① 지정 인증 단일 기기 외 거절(고정 승인 기기 + 다른 대표 표시 기기 → 1대만, 1대로 못 정하면 0대)
   조건 ② 접수(accepted)·불명(unknown)·처리 중(claimed) 원고는 재청구·자동 재발송 금지 — 명시적 거절(응답 번호 4xx·5xx)만 다시 시도(세 번까지)
   조건 ③ 원자적 원장·동시 실행·ACK 지연 회귀: 실제 서버 함수(pushOmPick·pushOmLedgerPlan·pushOmNoAckPlan·ownerResendPlan)를 잠금(withLock)처럼 한 번에 하나씩 돌리는 가짜 서버 + 실제 Worker(morning.js)로
     08:00~10:50 의 모든 10분 실행을 돌려 '같은 원고가 휴대폰에 몇 번 갔나'를 셉니다(정확히 0 또는 1).
   조건 ④(보조) 서비스 워커: 같은 원고 id 가 또 와도 같은 알림 자리(tag)·소리 없이 — 기기 저장소가 늦어도 떠 있는 알림으로 알아봄 · 꾸민 알림 실패 뒤 기본 알림도 같은 자리.
   아무것도 실제로 보내지 않아요(가짜 서버·가짜 중계). */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), vm = require('vm'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, got === undefined ? '' : JSON.stringify(got).slice(0, 400)); } };

(async () => {
  const gs = fs.readFileSync(path.join(ROOT, 'tools', 'agent-backend.gs'), 'utf8');
  const cut = (a, b) => { const i = gs.indexOf(a), j = gs.indexOf(b, i + 1); if (i < 0 || j < 0) throw new Error('cut ' + a); return gs.slice(i, j); };
  const OWNER_MID = /^owner-(\d{8})-v\d{1,3}$/;
  const S = new Function('OWNER_MID', [cut('function pushOmTargetsPlan', 'function pushOmTargets()'), cut('function pushOmLedgerPlan', 'function pushOmLedger(b)'),
    cut('function pushOmNoAckPlan', 'function pushOmNoAck(b)'), cut('function ownerResendPlan', '/** v204 Cloudflare 다시 보낸 결과')].join('\n') + '\nreturn { pushOmPick, pushOmTargetsPlan, pushOmLedgerPlan, pushOmNoAckPlan, ownerResendPlan };')(OWNER_MID);

  /* ---------- 조건 ① 단일 기기 ---------- */
  const K = c => c.repeat(32), ky = JSON.stringify({ p: 'P'.repeat(87), a: 'A'.repeat(22) });
  const row = (c, own, m, key) => ['k' + K(c), 'https://fcm.googleapis.com/fcm/send/' + c, m === undefined ? 1 : m, '', '', '', '', key === false ? '' : ky, own ? 1 : ''];
  const ids = l => l.map(t => t.id[0]).join();
  check('① ChatGPT 재현(고정 승인 기기 + 다른 대표 표시 기기): 예전 2대 → 이제 대표 표시(인증) 1대', ids(S.pushOmTargetsPlan([row('a', 0), row('b', 1)], K('a'))) === 'b');
  check('① 고정 번호이면서 대표 표시인 기기가 있으면 그 1대(대표 표시 기기 2대여도)', ids(S.pushOmTargetsPlan([row('a', 1), row('b', 1)], K('b'))) === 'b');
  check('① 대표 표시 2대 · 고정 번호와 겹치지 않음 → 0대(서버가 아무 기기나 고르지 않음) · why multi', S.pushOmPick([row('a', 1), row('b', 1)], K('c')).items.length === 0 && S.pushOmPick([row('a', 1), row('b', 1)], '').why === 'multi');
  check('① 후보 1대(대표 표시만 · 고정 번호만)면 그 기기', ids(S.pushOmTargetsPlan([row('a', 1)], '')) === 'a' && ids(S.pushOmTargetsPlan([row('a', 0)], K('a'))) === 'a');
  check('① 지인 기기(대표 아님·고정 아님)·아침 끔·키 없음·이상한 번호는 후보 아님', S.pushOmTargetsPlan([row('a', 0), row('b', 1, 0), row('c', 1, 1, false), ['kXYZ', 'https://fcm.googleapis.com/x', 1, '', '', '', '', ky, 1]], '').length === 0);
  check('① 같은 줄이 두 번 있어도 1대', ids(S.pushOmTargetsPlan([row('a', 1), row('a', 1)], '')) === 'a');
  for (let i = 0; i < 2000; i++) {   // 무작위 2,000 경우: 결과는 늘 0대 또는 1대, 1대면 반드시 대표 표시 또는 고정 번호
    const n = 1 + (i % 5), rows = [], fx = i % 3 ? K('abcdef'[i % 6]) : '';
    for (let j = 0; j < n; j++) rows.push(row('abcdef'[(i + j * 7) % 6], (i >> j) & 1, (i >> (j + 2)) & 1 ? 1 : (j % 2), (i >> (j + 4)) & 1 ? true : j % 3 !== 0));
    const out = S.pushOmTargetsPlan(rows, fx);
    if (out.length > 1 || (out.length === 1 && !rows.some(r => r[0] === 'k' + out[0].id && (Number(r[8]) === 1 || 'k' + fx === r[0])))) { check('① 무작위 경우 ' + i, false, { rows: rows.map(r => [r[0].slice(1, 2), r[2], r[8], !!r[7]]), fx: fx.slice(0, 1), out: ids(out) }); break; }
  }
  check('① 무작위 2,000 경우 모두 0대 또는 1대(지정·인증 기기만)', true);

  /* ---------- 가짜 서버(잠금처럼 한 번에 하나씩) + 실제 Worker ---------- */
  const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'omsd-'));
  fs.copyFileSync(path.join(ROOT, 'worker', 'src', 'morning.js'), path.join(TMP, 'morning.mjs'));
  const M = await import(path.join(TMP, 'morning.mjs'));
  const env = { GAS_URL: 'https://script.google.com/x', PUSH_TOKEN: 'T'.repeat(32), VAPID_PUBLIC_KEY: 'p', VAPID_PRIVATE_KEY: 'k' };
  const day = '2026-12-25', T0 = Date.parse('2026-12-25T08:00:30+09:00');
  const text = '좋은 아침이에요, 대표님.\n서울 아파트값은 0.11% 내렸고 경기는 0.08% 올랐어요. 오늘 볼 것 세 가지를 정리했어요.';
  const om = { v: '2', send: true, date: day, from: day, to: day, id: 'owner-20261225-v1', text, sha256: crypto.createHash('sha256').update(text).digest('hex') };
  function server(o) {
    const st = { ledger: [], log: [], rows: o.rows, fixed: o.fixed || '', q: Promise.resolve(), resendAsked: 0, now: T0 };
    const handle = b => {
      if (b.action === 'pushTestStatus') return { ok: true, ledger: JSON.parse(JSON.stringify(st.ledger)), log: st.log.slice() };
      if (b.action === 'pushOmTargets') { const pk = S.pushOmPick(st.rows, st.fixed); return { ok: true, items: pk.items, cand: pk.cand, why: pk.why, single: 1 }; }
      if (b.action === 'pushOmLedger') {
        if (o.ledgerDown && !b.claim) return null;   // 결과 기록 실패(서버 장애)
        const p = S.pushOmLedgerPlan(st.ledger, b, st.now);
        if (p.err) return { ok: false, err: p.err };
        if (b.claim) { st.ledger.push(p.entry); return { ok: true, request: p.entry.request }; }
        Object.assign(p.update, { status: p.status, n: p.n, okN: p.okN, done: st.now }); if (p.unk) p.update.unk = p.unk;
        return { ok: true, status: p.status };
      }
      if (b.action === 'pushOmNoAck') {
        const p = S.pushOmNoAckPlan(st.ledger, b, st.now);
        if (p.err) return { ok: false, err: p.err }; if (p.skip) return { ok: true, skip: p.skip };
        p.x.noack = st.now; const rs = S.ownerResendPlan(p.x, S.pushOmPick(st.rows, st.fixed).items); st.resendAsked += rs.length;
        return { ok: true, alerted: true, resend: o.oldServerResend ? S.pushOmPick(st.rows, st.fixed).items : rs };   // oldServerResend: 예전 서버(v204~v217)가 목록을 준다고 가정
      }
      if (b.action === 'pushOmResent') { st.resentCalls = (st.resentCalls || 0) + 1; return { ok: true }; }
      if (b.action === 'pushTestNote') { st.log.push({ mid: b.mid, result: 'hold:' + b.reason }); return { ok: true }; }
      if (b.action === 'ownerDeviceCheck') return { ok: true, check: true };
      if (b.action === 'pushDailyTargets') return { ok: true, items: [], sent: false };
      return { ok: true };
    };
    st.gas = b => { const r = st.q.then(() => new Promise(res => setTimeout(() => res(handle(b)), o.slow ? Math.random() * 5 : 0))); st.q = r.catch(() => null); return r; };   // 잠금: 한 번에 하나
    return st;
  }
  const phone = () => { const got = []; return { got, send: kind => async (t, body) => { got.push({ id: t.id, mid: JSON.parse(body).mid, kind: typeof kind === 'function' ? kind() : kind }); return { ok: true, code: 201 }; } }; };
  async function day0(o, sendF) {   // 08:00~10:50 10분 실행 전부(발송 + 미수신 점검), 실제 Worker 코드
    const st = server(o), ph = phone(), log = [];
    for (let m = 0; m < 180; m += 10) {
      st.now = T0 + m * 60000;
      if (o.ack && st.now >= T0 + o.ack * 60000) st.ledger.forEach(x => { if (x.status === 'accepted' && !x.recv) { x.recv = st.now; x.recvBy = ['b'.repeat(6)]; } });
      const deps = { phase: m < 60 ? 'send' : '', om, dy: null, gas: st.gas, sendOne: sendF ? sendF(st) : ph.send('send') };
      if (m < 60) log.push(await M.morning(env, st.now, deps));
      log.push(await M.omAckCheck(env, st.now, { om, gas: st.gas, sendOne: ph.send('resend'), force: true }));
    }
    return { st, ph, log };
  }

  /* ---------- 조건 ② ③ ---------- */
  const one = [row('a', 0), row('b', 1)];
  let R = await day0({ rows: one, fixed: K('a') });
  check('③ 하루 전체(08:00~10:50): 휴대폰에 정확히 1번 · 인증된 대표 기기 1대에만', R.ph.got.length === 1 && R.ph.got[0].id === K('b') && R.ph.got[0].mid === om.id, R.ph.got);
  check('② 수신 확인(ACK)이 하루 종일 없어도 자동 재발송 0 · 미수신 경보는 원고마다 한 번', R.ph.got.filter(x => x.kind === 'resend').length === 0 && R.st.ledger.filter(x => x.noack).length === 1 && R.st.resendAsked === 0, R.st.ledger);
  R = await day0({ rows: one, fixed: K('a'), ack: 30 });
  check('③ ACK 지연(30분 뒤 수신 확인): 재발송 0 · 기록은 accepted+recv', R.ph.got.length === 1 && R.st.ledger[0].status === 'accepted' && R.st.ledger[0].recv > 0, R.st.ledger);
  R = await day0({ rows: one, fixed: K('a'), oldServerResend: true });
  check('② 예전 서버가 resend 목록을 줘도 Worker 는 다시 보내지 않음(pushOmResent 도 없음)', R.ph.got.length === 1 && !R.st.resentCalls, R.ph.got);
  R = await day0({ rows: one, fixed: K('a'), ledgerDown: true });
  check('② 보낸 뒤 결과 기록 실패(서버 장애) → 칸이 처리 중(claimed)으로 남아 08:10~08:50 에도 다시 안 보냄 → 정확히 1번', R.ph.got.length === 1 && R.st.ledger.length === 1 && R.st.ledger[0].status === 'claimed' && R.log.filter(x => x.why === 'busy').length >= 5, { got: R.ph.got.length, led: R.st.ledger, why: R.log.map(x => x.why) });
  R = await day0({ rows: one, fixed: K('a') }, () => async t => { throw Error('timeout'); });
  check('② 응답 없음(시간 초과 — 휴대폰에 갔을 수도 있음) → unknown 기록 · 그날 다시 안 보냄', R.st.ledger.length === 1 && R.st.ledger[0].status === 'unknown' && R.log.filter(x => x.why === 'unknown').length >= 5, { led: R.st.ledger, why: R.log.map(x => x.why) });
  let tries = 0;
  R = await day0({ rows: one, fixed: K('a') }, () => async () => { tries++; return { ok: false, code: 503 }; });
  check('② 명시적 거절(503)만 다시 시도 · 세 번까지(그 뒤 retry_limit)', tries === 3 && R.st.ledger.filter(x => x.status === 'failed').length === 3 && R.log.some(x => x.why === 'retry_limit'), { tries, why: R.log.map(x => x.why) });
  tries = 0;
  R = await day0({ rows: one, fixed: K('a') }, () => async () => { tries++; return tries === 1 ? { ok: false, code: 500 } : { ok: true, code: 201 }; });
  check('② 첫 시도 명시적 거절(500) → 다음 10분 실행에서 한 번 접수 → 그 뒤 0', tries === 2 && R.st.ledger.filter(x => x.status === 'accepted').length === 1, { tries, led: R.st.ledger.map(x => x.status) });
  R = await day0({ rows: [row('a', 1), row('b', 1)], fixed: '' });
  check('① 대표 기기 2대(1대로 못 정함) → 그날 0번 · 칸도 안 잡음(targets_not_one)', R.ph.got.length === 0 && R.st.ledger.length === 0 && R.log.some(x => x.why === 'targets_not_one'), R.log.map(x => x.why));

  /* 동시 실행: 같은 시각에 Worker 실행 2~5개가 겹쳐도 1번 */
  for (const k of [2, 3, 5]) {
    const st = server({ rows: one, fixed: K('a'), slow: true }), ph = phone();
    const rs = await Promise.all(Array.from({ length: k }, () => M.morning(env, T0, { phase: 'send', om, dy: null, gas: st.gas, sendOne: ph.send('send') })));
    check('③ 동시 실행 ' + k + '개 → 휴대폰에 정확히 1번 · 나머지는 칸을 못 잡음(busy) · 원장 1줄', ph.got.length === 1 && rs.filter(r => r.act === 'send').length === 1 && st.ledger.length === 1, { got: ph.got.length, rs: rs.map(r => r.act + ':' + r.why) });
  }

  /* 원장 계획 직접: 처리 중 칸은 몇 시간이 지나도 재청구 금지 */
  const B = x => Object.assign({ mid: om.id, msha: om.sha256, day }, x);
  const c0 = S.pushOmLedgerPlan([], B({ claim: true }), T0).entry;
  check('② 처리 중 칸: 1분·11분·3시간 뒤 모두 재청구 거절(busy)', [1, 11, 180].every(m => S.pushOmLedgerPlan([c0], B({ claim: true }), T0 + m * 60000).err === 'busy'));
  check('② 접수 뒤 재청구 거절 · 불명 뒤 재청구 거절', S.pushOmLedgerPlan([Object.assign({}, c0, { status: 'accepted' })], B({ claim: true }), T0).err === 'message_already_sent' && S.pushOmLedgerPlan([Object.assign({}, c0, { status: 'unknown' })], B({ claim: true }), T0).err === 'message_unknown');
  check('② v220 같은 id 새 해시도 막음(busy) · 새 id 같은 원문 해시도 막음(우회 금지 — ChatGPT #625 반례 3) · 새 id 새 해시만 새 칸', S.pushOmLedgerPlan([c0], B({ claim: true, msha: 'f'.repeat(64) }), T0).err === 'busy' && S.pushOmLedgerPlan([Object.assign({}, c0, { status: 'accepted' })], B({ claim: true, mid: 'owner-20261225-v2' }), T0).err === 'message_already_sent' && !!S.pushOmLedgerPlan([Object.assign({}, c0, { status: 'accepted' })], B({ claim: true, mid: 'owner-20261225-v2', msha: 'f'.repeat(64) }), T0).entry);
  check('② v220 모르는 상태 값이 섞인 원장은 막음(v234 원장 전체 거절)', S.pushOmLedgerPlan([Object.assign({}, c0, { status: 'weird' })], B({ claim: true }), T0).err === 'ledger_invalid');
  /* v234 ChatGPT #132 8076860926 반례 2: 모양이 틀린 원장 줄([{}]·null·배열·숫자·상태 없음·mid 숫자)이 하나라도 있으면 칸을 잡지 않음 — 다른 원고 줄이어도 */
  [[{}], [null], [[]], [7], [{ status: 'failed' , mid: 5 }], [c0, {}], [{ mid: 'owner-20261201-v1' }]].forEach((L, i) => check('② v234 모양 틀린 원장 ' + i + ' → 칸 안 잡음(ledger_invalid)', S.pushOmLedgerPlan(L, B({ claim: true }), T0).err === 'ledger_invalid', S.pushOmLedgerPlan(L, B({ claim: true }), T0)));
  /* v235 ChatGPT #696 8080278037 반례 ①: 필수 식별값 빠짐·빈 값 — 서버·Worker 둘 다 거절 */
  [[{ status: 'accepted' }], [{ status: 'unknown', mid: '', msha: '', at: T0 }], [{ status: 'failed', mid: om.id, at: T0 }], [{ status: 'claimed', mid: om.id, msha: om.sha256 }], [{ status: 'failed', mid: om.id, msha: om.sha256, at: T0, day: '12/26' }], [{ status: 'failed', request: '', sha: 'x', at: T0 }]].forEach((L, i) => {
    check('② v235 필수값 빠진 원장 ' + i + ' → 서버 ledger_invalid', S.pushOmLedgerPlan(L, B({ claim: true }), T0).err === 'ledger_invalid', S.pushOmLedgerPlan(L, B({ claim: true }), T0));
    check('② wk17 같은 원장 ' + i + ' → Worker 안 보냄', M.sendSkip({ ledger: L }, { id: om.id, sha256: om.sha256, date: day }, T0) === 'ledger_invalid'); });
  check('② v235 예전 시험 길 줄(request·sha·at, mid 없음)은 정상', !!S.pushOmLedgerPlan([{ request: 'r1', sha: 's1', at: T0, status: 'accepted' }], B({ claim: true }), T0).entry);
  /* v235 반례 ②: unk 음수·소수, n 0·소수는 불명(failed 아님) — 601초 뒤 새 칸 거절 */
  { const cl = S.pushOmLedgerPlan([], B({ claim: true }), T0).entry;
    [{ unk: -1 }, { unk: 0.5 }, { unk: 0, n: 0 }, { unk: 0, n: 1.5 }].forEach((x, i) => { const r = S.pushOmLedgerPlan([cl], Object.assign(B({}), { request: cl.request, n: 1, okN: 0 }, x), T0 + 1000);
      check('② v235 일관되지 않은 결과 ' + i + ' = unknown', r.status === 'unknown', r);
      check('② v235 그 뒤 601초 새 칸 거절 ' + i, S.pushOmLedgerPlan([Object.assign({}, cl, { status: r.status })], B({ claim: true }), T0 + 601000).err === 'message_unknown'); }); }
  check('② v234 빈 원장 []·정상 줄만 있는 원장은 그대로 칸 잡음', !!S.pushOmLedgerPlan([], B({ claim: true }), T0).entry);
  /* v234 반례 1: unk 칸 없는 결과(예전 Worker wk14 — 시간 초과도 실패로 보냄)는 불명 → 그 뒤 새 칸 안 잡힘(601초 뒤에도) */
  { const cl = S.pushOmLedgerPlan([], B({ claim: true }), T0).entry, r = S.pushOmLedgerPlan([cl], Object.assign(B({}), { request: cl.request, n: 1, okN: 0 }), T0 + 1000);
    const L = [Object.assign({}, cl, { status: r.status })];
    check('② v234 unk 없는 0대 결과 = unknown(실패 아님)', r.status === 'unknown', r);
    check('② v234 그 뒤 601초·1시간 지나도 새 칸 거절(message_unknown)', S.pushOmLedgerPlan(L, B({ claim: true }), T0 + 601000).err === 'message_unknown' && S.pushOmLedgerPlan(L, B({ claim: true }), T0 + 3600000).err === 'message_unknown');
    const r2 = S.pushOmLedgerPlan([cl], Object.assign(B({}), { request: cl.request, n: 1, okN: 0, unk: 0 }), T0 + 1000);
    check('② v234 wk15+ 가 unk:0(명시적 거절)을 보낸 때만 failed', r2.status === 'failed', r2);
    check('② v234 unk 가 문자열·null 이면 불명', S.pushOmLedgerPlan([cl], Object.assign(B({}), { request: cl.request, n: 1, okN: 0, unk: '0' }), T0).status === 'unknown' && S.pushOmLedgerPlan([cl], Object.assign(B({}), { request: cl.request, n: 1, okN: 0, unk: null }), T0).status === 'unknown'); }
  { const src = cut('function pushOmLedger(b)', '/* v170 모든 사용자'); const props = { PUSH_TEST_LEDGER: '{깨진' }; const P = { getProperty: k => props[k] == null ? null : props[k], setProperty: (k, v) => { props[k] = v; } };
    const fL = new Function('PropertiesService', 'ownerTestLedger', 'pushOmLedgerPlan', 'ownerSendNote', 'bOps', 'ymd', 'book', 'pushRows', 'SH_PUSH', 'pushHold', src + '\nreturn pushOmLedger;')({ getScriptProperties: () => P }, () => null, S.pushOmLedgerPlan, () => {}, () => {}, () => day, () => null, () => [], '알림신청', () => () => false);
    const rr = fL(B({ claim: true }));
    check('② v220 원장 손상(읽기 실패) → 칸 거절(ledger_invalid) · 원장 덮어쓰지 않음(ChatGPT #625 반례 1)', rr.ok === false && rr.err === 'ledger_invalid' && props.PUSH_TEST_LEDGER === '{깨진', rr); }
  /* v236(12/27 ChatGPT engine #132 8082590607 P0 반례): ⑴ okN 누락(n=1·unk=0) ⑵ 단일 기기 규칙 어긋난 n=2(okN=0·unk=0) → failed 아님(불명) · ⑶ okN 문자열 '0' 도 불명 · 정상(n=1·okN=0·unk=0)만 failed */
  { const cl = S.pushOmLedgerPlan([], B({ claim: true }), T0).entry, R = x => S.pushOmLedgerPlan([cl], Object.assign(B({}), { request: cl.request }, x), T0 + 1000);
    check('② v236 okN 누락(n=1·unk=0) → unknown(다시 안 보냄)', R({ n: 1, unk: 0 }).status === 'unknown', R({ n: 1, unk: 0 }));
    check('② v236 n=2(okN=0·unk=0, 단일 기기 규칙 어긋남) → unknown', R({ n: 2, okN: 0, unk: 0 }).status === 'unknown', R({ n: 2, okN: 0, unk: 0 }));
    check('② v236 okN 문자열 "0"·null → unknown', R({ n: 1, okN: '0', unk: 0 }).status === 'unknown' && R({ n: 1, okN: null, unk: 0 }).status === 'unknown');
    check('② v236 n=1·okN=0·unk=0 정수일 때만 failed · okN=1 은 accepted', R({ n: 1, okN: 0, unk: 0 }).status === 'failed' && R({ n: 1, okN: 1, unk: 0 }).status === 'accepted'); }
  /* v236 P0: omTestTake 실제 함수 격리 실행 — 잠금 안 take 뒤 저장(setProperty 1회), 같은 요청 두 번째 take=false, taken·toId 저장, omTestDone 뒤 다시 take=false */
  { const props = {}, sets = []; const P = { getProperty: k => props[k] == null ? null : props[k], setProperty: (k, v) => { sets.push(k); props[k] = v; } };
    const now0 = Date.now(), dev = 'ab'.repeat(16);
    props.OM_TEST = JSON.stringify({ req: now0 - 60000 });
    const body = [cut('function omTestGet(P)', '\n') , cut('function omTestTakePlan', 'function pushTestClaim')].join('\n');
    const F = new Function('PropertiesService', 'pushOmTargets', 'parseJ', body + '\nreturn { omTestTake, omTestDone, omTestGet };')({ getScriptProperties: () => P }, () => ({ items: [{ id: dev }], own: 1, noKey: 0 }), (x, d) => { try { return x == null ? d : JSON.parse(x); } catch (e) { return d; } });
    let lock = Promise.resolve(); const withLock = f => (lock = lock.then(() => f()));
    const [a, b2] = await Promise.all([withLock(F.omTestTake), withLock(F.omTestTake)]);
    const st = JSON.parse(props.OM_TEST || '{}');
    check('③ v236 omTestTake 같은 요청 연속 두 번(잠금 순서대로) → take true/false(ChatGPT 반례 true/true)', a.take === true && b2.take === false, [a.take, b2.take]);
    check('③ v236 omTestTake 저장 1회 · taken 시각 · toId 전체 번호 · to 앞 6자 저장', sets.filter(k => k === 'OM_TEST').length === 1 && st.taken > 0 && st.toId === dev && st.to === dev.slice(0, 6), { sets, st });
    const d = F.omTestDone({ req: st.req, n: 1, okN: 1, gone: 0, own: 1, noKey: 0, codes: [] });
    check('③ v236 omTestDone 같은 요청 기록 뒤 다시 take=false · 결과 남음', d.ok === true && F.omTestTake().take === false && JSON.parse(props.OM_TEST).r.okN === 1, JSON.parse(props.OM_TEST));
    check('③ v236 저장문이 주석 뒤에 붙어 있지 않음(줄 맨 앞 실행문)', /\n  P\.setProperty\('OM_TEST', JSON\.stringify\(st\)\);[^\n]*\n  return \{ ok: true, take: true/.test(cut('function omTestTake()', 'function omTestDone'))); }
  check('② v220 예비 GitHub 길 retryUnshown 은 늘 거절(접수된 원고 다시 보내기 끔 — 반례 2)', /if \(b\.retryUnshown === true\) return err\('retry_not_allowed'\);/.test(cut('function ownerTestPlan', 'function ownerOnePick')));
  check('wk15 예전 서버(single 없음)·시험 알림 2대 → Worker 안 보냄(반례 4)', /tg\.single !== 1/.test(fs.readFileSync(path.join(ROOT, 'worker', 'src', 'morning.js'), 'utf8')) && /tk\.single !== 1/.test(fs.readFileSync(path.join(ROOT, 'worker', 'src', 'morning.js'), 'utf8')));
  check('② ownerResendPlan 은 어떤 기록이든 []', [{}, { recvBy: [] }, { recv: 0 }, { resent: 0 }].every(x => S.ownerResendPlan(x, [{ id: K('b') }]).length === 0));
  check('② 서버 pushOmNoAck 는 resend: [] 만 돌려줌', /return \{ ok: true, alerted: true, resend: \[\] \};/.test(cut('function pushOmNoAck(b)', 'function ownerResendPlan')));
  check('① 사전 점검(22:00·07:00)이 08:00 과 같은 고르기(pushOmPick)로 multi 를 경보', /pk = pushOmPick\(rows, fixedId\)/.test(cut('function ownerDevicePlan', 'function ownerDeviceCheck')) && /'multi'/.test(cut('function ownerDeviceCheck', '/* v97 점검용 상태')));
  { const om0 = { id: 'owner-20261226-v1', sha256: 'a'.repeat(64), date: '2026-12-26' };
    check('wk16 Worker: 모양 틀린 원장([{}]·null·모르는 상태) → 보내지 않음(ledger_invalid)', M.sendSkip({ ledger: [{}] }, om0, 0) === 'ledger_invalid' && M.sendSkip({ ledger: [null] }, om0, 0) === 'ledger_invalid' && M.sendSkip({ ledger: [{ status: 'x', mid: 'm' }] }, om0, 0) === 'ledger_invalid' && M.sendSkip({ ledger: [] }, om0, 0) === '');
    check('wk16 Worker: 시험 알림에 요청 번호(req) 실음 · 이상한 번호는 안 실음', M.testPayload(Date.now(), 123).req === 123 && !('req' in M.testPayload(Date.now(), NaN)) && !('req' in M.testPayload(Date.now())));
    const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    check('wk16 서비스 워커: 시험 알림 req 를 받아 수신 확인에 돌려줌', /o\.req = j\.req/.test(swSrc) && /o\.req \? \{ req: o\.req \}/.test(swSrc)); }
  check('Worker: 1대가 아니면 보내지 않음 · 응답 없음은 unk · 재발송 코드 없음', /tg\.items\.length !== 1\) return \{ act: 'skip', why: 'targets_not_one'/.test(fs.readFileSync(path.join(ROOT, 'worker', 'src', 'morning.js'), 'utf8')) && M.sendClass({ ok: false, code: 'err' }) === 'unk' && M.sendClass({ ok: false, code: 410, gone: true }) === 'rej' && M.sendClass({ ok: true, code: 201 }) === 'ok' && !/pushOmResent/.test(fs.readFileSync(path.join(ROOT, 'worker', 'src', 'morning.js'), 'utf8')));

  /* ---------- 조건 ④ 서비스 워커 중복 표시 ---------- */
  const SW = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const shown = [], live = []; let failFancy = false, kvSlow = false;
  const ctx = {
    self: null, console, URL, TextEncoder, crypto: crypto.webcrypto, AbortSignal, setTimeout, clearTimeout,
    location: new URL('https://chrisjangdaejang-ux.github.io/jangdaejang-calc/sw.js'), importScripts(u) { if (/ack-queue/.test(u)) vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/ack-queue.js'), 'utf8'), ctx); }, caches: { open: async () => ({}), keys: async () => [] },
    indexedDB: { open() { const rq = {}; setTimeout(() => { const store = { put() {}, get() { const g = {}; setTimeout(() => { g.result = null; g.onsuccess && g.onsuccess(); }, kvSlow ? 1200 : 0); return g; } }; rq.result = { transaction: () => { const tx = { objectStore: () => store }; setTimeout(() => tx.oncomplete && tx.oncomplete()); return tx; }, close() {} }; rq.onsuccess && rq.onsuccess(); }); return rq; } },
    fetch: async u => /agents\.js$/.test(String(u)) ? { text: async () => "const API = 'https://script.google.com/macros/s/TEST/exec';" } : { ok: true, json: async () => ({ ok: true }) }
  };
  const ev = {};
  ctx.self = { location: ctx.location, addEventListener: (n, f) => { ev[n] = f; }, clients: { claim() {}, matchAll: async () => [] }, skipWaiting() {},
    registration: { pushManager: { getSubscription: async () => ({ endpoint: 'https://fcm.googleapis.com/fcm/send/owner-phone' }) },
      getNotifications: async q => live.filter(n => !q || !q.tag || n.tag === q.tag),
      showNotification: async (title, opt) => { if (failFancy && opt.icon) throw Object.assign(Error('x'), { name: 'TypeError' }); shown.push(opt); const i = live.findIndex(n => opt.tag && n.tag === opt.tag); const n = { tag: opt.tag, data: opt.data }; if (i >= 0) live[i] = n; else live.push(n); } } };
  vm.createContext(ctx); vm.runInContext(SW, ctx);
  const push = async j => { let w = null; ev.push({ data: { json: () => j }, waitUntil: p => { w = p; } }); await w; };
  const pa = M.payloadOf(om, 'a', T0);
  kvSlow = true;   // 기기 저장소가 느려 예전 확인(800ms)이 시간 초과
  await push(pa); await push(Object.assign({}, pa, { sq: 'r' }));
  check('④ 같은 원고 두 번 도착(저장소 느림): 두 번째는 떠 있는 알림으로 중복 확인 → 소리 없이(renotify false) 같은 자리(tag)', shown.length === 2 && shown[1].tag === 'jdj-asst' && shown[1].renotify === false && live.length === 1 && shown[0].data.id === 'om:' + om.id, shown.map(s => [s.tag, s.renotify, s.data && s.data.id]));
  failFancy = true; live.length = 0; shown.length = 0; kvSlow = false;
  await push(pa);
  check('④ 꾸민 알림 실패 → 기본 알림도 같은 자리(tag) · 알림 1개', shown.length === 1 && shown[0].tag === 'jdj-asst' && !shown[0].icon && live.length === 1, shown);

  console.log('대표 비서톡 단일 기기·불명 전송 중복 방지(engine #132 안전 조건): ' + pass + '개 통과, ' + fail + '개 실패');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('시험 오류', e); process.exit(1); });
