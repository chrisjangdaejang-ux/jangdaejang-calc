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
  const stats = s.fn('pushDayStatsPlan'), REP = s.fn('pushReport'), day0R = () => s.fn('pushReports')('2026-12-28');
  const day = '2026-12-28', mid = 'daily-20261228-v1', msha = 'b'.repeat(64), ref = mid + ':' + msha;
  const L = n => [{ at: now - 3600000, day, mid, msha, status: 'accepted', via: 'cf', n, okN: n }];
  const row = (id, o) => Object.assign(['k' + id, 'https://fcm.googleapis.com/x', 1, '', day, '', '', '{"p":"x","a":"y"}', ''], o || {});

  for (let i = 0; i < 251; i++) s.rows.push(row(hex(i))); s.rows.push(row(hex(999)));
  const ref2 = ref, sentAt = now - 3600000, ack = (id, step, m) => REP(P, Object.assign({ k: 'k' + id, kind: 'dy', step, at: now, mid, msha }, m));
  const RL = (n, step, rf, k) => Array.from({ length: n }, (_, i) => ({ k: k ? 'k' + k : 'k' + hex(i), kind: 'dy', step: step || 'shown', ref: rf || ref }));
  /* ① 반례: 251대 고유 + 251번째 같은 보고 100번 — 숫자는 어디에도 따로 적지 않고 보고 줄에서 셈 */
  s.sentTo(Array.from({ length: 251 }, (_, i) => hex(i)), day, ref, sentAt); s.setProp('PUSH_DAILY_LEDGER', JSON.stringify(L(251)));
  for (let i = 0; i < 251; i++) ack(hex(i), 'shown'); for (let j = 0; j < 100; j++) ack(hex(250), 'shown');
  let st = stats(day0R(), false, L(251), [], day, now, [hex(250).slice(0, 6)], [row(hex(250))]);
  check('① 251대 + 같은 보고 100번 → 표시 251 · 100%(예전 351·140%)', st.dy.sh === 251 && st.dy.rate === 100 && st.dy.state === 'ok', st.dy);
  check('① 251번째 기기를 시험 수신기로 지정 → 받음(예전 sh=0·probe_miss)', st.probe[0].sh === 1 && st.probe[0].state === 'target' && st.warn.indexOf('probe_miss') < 0, st);
  check('① 보낸 기록이 없는 기기 → 세지 않음', ack(hex(999), 'shown') === 'no' && day0R().length === 251);
  st = stats(RL(2000), false, L(2000), [], day, now, [], []); check('① 기기 수 상한 없음(예전 800대에서 불완전) · 2000대도 그대로 셈', st.dy.sh === 2000 && st.dy.rate === 100, st.dy);
  const gs = fs.readFileSync(path.join(ROOT, 'tools', 'agent-backend.gs'), 'utf8');
  check('② 숫자를 따로 적는 속성이 없음(지우기만 남음)', !/setProperty\((pushCntKey|'PUSH_(CNT|RX|LAT|DAY_CNT))/.test(gs) && !/function pushCnt/.test(gs));
  /* ③ 원고 혼입 */
  const L2 = [{ at: now - 7200000, day, mid, msha: 'a'.repeat(64), status: 'accepted', n: 1, okN: 1 }, { at: now - 3600000, day, mid: 'daily-20261228-v2', msha: 'c'.repeat(64), status: 'accepted', n: 1, okN: 1 }];
  st = stats(RL(1, 'shown', mid + ':' + 'a'.repeat(64)), false, L2, [], day, now, [], []);
  check('③ 같은 날 이전 원고 표시 1 + 지금 v2 접수 1 → 지금 원고 표시 0(예전 1·100%)', st.dy.mid === 'daily-20261228-v2' && st.dy.sh === 0 && st.dy.rate === 0, st.dy);
  check('③ 원고 번호는 같고 지문이 다르면 적지 않음', ack(hex(7), 'shown', { msha: 'd'.repeat(64) }) === 'no');
  /* 예전 판(원고 번호 없는 보고): 그날 그 기기로 보낸 원고가 하나뿐이면 그 원고로, 둘이면 어느 것인지 몰라 그날을 불완전으로 */
  s.rows.push(row(hex(300)), row(hex(301))); s.sentTo([hex(300), hex(301)], day, ref, sentAt); const r5 = s.post({ action: 'pushAck', t: 'dy', id: hex(300) }), r6 = s.post({ action: 'pushAck', t: 'clk', k: 'dy', id: hex(300) });
  check('③ 예전 판 보고 · 보낸 원고 하나 → 그 원고로 적음(표시·누름)', r5.saved && r6.saved && day0R().filter(x => x.k === 'k' + hex(300) && x.ref === ref).length === 2 && !s.fn('pushLost')(P, day), [r5, r6]);
  s.sentTo([hex(301)], day, ref, sentAt); s.sentTo2([[hex(301), ref], [hex(301), 'daily-20261228-v2:' + 'c'.repeat(64)]], sentAt); const r7 = s.post({ action: 'pushAck', t: 'dy', id: hex(301) });
  check('③ 예전 판 보고 · 보낸 원고 둘 → 적지 않고 그날 불완전', r7.ok && !r7.saved && s.fn('pushLost')(P, day) === true, r7);
  st = stats(RL(3), true, L(3), [], day, now, [], []); check('기록 장애가 있던 날: 불완전(0 이나 정상으로 안 보임)', st.dy.state === 'incomplete' && st.dy.why.indexOf('save_err') >= 0 && st.dy.rate === null, st.dy);
  st = stats([], false, [{ ...L(3)[0], status: 'unknown' }], [], day, now, [], []);
  check('발송 결과 불명인 날: 불완전(성공률 없음)', st.dy.state === 'incomplete' && st.dy.why.indexOf('send_unknown') >= 0 && st.dy.rate === null, st.dy);
  check('보낸 기록 없는 날: state none · 경보 없음', stats([], false, [], [], day, now, [], []).dy.state === 'none' && stats([], false, [], [], day, now, [], []).warn.length === 0);
  check('표시가 접수보다 많으면 불완전', stats(RL(2), false, L(1), [], day, now, [], []).dy.why.indexOf('sh_gt_okN') >= 0);
  check('누름은 표시와 따로 셈', (x => x.dy.sh === 0 && x.dy.ck === 2)(stats(RL(2, 'clk'), false, L(3), [], day, now, [], [])));
  /* ④ 시험 수신기 */
  const pid = hex(42), pr = [pid.slice(0, 6)];
  st = stats([], false, [{ ...L(5)[0], at: now - 10 * 60000 }], [], day, now, pr, [row(pid)]);
  check('④ 접수 10분 뒤 시험 수신기 미표시 → 아직 경보 없음(늦은 도착 허위 미수신 막기)', st.warn.indexOf('probe_miss') < 0 && st.probe[0].sh === 0, st);
  st = stats([], false, L(5), [], day, now, pr, [row(pid)]);
  check('④ 접수 30분 넘어도 미표시 → probe_miss', st.warn.indexOf('probe_miss') >= 0, st);
  st = stats([], false, L(5), [], day, now, pr, []);
  check('④ 신청 줄 없는 시험 수신기 → 미수신이 아니라 미등록(probe_setup)', st.probe[0].state === 'unregistered' && st.warn.indexOf('probe_miss') < 0 && st.warn.indexOf('probe_setup') >= 0, st);
  st = stats([], false, L(5), [], day, now, pr, [row(pid, { 2: 0 })]);
  check('④ 아침 끈 시험 수신기 → 대상 아님(probe_setup)', st.probe[0].state === 'not_target' && st.warn.indexOf('probe_miss') < 0, st);
  const pid2 = pid.slice(0, 6) + 'f'.repeat(26);
  st = stats(RL(1, 'shown', ref, pid2), false, L(5), [], day, now, pr, [row(pid)]);
  check('④ 앞 6자만 같은 다른 기기의 표시는 시험 수신기 것으로 안 침(번호 전체)', st.probe[0].sh === 0, st.probe);
  /* 대표 원고(om) */
  const omid = 'owner-20261228-v1', omsha = 'e'.repeat(64), O = [{ request: 'cf-1', sha: 'cf', at: now - 600000, day, mid: omid, msha: omsha, status: 'accepted', via: 'cf', n: 1, okN: 1, to: [hex(5)] }]; s.setLedger(O);
  check('대표 원고: 보낸 기기(to)만 적고 셈', ack(hex(5), 'shown', { kind: 'om', mid: omid, msha: omsha }) === 'new' && ack(hex(6), 'clk', { kind: 'om', mid: omid, msha: '' }) === 'no' && stats(day0R(), false, [], O, day, now, [], []).om.sh === 1);
  check('모르는 종류는 적지 않음', ack(hex(5), 'shown', { kind: 'zz' }) === 'no');

  /* 실제 doPost: 시뮬레이터 기기 줄은 키 없음 → 공용 원고 대상 아님으로 세지 않음, pushDiag 는 cnt·토큰 */
  s.setProp('PUSH_DAILY_LEDGER', JSON.stringify(L(10))); s.setProp('PUSH_LOST', '{}'); const n0 = day0R().length;
  const a1 = s.post({ action: 'pushAck', t: 'dy', id: s.devId, mid, msha });
  check('doPost pushAck t=dy · 대상 아닌 줄 → ok:true · 안 셈', a1.ok === true && a1.saved === false && day0R().length === n0, a1);
  const a2 = s.post({ action: 'pushAck', t: 'dy', id: 'f'.repeat(32), mid, msha });
  check('doPost 신청 줄에 없는 기기 → 안 셈', a2.ok && day0R().length === n0, a2);
  const dg = s.post({ action: 'pushDiag', tok: s.token });
  check('pushDiag cnt: 공용 원고 숫자·상태', dg && dg.ok && dg.cnt && dg.cnt.dy.n === 10 && dg.cnt.dy.sh === 252 && dg.cnt.dy.why.includes('sh_gt_okN'), dg && dg.cnt);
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
      importScripts(u) { if (/ack-queue/.test(u)) vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/ack-queue.js'), 'utf8'), ctx); }, caches: { open: async () => ({}), keys: async () => [] },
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
  check('SW 공용 원고 누름 → t=clk k=dy 원고 id·기기 번호만 + 화면 열림', k1.posts.length === 1 && k1.posts[0].t === 'clk' && k1.posts[0].k === 'dy' && k1.posts[0].mid === mid && k1.posts[0].id === k1.id && JSON.stringify(Object.keys(k1.posts[0]).sort()) === '["action","id","k","late","mid","t"]' && k1.opened.length === 1, k1.posts);
  const k3 = await click({ u: 'x', id: 'omt' });
  check('SW 시험 알림 누름 → k=omt(원고 id 없음)', k3.posts.length === 1 && k3.posts[0].k === 'omt' && !('mid' in k3.posts[0]), k3.posts);
  const k4 = await click({ u: 'x', id: 'rp:r0123456789abcd' });
  check('SW 다른 알림 누름은 안 보냄', k4.posts.length === 0, k4.posts);
  const w = mk(); let wt = null;
  w.ev.push({ data: { json: () => ({ t: 'dy', mid, msha, day: '2026-12-28', ti: 't', bd: 'b' }) }, waitUntil: p => { wt = p; } }); await wt;
  const sent1 = w.posts.find(x => x && x.t === 'dy');
  check('SW 공용 원고 표시 ACK 에 원고 id·해시(본문 없음)', sent1 && sent1.mid === mid && sent1.msha === msha && !/"bd"|"ti"/.test(JSON.stringify(sent1)), w.posts);

  /* 표시 확인 줄 */
  const OSC = require('./owner-shown-check.js');
  const ln = OSC.cntLines({ cnt: { day, dy: { mid, state: 'incomplete', why: ['legacy'], n: 10, okN: 10, sh: 5, ck: 1, rate: null }, om: { state: 'none' }, probe: [{ id6: 'aaaaa9', state: 'unregistered' }], warn: ['cnt_incomplete', 'probe_setup'] } });
  check('줄: 불완전 사유·비율 계산 안 함', ln[0].includes('불완전') && ln[0].includes('예전 판') && !ln[0].includes('받은 비율'), ln);
  check('줄: 시험 수신기 미등록·경보', ln.some(x => x.includes('aaaaa9') && x.includes('등록 안 됨')) && ln.some(x => x.includes('⚠ 경보') && x.includes('불완전')), ln);
  check('줄: 읽기 실패는 불완전으로', OSC.cntLines({ cnt: { err: 1 } })[0].includes('불완전'));

  console.log('비서톡 보냄·받음·누름·시험 수신기 v2: ' + pass + '개 통과, ' + fail + '개 실패');
  process.exit(fail ? 1 : 0);
})();
