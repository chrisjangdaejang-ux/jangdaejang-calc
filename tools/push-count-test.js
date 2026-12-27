/* 비서톡 '보낸 수·받은 수·누른 수'·시험 수신기 — 실행: node tools/push-count-test.js
   대표 12/27 13:50 KST: 매일 보낸 수·받은 수·누른 수를 세어 아침 보고에 넣고, 받은 비율이 떨어지면 경보 · 집 안드로이드폰을 시험 수신기로.
   ① 서버(실제 doPost — owner-server-sim): 공용 원고(dy) 표시·알림 누름(clk)을 하루치로 세고, pushDiag 가 숫자·경보를 돌려줌. 발송 대상은 바꾸지 않음
   ② 서비스 워커: 알림을 누르면 종류(om·dy·omt)·기기 번호만 pushAck t=clk 로 한 번(본문·주소 없음), 다른 알림은 안 보냄
   ③ owner-shown-check: 숫자 줄·경보 줄 */
const fs = require('fs'), path = require('path'), crypto = require('crypto'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, got === undefined ? '' : JSON.stringify(got).slice(0, 400)); } };
const sha = s => crypto.createHash('sha256').update(String(s), 'utf8').digest('hex');

(async () => {
  /* ① 서버 */
  const SIM = require('./owner-server-sim.js');
  let now = Date.parse('2026-12-27T23:05:00Z');   // 12/28 08:05 KST
  const s = SIM.make({ now: () => now });
  const plan = s.fn('pushCntPlan'), stats = s.fn('pushDayStatsPlan');
  const day = '2026-12-28', id6 = s.devId.slice(0, 6);
  let p = plan(null, day, 'dy', 'sh', 'abc123');
  check('① 첫 기록: 오늘 날짜로 새로 시작·기기 1대', p.added && p.st.day === day && p.st.dy.sh.length === 1, p);
  check('① 같은 기기 두 번은 한 번만', plan(p.st, day, 'dy', 'sh', 'abc123').added === false && p.st.dy.sh.length === 1);
  check('① 날짜가 바뀌면 어제 숫자는 버리고 새로', plan(p.st, '2026-12-29', 'dy', 'sh', 'abc123').st.dy.sh.length === 1 && plan(p.st, '2026-12-29', 'dy', 'sh', 'abc123').st.day === '2026-12-29');
  check('① 모르는 종류·칸·번호 모양은 세지 않음', !plan(null, day, 'xx', 'sh', 'abc123').added && !plan(null, day, 'dy', 'zz', 'abc123').added && !plan(null, day, 'dy', 'sh', 'ABC!23').added);
  let big = { st: null }; for (let i = 0; i < 260; i++) big = plan(big.st, day, 'dy', 'sh', (0x100000 + i).toString(16).slice(0, 6));
  check('① 250대 넘으면 번호 대신 숫자만(속성 9KB 안)', big.st.dy.sh.length === 250 && big.st.dy.shMore >= 1 && JSON.stringify(big.st).length < 9000, [big.st.dy.sh.length, big.st.dy.shMore, JSON.stringify(big.st).length]);
  const L = [{ at: now, day, mid: 'daily-20261228-v1', msha: 'b'.repeat(64), status: 'accepted', via: 'cf', n: 10, okN: 10 }];
  const cnt = { day, dy: { sh: ['aaaaa1', 'aaaaa2', 'aaaaa3', 'aaaaa4', 'aaaaa5'], ck: ['aaaaa1'] } };
  let st = stats(cnt, L, [], day, ['aaaaa9']);
  check('① 숫자: 보냄 10·접수 10·표시 5·누름 1·받은 비율 50%', st.dy.n === 10 && st.dy.okN === 10 && st.dy.sh === 5 && st.dy.ck === 1 && st.dy.rate === 50, st.dy);
  check('① 경보: 받은 비율 60% 아래 · 시험 수신기 못 받음', st.warn.indexOf('dy_rate_low') >= 0 && st.warn.indexOf('probe_miss') >= 0 && st.probe[0].sh === 0, st);
  cnt.dy.sh.push('aaaaa6', 'aaaaa7', 'aaaaa9'); cnt.dy.ck.push('aaaaa9');
  st = stats(cnt, L, [], day, ['aaaaa9']);
  check('① 80%·시험 수신기 받음·누름 → 경보 없음', st.dy.rate === 80 && st.warn.length === 0 && st.probe[0].sh === 1 && st.probe[0].ck === 1, st);
  st = stats({ day, dy: { sh: ['aaaaa1'] } }, [{ ...L[0], n: 3, okN: 3 }], [], day, []);
  check('① 접수 5대 미만이면 비율 경보는 안 냄(표본이 너무 적음)', st.warn.length === 0 && st.dy.rate === 33, st);
  st = stats(null, [], [], day, ['aaaaa9']);
  check('① 오늘 공용 원고를 안 보낸 날: 시험 수신기 경보 없음(보류는 다른 경보가 맡음)', st.warn.length === 0 && st.dy.n === 0 && st.dy.rate === null, st);
  check('① 어제 기록은 오늘 숫자에 안 섞임', stats({ day: '2026-12-27', dy: { sh: ['aaaaa1'] } }, L, [], day, []).dy.sh === 0);

  /* 실제 doPost 길: pushAck dy·clk → pushDiag cnt */
  s.setProp('PUSH_DAILY_LEDGER', JSON.stringify(L));
  const a1 = s.post({ action: 'pushAck', t: 'dy', id: s.devId });
  const a2 = s.post({ action: 'pushAck', t: 'dy', id: s.devId });
  const c1 = s.post({ action: 'pushAck', t: 'clk', k: 'dy', id: s.devId });
  const c2 = s.post({ action: 'pushAck', t: 'clk', k: 'zz', id: s.devId });
  const saved = JSON.parse(s.prop('PUSH_DAY_CNT') || '{}');
  check('② doPost pushAck t=dy → 표시 1(두 번 와도 1)', a1.ok && a2.ok && saved.day === day && saved.dy.sh.length === 1 && saved.dy.sh[0] === id6, saved);
  check('② doPost pushAck t=clk k=dy → 누름 1 · 모르는 종류는 안 셈', c1.ok && saved.dy.ck.length === 1 && !saved.zz, saved);
  const u = s.post({ action: 'pushAck', t: 'dy', id: 'f'.repeat(32) });
  check('② 알림 신청 줄에 없는 기기는 세지 않음', u.ok && JSON.parse(s.prop('PUSH_DAY_CNT')).dy.sh.length === 1, u);
  const dg = s.post({ action: 'pushDiag', tok: s.token });
  check('② pushDiag 에 오늘 숫자(cnt)·줄마다 probe 표시', dg && dg.ok && dg.cnt && dg.cnt.dy.sh === 1 && dg.cnt.dy.ck === 1 && dg.cnt.dy.okN === 10 && dg.rows.every(r => r.probe === 0), dg && dg.cnt);
  check('② pushDiag 숫자에 기기 번호 전체·주소 없음', !JSON.stringify(dg.cnt).includes(s.devId) && !/fcm\.googleapis/.test(JSON.stringify(dg.cnt)));
  const dgNo = s.post({ action: 'pushDiag' });
  check('② pushDiag 는 여전히 토큰 필요', !dgNo || dgNo.ok !== true || !dgNo.cnt, dgNo);
  const gs = fs.readFileSync(path.join(ROOT, 'tools', 'agent-backend.gs'), 'utf8');
  check('② 발송 대상 함수(pushDailyTargetsPlan·pushOmPick)는 시험 수신기 목록을 읽지 않음(세기만)', !/function pushDailyTargetsPlan[\s\S]{0,900}PUSH_PROBE/.test(gs) && !/function pushOmPick[\s\S]{0,1500}PUSH_PROBE/.test(gs));

  /* ③ 서비스 워커: 알림 누름 */
  const SW = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const click = async (data, action) => {
    const ev = {}, posts = [], opened = [];
    const endpoint = 'https://fcm.googleapis.com/fcm/send/probe-phone-xyz';
    const ctx = {
      self: null, console, URL, TextEncoder, crypto: crypto.webcrypto, AbortSignal, setTimeout, clearTimeout,
      location: new URL('https://chrisjangdaejang-ux.github.io/jangdaejang-calc/sw.js'),
      importScripts() {}, caches: { open: async () => ({}), keys: async () => [] },
      indexedDB: { open() { return {}; } },
      fetch: async (u, o) => {
        if (/agents\.js$/.test(String(u))) return { text: async () => "const API = 'https://script.google.com/macros/s/TEST/exec';" };
        posts.push(o && o.body ? JSON.parse(o.body) : null); return { ok: true, json: async () => ({ ok: true }) };
      }
    };
    ctx.self = { location: ctx.location, addEventListener: (n, f) => { ev[n] = f; }, registration: { showNotification: async () => {}, pushManager: { getSubscription: async () => ({ endpoint }) } },
      clients: { claim() {}, matchAll: async () => [], openWindow: async u => { opened.push(u); return null; } }, skipWaiting() {} };
    vm.createContext(ctx); vm.runInContext(SW, ctx);
    const ws = [];
    ev.notificationclick({ notification: { data, close() {} }, action: action || '', waitUntil: x => { ws.push(x); } });
    await Promise.all(ws.map(x => Promise.resolve(x).catch(() => null)));
    return { posts, opened, id: sha(endpoint).slice(0, 32) };
  };
  const k1 = await click({ u: 'https://chrisjangdaejang-ux.github.io/jangdaejang-calc/assistant/', id: 'dy:daily-20261228-v1' });
  check('③ 공용 원고 알림 누름 → pushAck t=clk k=dy 기기 번호만 1번 + 화면 열림', k1.posts.length === 1 && k1.posts[0].action === 'pushAck' && k1.posts[0].t === 'clk' && k1.posts[0].k === 'dy' && k1.posts[0].id === k1.id && JSON.stringify(Object.keys(k1.posts[0]).sort()) === '["action","id","k","t"]' && k1.opened.length === 1, k1);
  const k2 = await click({ u: 'x', id: 'om:owner-20261228-v1' });
  check('③ 대표 원고 누름 → k=om', k2.posts.length === 1 && k2.posts[0].k === 'om', k2.posts);
  const k3 = await click({ u: 'x', id: 'omt' });
  check('③ 시험 알림 누름 → k=omt', k3.posts.length === 1 && k3.posts[0].k === 'omt', k3.posts);
  const k4 = await click({ u: 'x', id: 'rp:r0123456789abcd' });
  check('③ 다른 알림(고객 회신 등) 누름은 안 보냄', k4.posts.length === 0, k4.posts);

  /* ④ 표시 확인 줄 */
  const OSC = require('./owner-shown-check.js');
  const ln = OSC.cntLines({ cnt: { day, dy: { mid: 'daily-20261228-v1', n: 10, okN: 10, sh: 5, ck: 1, rate: 50 }, om: { mid: '', n: 0, okN: 0, sh: 0, ck: 0, rate: null }, probe: [{ id6: 'aaaaa9', sh: 0, ck: 0 }], warn: ['dy_rate_low', 'probe_miss'] } });
  check('④ 숫자 줄: 보냄·접수·표시·누름·비율', ln[0].includes('보냄 10') && ln[0].includes('휴대폰 표시 5') && ln[0].includes('누름 1') && ln[0].includes('받은 비율 50%'), ln);
  check('④ 시험 수신기 줄·경보 줄', ln.some(x => x.includes('시험 수신기 aaaaa9') && x.includes('없음')) && ln.some(x => x.includes('⚠ 경보') && x.includes('60%')), ln);
  check('④ 예전 서버(cnt 없음)도 깨지지 않음', OSC.cntLines({ ok: true })[0].includes('서버 숫자 없음'));

  console.log('비서톡 보냄·받음·누름·시험 수신기: ' + pass + '개 통과, ' + fail + '개 실패');
  process.exit(fail ? 1 : 0);
})();
