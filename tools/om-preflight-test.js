/* 대표 아침 비서톡 '더 이상 오류 없이'(대표 12/18 16:35) — 실행: node tools/om-preflight-test.js
   ① 08:00 발송이 막히지 않게: '보내는 중' 칸(claim) · 10분 지난 칸은 막지 않음 · 서버·기기 문제 보류 기록은 막지 않음 · 결과 기록 세 번까지
   ② 07:30 원고 점검(없거나 틀리면 운영 메일, 대체물 없음) ③ 대표 휴대폰 시험 알림(요청 → 10분 실행이 같은 길로 → 결과)
   ④ 서버: 발송 기록 계획(claim·busy·갱신)·예전 GitHub 길은 08:30 전 Cloudflare 에 양보(cf_first)·시험 요청 하루 5번 ⑤ 서비스 워커·화면.
   아무것도 실제로 보내지 않아요(가짜 서버·가짜 중계). */
const fs = require('fs'), path = require('path'), os = require('os');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, got === undefined ? '' : JSON.stringify(got).slice(0, 300)); } };

(async () => {
  const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'omp-'));
  fs.copyFileSync(path.join(ROOT, 'worker', 'src', 'morning.js'), path.join(TMP, 'morning.mjs'));
  const M = await import(path.join(TMP, 'morning.mjs'));
  const env = { GAS_URL: 'https://script.google.com/x', PUSH_TOKEN: 'T'.repeat(32), VAPID_PUBLIC_KEY: 'p', VAPID_PRIVATE_KEY: 'k' };
  const T0 = Date.parse('2026-12-18T23:30:00Z'), day = '2026-12-19';   // 12/19 08:30 KST
  const text = '좋은 아침이에요, 대표님.\n서울 아파트 매매는 3주 연속 보합이고 전세는 조금 올랐어요. 오늘 볼 것 세 가지를 정리했어요.';
  const sha = require('crypto').createHash('sha256').update(text).digest('hex');
  const om = { v: '2', send: true, date: day, from: day, to: day, id: 'owner-20261219-v1', text, sha256: sha };
  const T = [{ id: 'a'.repeat(32), e: 'https://fcm.googleapis.com/fcm/send/1', p: 'x', a: 'y' }];
  const fake = o => { const calls = []; return { calls, gas: async b => {
    calls.push(b);
    if (b.action === 'pushTestStatus') return { ok: true, ledger: o.ledger || [], log: o.log || [] };
    if (b.action === 'pushOmTargets') return { ok: true, single: 'single' in o ? o.single : 1, items: o.items || T, own: 1, noKey: 0 };
    if (b.action === 'pushOmLedger') { if (b.claim) return 'claim' in o ? o.claim : { ok: true, request: 'cf-9' }; o.ledN = (o.ledN || 0) + 1; return o.ledN <= (o.ledFail || 0) ? null : { ok: true }; }
    if (b.action === 'omTestTake') return o.take || { ok: true, take: false };
    return { ok: true };
  } }; };
  const sendOk = sent => async (t, txt) => { sent.push(JSON.parse(txt)); return { ok: true }; };

  /* ① 보내지 않을 이유 */
  const st = (ledger, log) => ({ ledger: ledger || [], log: log || [] });
  const E = (status, at, x) => Object.assign({ mid: om.id, msha: sha, status, at }, x || {});
  check('① 이미 받음(accepted) → 안 보냄', M.sendSkip(st([E('accepted', T0 - 3e5)]), om, T0) === 'already_sent');
  check('① 10분 안의 보내는 중(claimed) → 다른 실행이 보내는 중', M.sendSkip(st([E('claimed', T0 - 3e5)]), om, T0) === 'busy');
  check('① v220·wk15 10분 지난 보내는 중(결과 불명 — 보냈을 수도 있음) → 그래도 다시 안 보냄(busy)', M.sendSkip(st([E('claimed', T0 - 11 * 6e4)]), om, T0) === 'busy' && M.sendSkip(st([E('claimed', T0 - 3 * 3600e3)]), om, T0) === 'busy');
  check('① wk15 결과 불명(unknown) → 다시 안 보냄 · 명시적 실패 세 번이면 그만', M.sendSkip(st([E('unknown', T0 - 6e4)]), om, T0) === 'unknown' && M.sendSkip(st([E('failed', 1), E('failed', 2), E('failed', 3)]), om, T0) === 'retry_limit');
  check('① 실패 기록·다른 원고 기록은 막지 않음', M.sendSkip(st([E('failed', T0 - 6e4), { mid: 'owner-20261219-v2', msha: 'f'.repeat(64), status: 'accepted', at: T0 }]), om, T0) === '');
  check('① 서버·기기 문제 보류(hold:server_…)는 막지 않음 — 12/18 예전 길 device_not_unique 기록', M.sendSkip(st([], [{ mid: om.id, result: 'hold:server_device_not_unique_or_inactive' }]), om, T0) === '');
  check('① 원고 내용 검사 보류는 그대로 막음', M.sendSkip(st([], [{ mid: om.id, result: 'hold:숫자 출처 확인 실패' }]), om, T0) === 'gate_hold');

  /* ① 발송 흐름 */
  let o = {}, f = fake(o), sent = [];
  let r = await M.morning(env, T0, { om, gas: f.gas, sendOne: sendOk(sent) });
  const cl = f.calls.find(x => x.action === 'pushOmLedger' && x.claim), fin = f.calls.filter(x => x.action === 'pushOmLedger' && !x.claim);
  const iCl = f.calls.indexOf(cl);
  check('① 보내기 전 보내는 중 칸 → 보냄 → 같은 칸을 결과로(request)', r.act === 'send' && r.okN === 1 && cl && cl.mid === om.id && cl.msha === sha && cl.day === day && sent.length === 1 && sent[0].t === 'om' && fin.length === 1 && fin[0].request === 'cf-9' && fin[0].okN === 1 && iCl < f.calls.indexOf(fin[0]), [r, f.calls.map(x => x.action + (x.claim ? ':claim' : ''))]);
  o = { claim: { ok: false, err: 'busy' } }; f = fake(o); sent = [];
  r = await M.morning(env, T0, { om, gas: f.gas, sendOne: sendOk(sent) });
  check('① 칸을 못 잡으면(다른 실행이 보내는 중) 안 보냄 — 겹침 없음', r.act === 'skip' && r.why === 'claim_busy' && sent.length === 0, r);
  o = { claim: null }; f = fake(o); sent = [];
  r = await M.morning(env, T0, { om, gas: f.gas, sendOne: sendOk(sent) });
  check('① 서버가 칸 요청에 답이 없으면 안 보냄(다음 10분 실행이 다시)', r.act === 'skip' && r.why === 'claim_server' && sent.length === 0, r);
  o = { ledFail: 2 }; f = fake(o); sent = [];
  r = await M.morning(env, T0, { om, gas: f.gas, sendOne: sendOk(sent) });
  check('① 결과 기록이 두 번 실패해도 세 번째에 남김', r.act === 'send' && r.recorded === true && f.calls.filter(x => x.action === 'pushOmLedger' && !x.claim).length === 3, r);
  o = { ledger: [E('claimed', T0 - 20 * 6e4, { via: 'gh' })] }; f = fake(o); sent = [];
  r = await M.morning(env, T0 + 10 * 6e4, { om, gas: f.gas, sendOne: sendOk(sent) });
  check('① wk15 08:10 — 예전 길이 잡아 둔 칸(결과 불명)이 남아 있으면 새 길도 보내지 않음(같은 원고 두 번 금지)', r.act === 'skip' && r.why === 'busy' && sent.length === 0, r);

  /* ② 07:30 원고 점검 */
  check('② 08:20~08:29 원고 점검(발송 직전)', M.phaseOf(T0 - 10 * 6e4) === 'pre' && M.phaseOf(T0 - 6e4) === 'pre' && M.phaseOf(T0 - 11 * 6e4) === '');
  check('② 07:50~07:59 에도 원고 점검(먼저 한 번) · 08:00 은 아님 · 예전 06:40·07:30 점검 없음', M.phaseOf(T0 - 40 * 6e4) === 'pre' && M.phaseOf(T0 - 31 * 6e4) === 'pre' && M.phaseOf(T0 - 30 * 6e4) === '' && M.phaseOf(T0 - 41 * 6e4) === '' && M.phaseOf(T0 - 110 * 6e4) === '' && M.phaseOf(T0 - 60 * 6e4) === '');
  { const f6 = fake({}); const r6 = await M.morning(env, T0 - 40 * 6e4, { om: null, gas: f6.gas }); const n6 = f6.calls.find(x => x.action === 'pushTestNote');
    check('② 07:50 원고 없음 → 운영 메일 사유에 07:50 점검 · 보내지 않음', r6.act === 'pre' && n6 && /^07:50 점검/.test(n6.reason) && !f6.calls.some(x => x.action === 'pushOmLedger'), [r6, n6]); }
  f = fake({});
  r = await M.morning(env, T0 - 10 * 6e4, { om: null, gas: f.gas });
  let note = f.calls.find(x => x.action === 'pushTestNote');
  check('② 원고가 없으면 운영 메일(premsg) · 보내지 않음', r.act === 'pre' && r.om !== 'ok' && note && note.mid === 'premsg' && /^08:20 점검/.test(note.reason) && /08:30 전/.test(note.reason) && !f.calls.some(x => x.action === 'pushOmLedger'), [r, note]);
  f = fake({});
  r = await M.morning(env, T0 - 10 * 6e4, { om, gas: f.gas });
  check('② 원고가 맞으면 메일 없음', r.act === 'pre' && r.om === 'ok' && !f.calls.some(x => x.action === 'pushTestNote'), [r, f.calls]);
  f = fake({});
  r = await M.morning(env, T0 - 10 * 6e4, { om, dy: null, gas: f.gas });
  note = f.calls.find(x => x.action === 'pushTestNote');
  check('② 공용 원고가 없으면 따로 알림(predaily) — 보류 표시가 대표 원고(mid)와 섞이지 않음', note && note.mid === 'predaily' && r.dy !== 'ok', [r, note]);

  /* ③ 대표 휴대폰 시험 알림 */
  f = fake({}); sent = [];
  r = await M.omTest(env, T0 - 15 * 3600e3, { gas: f.gas, sendOne: sendOk(sent) });
  check('③ 요청이 없으면 아무것도 안 보냄(10분 실행마다 서버에 한 번 묻기만)', r.act === 'skip' && r.why === 'none' && sent.length === 0 && f.calls.length === 1);
  f = fake({ take: { ok: true, take: true, single: 1, req: 123, items: T.concat([{ id: 'b'.repeat(32), e: 'https://fcm.googleapis.com/fcm/send/2', p: 'x', a: 'y' }]), own: 2, noKey: 1 } }); sent = [];
  r = await M.omTest(env, T0 - 15 * 3600e3, { gas: f.gas, sendOne: async (t, txt) => { sent.push(JSON.parse(txt)); return { ok: true }; } });
  let dn = f.calls.find(x => x.action === 'omTestDone');
  check('③ wk15 시험 알림도 1대만: 서버가 2대를 주면 한 대에도 안 보내고 결과(0대) 기록', r.act === 'skip' && r.why === 'test_targets_not_one' && sent.length === 0 && dn && dn.n === 0, [r, dn]);
  f = fake({ take: { ok: true, take: true, req: 123, items: T, own: 1, noKey: 0 } }); sent = [];
  r = await M.omTest(env, T0 - 15 * 3600e3, { gas: f.gas, sendOne: async (t, txt) => { sent.push(JSON.parse(txt)); return { ok: true }; } });
  check('③ wk15 예전 서버(single 표시 없음)면 1대여도 안 보냄(혼합 배포 안전)', r.act === 'skip' && sent.length === 0, r);
  f = fake({ take: { ok: true, take: true, single: 1, req: 123, items: T, own: 1, noKey: 0 } }); sent = [];
  r = await M.omTest(env, T0 - 15 * 3600e3, { gas: f.gas, sendOne: async (t, txt) => { sent.push(JSON.parse(txt)); return { ok: true }; } });
  dn = f.calls.find(x => x.action === 'omTestDone');
  check('③ 요청이 있으면 08:00 과 같은 길로 시험 알림(t:omt)을 정해진 대표 기기 1대에 · 결과 기록', r.act === 'test' && r.okN === 1 && sent.length === 1 && sent[0].t === 'omt' && sent[0].ti === '집예보 비서 시험 알림' && /아침 8시 30분/.test(sent[0].bd) && dn && dn.req === 123 && dn.n === 1 && dn.okN === 1, [r, dn]);
  check('③ 시험은 발송 기록(pushOmLedger)·원고 id 를 쓰지 않음', !f.calls.some(x => x.action === 'pushOmLedger') && !('mid' in sent[0]));
  check('③ 비밀값이 없으면 아무것도 안 함', (await M.omTest({ GAS_URL: 'x' }, T0, {})).why === 'no_secrets');

  /* ④ 서버 */
  const gs = fs.readFileSync(path.join(ROOT, 'tools', 'agent-backend.gs'), 'utf8');
  const cut = (a, b) => { const i = gs.indexOf(a), j = gs.indexOf(b, i + 1); if (i < 0 || j < 0) throw new Error('cut ' + a); return gs.slice(i, j); };
  const OWNER_MID = /^owner-(\d{8})-v\d{1,3}$/;
  const lp = new Function('OWNER_MID', cut('function pushOmLedgerPlan', 'function pushOmLedger(b)') + '\nreturn pushOmLedgerPlan;')(OWNER_MID);
  const B = x => Object.assign({ mid: om.id, msha: sha, day }, x || {});
  let p = lp([], B({ claim: true }), T0);
  check('④ 보내는 중 칸 만들기(via cf · claimed)', p.entry && p.entry.status === 'claimed' && p.entry.via === 'cf' && /^cf-\d+$/.test(p.entry.request), p);
  check('④ v220 칸이 있으면 시간이 지나도 busy(재청구 금지) · 불명이면 message_unknown · 명시적 실패만 새 칸(세 번까지)', lp([E('claimed', T0 - 6e4)], B({ claim: true }), T0).err === 'busy' && lp([E('claimed', T0 - 11 * 6e4)], B({ claim: true }), T0).err === 'busy' && lp([E('unknown', T0 - 6e4)], B({ claim: true }), T0).err === 'message_unknown' && !!lp([E('failed', T0 - 6e4)], B({ claim: true }), T0).entry && lp([E('failed', 1), E('failed', 2), E('failed', 3)], B({ claim: true }), T0).err === 'retry_limit');
  check('④ 이미 받았으면 칸도 결과도 안 됨', lp([E('accepted', T0 - 6e4)], B({ claim: true }), T0).err === 'message_already_sent' && lp([E('accepted', T0 - 6e4)], B({ okN: 1, n: 1 }), T0).err === 'message_already_sent');
  const mine = E('claimed', T0 - 6e4, { request: 'cf-1', via: 'cf' });
  p = lp([mine], B({ request: 'cf-1', okN: 1, n: 1 }), T0);
  check('④ 결과는 내 칸(request)을 accepted 로 · 없는 칸은 거절 · v220 칸 없이 결과만 오면 거절', p.update === mine && p.status === 'accepted' && lp([], B({ request: 'cf-1', okN: 1, n: 1 }), T0).err === 'request_not_claimed' && lp([], B({ okN: 0, n: 1 }), T0).err === 'request_not_claimed', p);
  const cf = new Function(cut('function omCfFirstPlan', 'function omCfFirst(P') + '\nreturn omCfFirstPlan;')();
  check('④ 예전 GitHub 길은 Cloudflare 가 살아 있으면 09:00 전 양보 · Cloudflare 가 2시간 넘게 조용하면 예전 길', cf({ at: T0 - 6e5 }, T0) === true && cf({ at: T0 - 6e5 }, T0 + 29 * 6e4) === true && cf({ at: T0 - 6e5 }, T0 + 30 * 6e4) === false && cf({ at: T0 - 3 * 3600e3 }, T0) === false && cf(null, T0) === false);
  check('④ 예전 길 원고 요청(pushTestClaim)이 기록 쓰기 전에 cf_first 로 끝남(보류 메일 없음 — info:)', /retryUnshown !== true && omCfFirst\(P, now\)\) \{ ownerSendNote\(P, \{ mid: b\.mid, result: 'info:cf_first' \}\); return \{ ok: false, err: 'cf_first' \}; \}/.test(cut('function pushTestClaim', 'function pushTestDone')));
  const pot = fs.readFileSync(path.join(ROOT, 'tools', 'push-owner-test.js'), 'utf8');
  check('④ 예전 길 스크립트: cf_first 면 보류 기록(pushTestNote) 없이 조용히 끝', pot.indexOf("/^(cf_first|not_send_window)/.test(String(r.reason))") > 0 && pot.indexOf("/^(cf_first|not_send_window)/.test(String(r.reason))") < pot.indexOf("post('pushTestNote',{mid:msg.mid"));
  const rq = new Function(cut('function omTestReqPlan', 'function omTestReq(b)') + '\nreturn omTestReqPlan;')();
  const tk = new Function(cut('function omTestTakePlan', 'function omTestTake()') + '\nreturn omTestTakePlan;')();
  let s1 = rq({}, T0).st;
  check('④ 시험 요청: 첫 요청 저장 · 15분 안 다시 누르면 대기 중 · 하루 5번 · 다음 날 다시', s1 && s1.n === 1 && s1.req === T0 && rq(s1, T0 + 6e4).pending === true && rq({ day, n: 5, req: T0 - 3600e3, done: T0 - 3500e3 }, T0).err === 'limit' && rq({ day: '2026-12-18', n: 5 }, T0).st.n === 1);
  check('④ 시험 가져가기: 대기 요청 한 번만(가져간 뒤·끝난 뒤·15분 지난 뒤는 안 됨)', tk(s1, T0 + 6e4) === true && tk(Object.assign({}, s1, { taken: T0 }), T0 + 6e4) === false && tk(Object.assign({}, s1, { done: T0 }), T0) === false && tk(s1, T0 + 16 * 6e4) === false);
  const disp = cut('function pushDispatch', '/* v169 원고를 알림에 직접 싣기');
  check('④ 시험 가져가기·결과는 PUSH_TOKEN, 요청·결과 보기는 운영자 카카오 세션(sessionUser + bIsAdmin) — v204 요청은 PUSH_TOKEN(운영 확인 수동 실행)도', /omTestTake'\) return pushTok\(b\) \?/.test(disp) && /omTestDone'\) return pushTok\(b\) \?/.test(disp) && /omTestReq'\) return omTestReq\(b\)/.test(disp) && /omTestStatus'\) return omTestStatus\(b\)/.test(disp) && /function omTestIsOps\(b\) \{[^\n]*sessionUser\(b\.s\)[^\n]*bIsAdmin\(u\.k\)/.test(gs) && /function omTestReq\(b\) \{\n  if \(!omTestIsOps\(b\)( && !pushTok\(b\))?\)/.test(gs) && /function omTestStatus\(b\) \{\n  if \(!omTestIsOps\(b\)\)/.test(gs));
  check('④ 서버 판 v172 이상 · 변경 요약 순서', Number((/const SERVER_VERSION = 'v(\d+)';/.exec(gs) || [])[1]) >= 172 && gs.indexOf('v172 변경 요약') > 0 && gs.indexOf('v172 변경 요약') < gs.indexOf('v171 변경 요약'));

  /* ⑤ 서비스 워커·화면·Cloudflare 연결 */
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const swF = new Function('asstPut', sw.slice(sw.indexOf('function omPayload'), sw.indexOf("self.addEventListener('push'")) + '\nreturn { omPayload, omShow };');
  const puts = []; const SWF = swF(async (k, v) => puts.push(k));
  const ev = j => ({ data: { json: () => j } });
  const op = SWF.omPayload(ev({ t: 'omt', day, ti: '집예보 비서 시험 알림', bd: '아침 8시 30분 비서톡이 이 휴대폰으로 갑니다' }));
  const shown = op && await SWF.omShow(op);
  check('⑤ 서비스 워커: 시험 알림(omt)을 같은 표시 길로 띄우고 원고 표시 기록(omsend)은 건드리지 않음', op && op.t === 'omt' && shown.title === '집예보 비서 시험 알림' && /아침 8시 30분/.test(shown.body) && puts.length === 0, [op, shown, puts]);
  const op2 = SWF.omPayload(ev({ t: 'om', mid: om.id, msha: sha, day, ti: 'x', bd: 'y' })); await SWF.omShow(op2);
  check('⑤ 진짜 원고(om)는 예전처럼 omsend 에 남김', puts.join() === 'omsend');
  check('⑤ sw 판 올림(jdj-v720 이상)', +((/const V = 'jdj-v(\d+)';/.exec(sw) || [])[1] || 0) >= 720);
  const page = fs.readFileSync(path.join(ROOT, 'assistant', 'index.html'), 'utf8');
  const blk = page.slice(page.indexOf('<div id="omtBox" hidden>'), page.indexOf('</div>', page.indexOf('<div id="omtBox" hidden>')));
  check('⑤ 화면: 알림 설정에 [대표 휴대폰 시험 알림 보내기] — 처음엔 숨김, 운영자 세션 확인(omTestStatus) 뒤에만 보임', blk.indexOf('id="omtSend">대표 휴대폰 시험 알림 보내기</button>') > 0 && /fbPost\(\{ action: 'omTestStatus', s: tok \}\)\.then\(function \(r\) \{\n      if \(!r \|\| !r\.ok\) return;\n      \$\('omtBox'\)\.hidden = false;/.test(page));
  check('⑤ 화면: 요청은 기존 서버 창구(fbPost)로만 — 새 POST 줄 없음', /fbPost\(\{ action: 'omTestReq', s: tok \}\)/.test(page) && !/omTest[A-Za-z]*'[^\n]*method\s*:\s*'POST/.test(page));
  check('⑤ 화면 결과 문구: 보낸 대수 · 보낼 기기 없음 · 받지 못함 안내', /대표 기기 ' \+ r\.n \+ '대 중 ' \+ r\.okN \+ '대에 보냈어요/.test(page) && /보낼 대표 기기가 없어요/.test(page) && /받지 못했어요/.test(page));
  const idx = fs.readFileSync(path.join(ROOT, 'worker', 'src', 'index.js'), 'utf8');
  check('⑤ Cloudflare 10분 실행이 시험 요청도 확인(omTest) · 판 wk7', /ctx\.waitUntil\(omTest\(env,/.test(idx) && /const WK_VERSION = 'wk([7-9]|[1-9][0-9])';/.test(idx));

  console.log(`대표 비서톡 오류 막기(07:30 점검·보내는 중 칸·시험 알림): ${pass}개 통과, ${fail}개 실패`);
  process.exitCode = fail ? 1 : 0;
})();
