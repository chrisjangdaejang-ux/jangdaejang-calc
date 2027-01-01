/* 비서톡 '보낸 수·받은 수·누른 수'·시험 수신기 v2 — 실행: node tools/push-count-test.js
   대표 12/27 13:50 KST 지시 + ChatGPT #866 8112999104 반례 수정:
   ① 251대 + 같은 ACK 100번 → 351·140% 이던 것 → 같은 기기는 한 번, 800대 넘으면 늘리지 않고 '불완전'
   ② 다섯 칸을 한 속성에 넣어 9KB 초과 → 칸마다 속성 하나, 꽉 채워도 9KB 안
   ③ 원고 id 없이 날짜로만 세어 이전 원고 ACK 가 섞임 → 서버가 정한 지금 원고(ref)와 같을 때만, 예전 판(원고 id 없음)·저장 실패는 '불완전'
   ④ 시험 수신기: 표시한 기기가 0 으로 나오던 것 → 기기 번호 앞 10자로 정확히, 접수 30분 뒤에만 미수신 경보, 미등록·대상 아님은 따로
   발송 대상은 바꾸지 않음(세기만). 실발송·네트워크 0 */
const fs = require('fs'), path = require('path'), crypto = require('crypto'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, got === undefined ? '' : JSON.stringify(got).slice(0, 400)); } };
const sha = s => crypto.createHash('sha256').update(String(s), 'utf8').digest('hex');
const hex = i => sha('dev' + i).slice(0, 32);

(async () => {
  const SIM = require('./owner-server-sim.js');
  let now = Date.parse('2026-12-27T23:05:00Z');   // 12/28 08:05 KST
  const s = SIM.make({ now: () => now });
  const P = s.fn('PropertiesService').getScriptProperties();
  const plan = s.fn('pushCntPlan'), stats = s.fn('pushDayStatsPlan'), save = s.fn('pushCntSave'), N = s.fn('pushCntN');
  const day = '2026-12-28', mid = 'daily-20261228-v1', msha = 'b'.repeat(64), ref = mid + ':' + msha;
  const L = n => [{ at: now - 3600000, day, mid, msha, status: 'accepted', via: 'cf', n, okN: n }];
  const row = (id, o) => Object.assign(['k' + id, 'https://fcm.googleapis.com/x', 1, '', day, '', '', '{"p":"x","a":"y"}', ''], o || {});

  /* ① 반례: 251대 고유 + 251번째 같은 ACK 100번 */
  s.setProp('PUSH_DAILY_LEDGER', JSON.stringify(L(251)));
  for (let i = 0; i < 251; i++) save(P, 'dy', 'sh', hex(i), row(hex(i)), { mid, msha }, now);
  for (let j = 0; j < 100; j++) save(P, 'dy', 'sh', hex(250), row(hex(250)), { mid, msha }, now);
  const c1 = { dy_sh: JSON.parse(s.prop('PUSH_CNT_dy_sh')) };
  let st = stats(c1, L(251), [], day, now, [hex(250).slice(0, 6)], [row(hex(250))]);
  check('① 251대 + 같은 ACK 100번 → 표시 251 · 100%(예전 351·140%)', st.dy.sh === 251 && st.dy.rate === 100 && st.dy.state === 'ok', st.dy);
  check('① 251번째 기기를 시험 수신기로 지정 → 받음(예전 sh=0·probe_miss)', st.probe[0].sh === 1 && st.probe[0].state === 'target' && st.warn.indexOf('probe_miss') < 0, st);
  /* 800대 상한: 넘으면 늘리지 않고 불완전 */
  let big = { st: null }; for (let i = 0; i < 900; i++) big = plan(big.st, day, ref, hex(i).slice(0, 10));
  check('① 800대 넘으면 800에서 멈추고 full 표시(늘리지 않음)', N(big.st) === 800 && big.st.full === 1 && big.added === false, [N(big.st), big.st.full]);
  st = stats({ dy_sh: big.st }, L(900), [], day, now, [], []);
  check('① 상한을 넘긴 날은 불완전 · 비율 계산 안 함', st.dy.state === 'incomplete' && st.dy.why.indexOf('cap') >= 0 && st.dy.rate === null && st.warn.indexOf('cnt_incomplete') >= 0, st.dy);
  /* ② 다섯 칸 꽉 채워도 칸마다 9KB 안 */
  const sizes = ['dy_sh', 'dy_ck', 'om_sh', 'om_ck', 'omt_ck'].map(() => Buffer.byteLength(JSON.stringify(big.st), 'utf8'));
  check('② 칸마다 속성 하나 · 800대 꽉 채워도 9KB(9,216B) 안', sizes.every(x => x < 9216), sizes);
  const gs = fs.readFileSync(path.join(ROOT, 'tools', 'agent-backend.gs'), 'utf8');
  check('② 예전 한 속성(PUSH_DAY_CNT) 저장 없음', !/setProperty\('PUSH_DAY_CNT'/.test(gs));
  /* ③ 원고 혼입 */
  const prev = plan(null, day, 'daily-20261228-v1:' + 'a'.repeat(64), hex(1).slice(0, 10)).st;
  const L2 = [{ at: now - 7200000, day, mid: 'daily-20261228-v1', msha: 'a'.repeat(64), status: 'accepted', n: 1, okN: 1 }, { at: now - 3600000, day, mid: 'daily-20261228-v2', msha: 'c'.repeat(64), status: 'accepted', n: 1, okN: 1 }];
  st = stats({ dy_sh: prev }, L2, [], day, now, [], []);
  check('③ 같은 날 이전 원고 표시 1 + 지금 v2 접수 1 → 지금 원고 표시 0(예전 1·100%)', st.dy.mid === 'daily-20261228-v2' && st.dy.sh === 0 && st.dy.rate === 0, st.dy);
  s.setProp('PUSH_DAILY_LEDGER', JSON.stringify(L2)); s.setProp('PUSH_CNT_dy_sh', '');
  const r3 = save(P, 'dy', 'sh', hex(7), row(hex(7)), { mid: 'daily-20261228-v1', msha: 'a'.repeat(64) }, now);
  check('③ 늦게 온 이전 원고 ACK 는 세지 않음(지금 원고와 다름)', r3.saved === false && r3.why === 'not_target' && !s.prop('PUSH_CNT_dy_sh'), r3);
  const r4 = save(P, 'dy', 'sh', hex(7), row(hex(7)), { mid: 'daily-20261228-v2', msha: 'd'.repeat(64) }, now);
  check('③ 원고 id 는 같고 해시가 다르면 세지 않음', r4.saved === false, r4);
  const r5 = save(P, 'dy', 'sh', hex(7), row(hex(7)), {}, now);
  check('③ 예전 판(원고 id 없음) → 세지 않고 불완전 표시', r5.why === 'legacy' && JSON.parse(s.prop('PUSH_CNT_BAD')).legacy === 1, r5);
  st = stats({ bad: JSON.parse(s.prop('PUSH_CNT_BAD')) }, L2, [], day, now, [], []);
  check('③ 예전 판 신호가 있는 날은 불완전(0 이나 정상으로 안 보임)', st.dy.state === 'incomplete' && st.dy.why.indexOf('legacy') >= 0 && st.dy.rate === null, st.dy);
  /* 보낸 대상이 아닌 기기 */
  s.setProp('PUSH_DAILY_LEDGER', JSON.stringify(L(3))); s.setProp('PUSH_CNT_BAD', '');
  check('대상 아님: 아침 끔', save(P, 'dy', 'sh', hex(8), row(hex(8), { 2: 0 }), { mid, msha }, now).why === 'not_target');
  check('대상 아님: 키 없음', save(P, 'dy', 'sh', hex(8), row(hex(8), { 7: '' }), { mid, msha }, now).why === 'not_target');
  check('대상 아님: 대표 줄(공용 원고 대상에서 빠짐)', save(P, 'dy', 'sh', hex(8), row(hex(8), { 8: 1 }), { mid, msha }, now).why === 'not_target');
  check('대상 맞음: 한 번 세고 두 번째는 dup', save(P, 'dy', 'sh', hex(8), row(hex(8)), { mid, msha }, now).saved === true && save(P, 'dy', 'sh', hex(8), row(hex(8)), { mid, msha }, now).why === 'dup');
  s.setProp('PUSH_DAILY_LEDGER', JSON.stringify([{ ...L(3)[0], status: 'failed' }])); s.setProp('PUSH_CNT_dy_sh', '');
  check('공용 원고 접수가 없는 날(실패만)은 세지 않음', save(P, 'dy', 'sh', hex(9), row(hex(9)), { mid, msha }, now).why === 'not_target');
  st = stats({}, [{ ...L(3)[0], status: 'unknown' }], [], day, now, [], []);
  check('발송 결과 불명인 날: 불완전(성공률 없음)', st.dy.state === 'incomplete' && st.dy.why.indexOf('send_unknown') >= 0 && st.dy.rate === null, st.dy);
  check('보낸 기록 없는 날: state none · 경보 없음', stats({}, [], [], day, now, [], []).dy.state === 'none' && stats({}, [], [], day, now, [], []).warn.length === 0);
  check('표시가 접수보다 많으면 불완전', stats({ dy_sh: plan(plan(null, day, ref, 'aaaaaaaaa1').st, day, ref, 'aaaaaaaaa2').st }, L(1), [], day, now, [], []).dy.why.indexOf('sh_gt_okN') >= 0);
  /* ④ 시험 수신기 */
  const pid = hex(42), pr = [pid.slice(0, 6)];
  st = stats({}, [{ ...L(5)[0], at: now - 10 * 60000 }], [], day, now, pr, [row(pid)]);
  check('④ 접수 10분 뒤 시험 수신기 미표시 → 아직 경보 없음(늦은 도착 허위 미수신 막기)', st.warn.indexOf('probe_miss') < 0 && st.probe[0].sh === 0, st);
  st = stats({}, L(5), [], day, now, pr, [row(pid)]);
  check('④ 접수 30분 넘어도 미표시 → probe_miss', st.warn.indexOf('probe_miss') >= 0, st);
  st = stats({}, L(5), [], day, now, pr, []);
  check('④ 신청 줄 없는 시험 수신기 → 미수신이 아니라 미등록(probe_setup)', st.probe[0].state === 'unregistered' && st.warn.indexOf('probe_miss') < 0 && st.warn.indexOf('probe_setup') >= 0, st);
  st = stats({}, L(5), [], day, now, pr, [row(pid, { 2: 0 })]);
  check('④ 아침 끈 시험 수신기 → 대상 아님(probe_setup)', st.probe[0].state === 'not_target' && st.warn.indexOf('probe_miss') < 0, st);
  const pid2 = pid.slice(0, 6) + 'f'.repeat(26);
  st = stats({ dy_sh: plan(null, day, ref, pid2.slice(0, 10)).st }, L(5), [], day, now, pr, [row(pid)]);
  check('④ 앞 6자만 같은 다른 기기의 표시는 시험 수신기 것으로 안 침(앞 10자)', st.probe[0].sh === 0, st.probe);
  /* 대표 원고(om)·시험 알림(omt) */
  const omid = 'owner-20261228-v1', omsha = 'e'.repeat(64);
  s.setLedger([{ request: 'cf-1', sha: 'cf', at: now - 600000, day, mid: omid, msha: omsha, status: 'accepted', via: 'cf', n: 1, okN: 1, to: [hex(5).slice(0, 6)] }]);
  check('대표 원고: 보낸 기기(to)만 셈', save(P, 'om', 'sh', hex(5), row(hex(5), { 8: 1 }), { mid: omid, msha: omsha }, now).saved === true && save(P, 'om', 'ck', hex(6), row(hex(6), { 8: 1 }), { mid: omid }, now).why === 'not_target');
  s.setProp('OM_TEST', JSON.stringify({ day, req: now - 120000, taken: now - 60000, toId: hex(5), done: now }));
  check('시험 알림 누름: 고른 기기 전체 번호만', save(P, 'omt', 'ck', hex(5), row(hex(5)), {}, now).saved === true && save(P, 'omt', 'ck', hex(6), row(hex(6)), {}, now).why === 'not_target');
  check('모르는 종류·칸은 안 셈', save(P, 'zz', 'sh', hex(5), row(hex(5)), {}, now).why === 'kind' && save(P, 'dy', 'zz', hex(5), row(hex(5)), {}, now).why === 'kind');

  /* 실제 doPost: 시뮬레이터 기기 줄은 키 없음 → 공용 원고 대상 아님으로 세지 않음, pushDiag 는 cnt·토큰 */
  s.setProp('PUSH_DAILY_LEDGER', JSON.stringify(L(10))); s.setProp('PUSH_CNT_dy_sh', ''); s.setProp('PUSH_CNT_BAD', '');
  const a1 = s.post({ action: 'pushAck', t: 'dy', id: s.devId, mid, msha });
  check('doPost pushAck t=dy · 대상 아닌 줄 → ok:true · 안 셈', a1.ok === true && a1.saved === false && !s.prop('PUSH_CNT_dy_sh'), a1);
  const a2 = s.post({ action: 'pushAck', t: 'dy', id: 'f'.repeat(32), mid, msha });
  check('doPost 신청 줄에 없는 기기 → 안 셈', a2.ok && !s.prop('PUSH_CNT_dy_sh'), a2);
  const dg = s.post({ action: 'pushDiag', tok: s.token });
  check('pushDiag cnt: 공용 원고 숫자·상태', dg && dg.ok && dg.cnt && dg.cnt.dy.n === 10 && dg.cnt.dy.sh === 0 && dg.cnt.dy.state === 'ok', dg && dg.cnt);
  check('pushDiag 숫자에 기기 번호 전체·주소 없음', !JSON.stringify(dg.cnt).includes(s.devId) && !/fcm\.googleapis/.test(JSON.stringify(dg.cnt)));
  const dgNo = s.post({ action: 'pushDiag' });
  check('pushDiag 는 여전히 토큰 필요', !dgNo || dgNo.ok !== true || !dgNo.cnt, dgNo);
  check('발송 대상 함수(pushDailyTargetsPlan·pushOmPick)는 시험 수신기 목록을 읽지 않음(세기만)', !/function pushDailyTargetsPlan[\s\S]{0,900}PUSH_PROBE/.test(gs) && !/function pushOmPick[\s\S]{0,1500}PUSH_PROBE/.test(gs));

  /* 서비스 워커 */
  const SW = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const mk = () => {
    const ev = {}, posts = [], opened = [];
    const endpoint = 'https://fcm.googleapis.com/fcm/send/probe-phone-xyz';
    const ctx = {
      self: null, console, URL, TextEncoder, crypto: crypto.webcrypto, AbortSignal, setTimeout, clearTimeout,
      location: new URL('https://chrisjangdaejang-ux.github.io/jangdaejang-calc/sw.js'),
      importScripts() {}, caches: { open: async () => ({}), keys: async () => [] },
      indexedDB: { open() { return {}; } },   // 기기 저장소가 멈춘 경우(알림은 1.5초 안에 뜸)
      fetch: async (u, o) => {
        if (/agents\.js$/.test(String(u))) return { text: async () => "const API = 'https://script.google.com/macros/s/TEST/exec';" };
        posts.push(o && o.body ? JSON.parse(o.body) : null); return { ok: true, json: async () => ({ ok: true }) };
      }
    };
    ctx.self = { location: ctx.location, addEventListener: (n, f) => { ev[n] = f; }, registration: { showNotification: async () => {}, pushManager: { getSubscription: async () => ({ endpoint }) } },
      clients: { claim() {}, matchAll: async () => [], openWindow: async u => { opened.push(u); return null; } }, skipWaiting() {} };
    vm.createContext(ctx); vm.runInContext(SW, ctx);
    return { ev, posts, opened, id: sha(endpoint).slice(0, 32) };
  };
  const click = async (data) => { const w = mk(), ws = []; w.ev.notificationclick({ notification: { data, close() {} }, action: '', waitUntil: x => { ws.push(x); } }); await Promise.all(ws.map(x => Promise.resolve(x).catch(() => null))); return w; };
  const k1 = await click({ u: 'https://chrisjangdaejang-ux.github.io/jangdaejang-calc/assistant/', id: 'dy:' + mid });
  check('SW 공용 원고 누름 → t=clk k=dy 원고 id·기기 번호만 + 화면 열림', k1.posts.length === 1 && k1.posts[0].t === 'clk' && k1.posts[0].k === 'dy' && k1.posts[0].mid === mid && k1.posts[0].id === k1.id && JSON.stringify(Object.keys(k1.posts[0]).sort()) === '["action","id","k","mid","t"]' && k1.opened.length === 1, k1.posts);
  const k3 = await click({ u: 'x', id: 'omt' });
  check('SW 시험 알림 누름 → k=omt(원고 id 없음)', k3.posts.length === 1 && k3.posts[0].k === 'omt' && !('mid' in k3.posts[0]), k3.posts);
  const k4 = await click({ u: 'x', id: 'rp:r0123456789abcd' });
  check('SW 다른 알림 누름은 안 보냄', k4.posts.length === 0, k4.posts);
  const w = mk(); let wt = null;
  w.ev.push({ data: { json: () => ({ t: 'dy', mid, msha, day: '2026-12-28', ti: 't', bd: 'b' }) }, waitUntil: p => { wt = p; } }); await wt;
  const ack = w.posts.find(x => x && x.t === 'dy');
  check('SW 공용 원고 표시 ACK 에 원고 id·해시(본문 없음)', ack && ack.mid === mid && ack.msha === msha && !/"bd"|"ti"/.test(JSON.stringify(ack)), w.posts);

  /* [여기서는 그만 받기](#1017): 로그인 표식이 없는 기기의 공용 원고에만 단추 · 누르면 이 브라우저만 끔 */
  { const kv = new Map(), kdb = () => { const rq = {}; setTimeout(() => { rq.result = { close() {}, createObjectStore() {}, transaction: () => { const tx = { objectStore: () => ({ put: (v, k) => { kv.set(k, v); setTimeout(() => tx.oncomplete && tx.oncomplete(), 0); }, get: k => { const g = {}; setTimeout(() => { g.result = kv.get(k); g.onsuccess && g.onsuccess(); }, 0); return g; } }) }; return tx; } }; rq.onsuccess && rq.onsuccess(); }, 0); return rq; };
    const go = async (o, j, act) => { kv.clear(); const ev = {}, shown = [], posts = [], opened = []; let sub = { endpoint: 'https://fcm.googleapis.com/fcm/send/browser-a', unsubscribe: async () => { if (o.noUn) throw Error('x'); if (o.rotate) return true; sub = null; return true; } };
      const ctx = { console, URL, TextEncoder, Uint8Array, crypto: crypto.webcrypto, AbortSignal, setTimeout, clearTimeout, location: new URL('https://chrisjangdaejang-ux.github.io/jangdaejang-calc/sw.js'), importScripts() {}, caches: { open: async () => ({}), keys: async () => [] }, indexedDB: { open: kdb },
        fetch: async (u, q) => { if (/agents\.js$/.test(String(u))) return { text: async () => "const API = 'https://script.google.com/macros/s/TEST/exec';" }; if (o.net) throw Error('net'); posts.push(JSON.parse(q.body)); if (o.rotate === 1 && JSON.parse(q.body).action === 'pushUnsub') { o.rotate = 2; sub = { endpoint: 'https://fcm.googleapis.com/fcm/send/browser-b', unsubscribe: async () => { sub = null; return true; } }; } return { ok: true, json: async () => ({ ok: true }) }; } };
      ctx.self = { location: ctx.location, addEventListener: (n, f) => { ev[n] = f; }, registration: { showNotification: async (t, x) => { shown.push(x); }, getNotifications: async () => [], pushManager: { getSubscription: async () => sub } }, clients: { claim() {}, matchAll: async () => [], openWindow: async u => { opened.push(u); return null; } }, skipWaiting() {} };
      vm.createContext(ctx); vm.runInContext(SW, ctx);
      if (j) { let p; ev.push({ data: { json: () => j }, waitUntil: x => { p = x; } }); await p; }
      if (o.gone) sub = null;
      if (act) { const ws = []; posts.length = 0; ev.notificationclick({ notification: { data: shown[0].data, close() {} }, action: act, waitUntil: x => ws.push(x) }); await Promise.all(ws); }
      return { shown, posts, opened, sub, kv: new Map(kv) }; };
    const J = { t: 'dy', mid, msha, day: '2026-12-28', ti: 't', bd: 'b' }, has = r => (r.shown[0].actions || []).some(a => a.action === 'stop' && a.title === '여기서는 그만 받기');
    check('표식 없는 기기(na:1)에만 그만 받기 단추', has(await go({}, Object.assign({ na: 1 }, J))) && !has(await go({}, J)) && !has(await go({}, Object.assign({}, J, { t: 'om', mid: 'owner-20261228-v1', na: 1 }))));
    const N = Object.assign({ na: 1 }, J), r = await go({}, N, 'stop'), pid = sha('https://fcm.googleapis.com/fcm/send/browser-a').slice(0, 32);
    check('누르면 서버 줄 삭제 요청 · 구독 해지 · 번호 기억 · 화면은 안 열림 · 껐다고 알림', r.posts.length === 1 && r.posts[0].action === 'pushUnsub' && /browser-a$/.test(r.posts[0].e) && r.sub === null && r.kv.get('pstop')[0] === pid && r.kv.get('pstop')[1] > 0 && r.opened.length === 0 && /보내지 않아요/.test(r.shown[1].body), [r.posts, r.shown]);
    const a = await go({ net: 1 }, N, 'stop'); check('통신이 끊겨도 이 브라우저 구독은 해지 → 껐다고 알림', a.sub === null && /보내지 않아요/.test(a.shown[1].body), a.shown);
    const b = await go({ net: 1, noUn: 1 }, N, 'stop'); check('둘 다 안 되면 껐다고 하지 않음 · 번호도 남기지 않음', !!b.sub && /끄지 못했어요/.test(b.shown[1].body) && !b.kv.get('pstop'), [b.shown, [...b.kv]]);
    const d = await go({ gone: 1 }, N, 'stop'); check('알림이 떠 있는 사이 구독이 사라졌어도 그만 받기를 기억', d.kv.get('pstop')[0] === '*' && d.posts.length === 0 && /보내지 않아요/.test(d.shown[1].body), [...d.kv]);
    /* 누르는 사이 휴대폰이 알림 주소를 바꿈: 새 주소도 함께 끔 */
    const q = await go({ rotate: 1 }, N, 'stop'); check('누르는 사이 알림 주소가 바뀌어도 새 주소까지 모두 끔 · 주소 바뀜 처리도 잇지 않게 표시', q.sub === null && q.kv.get('poff') === 1 && q.posts.filter(x => x.action === 'pushUnsub').map(x => x.e.slice(-9)).join() === 'browser-a,browser-b', [q.posts, [...q.kv]]);
    check('둘 다 안 되면 끔 표시도 되돌림', b.kv.get('poff') !== 1, [...b.kv]);
    const c = await go({}, N, 'x'); check('알림 본문을 누르면 지금처럼 화면이 열림', c.opened.length === 1 && !!c.sub, c.opened); }

  /* 표시 확인 줄 */
  const OSC = require('./owner-shown-check.js');
  const ln = OSC.cntLines({ cnt: { day, dy: { mid, state: 'incomplete', why: ['legacy'], n: 10, okN: 10, sh: 5, ck: 1, rate: null }, om: { state: 'none' }, probe: [{ id6: 'aaaaa9', state: 'unregistered' }], warn: ['cnt_incomplete', 'probe_setup'] } });
  check('줄: 불완전 사유·비율 계산 안 함', ln[0].includes('불완전') && ln[0].includes('예전 판') && !ln[0].includes('받은 비율'), ln);
  check('줄: 시험 수신기 미등록·경보', ln.some(x => x.includes('aaaaa9') && x.includes('등록 안 됨')) && ln.some(x => x.includes('⚠ 경보') && x.includes('불완전')), ln);
  check('줄: 읽기 실패는 불완전으로', OSC.cntLines({ cnt: { err: 1 } })[0].includes('불완전'));

  console.log('비서톡 보냄·받음·누름·시험 수신기 v2: ' + pass + '개 통과, ' + fail + '개 실패');
  process.exit(fail ? 1 : 0);
})();
