/* 수신 기록 다시 보내기 — 실행: node tools/push-ack-retry-test.js
   대표 12/27 17:14: 시험 알림(17:10 보냄)은 휴대폰에 떴는데 서버에는 도착(rx)·수신 확인이 0(12/24 이후 계속).
   서버 주소·기기 번호·서버 받는 길은 정상(실제 요청 확인) → 휴대폰이 절전에서 깨어난 순간 서비스 워커의 통신이 실패하면 기록을 버리던 것이 원인으로 보임.
   ① 서비스 워커(실제 sw.js · 가짜 IndexedDB): 보내기 실패면 기기 저장소(ackq)에 남기고, 다음 알림·알림 누름·앱 열기 때 late(분)·fe(이유)를 붙여 다시 보냄. 성공하면 지움
   ② 서버(실제 doPost — owner-server-sim): late 만큼 실제 시각으로 도착·수신 확인을 남기고 운영 기록에 'late:' 한 줄. 요청·기기와 안 맞는 수신 확인도 상태에 보임 */
const fs = require('fs'), path = require('path'), crypto = require('crypto'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, got === undefined ? '' : JSON.stringify(got).slice(0, 500)); } };
const sha = s => crypto.createHash('sha256').update(String(s), 'utf8').digest('hex');
const API = 'https://script.google.com/macros/s/TEST/exec';

function fakeIDB(store) {
  return { open() { const rq = {}; setTimeout(() => { rq.result = { close() {}, transaction: () => { const tx = { objectStore: () => ({ get(k) { const g = {}; setTimeout(() => { g.result = k in store ? JSON.parse(JSON.stringify(store[k])) : undefined; g.onsuccess && g.onsuccess(); }); return g; }, put(v, k) { store[k] = JSON.parse(JSON.stringify(v)); setTimeout(() => tx.oncomplete && tx.oncomplete()); } }) }; return tx; } }; rq.onsuccess && rq.onsuccess(); }); return rq; } };
}
function mkSW(opt) {
  const ev = {}, posts = [], shows = [], store = opt.store || {}, net = opt.net;   // net.ok: GAS 로 보내기 성공 여부, net.agents: agents.js 받기 성공 여부
  const endpoint = 'https://fcm.googleapis.com/fcm/send/owner-phone-retry';
  const ctx = {
    self: null, console, URL, TextEncoder, crypto: crypto.webcrypto, AbortSignal, setTimeout, clearTimeout,
    location: new URL('https://chrisjangdaejang-ux.github.io/jangdaejang-calc/sw.js'),
    importScripts(u) { if (/ack-queue/.test(u)) vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/ack-queue.js'), 'utf8'), ctx); }, caches: { open: async () => ({ put() {}, match: async () => null }), keys: async () => [] },
    indexedDB: fakeIDB(store),
    fetch: async (u, o) => {
      if (/agents\.js$/.test(String(u))) { if (!net.agents) throw new TypeError('Failed to fetch'); return { text: async () => "const API = '" + API + "';" }; }
      if (String(u) === API) { const b = JSON.parse(o.body); if (!net.ok) { posts.push({ fail: true, b }); throw new TypeError('Failed to fetch'); } const bad = net.body && net.body(b); posts.push(bad ? { fail: true, b } : { b }); return { ok: true, json: async () => { if (bad === 'html') throw new SyntaxError('<html>'); return bad || { ok: true }; } }; }   // net.body: HTTP 200 이지만 서버가 못 적었다고 답함
      return { ok: true, clone() { return this; } };
    }
  };
  ctx.self = { JDJ_ACK_WAIT: opt.wait || [], location: ctx.location, addEventListener: (n, f) => { ev[n] = f; }, registration: { showNotification: async (t, o) => { if (opt.showFail) throw new TypeError('no permission'); shows.push(o); }, getNotifications: async () => [], pushManager: { getSubscription: async () => ({ endpoint }) } },
    clients: { claim() {}, matchAll: async () => [], openWindow: async () => null }, skipWaiting() {} };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8'), ctx);
  const wait = async (fire) => { const ws = []; fire(x => ws.push(x)); await Promise.all(ws.map(x => Promise.resolve(x).catch(() => null))); };
  return {
    store, posts, shows, id: sha(endpoint).slice(0, 32), ctx,
    push: payload => wait(w => ev.push({ data: { json: () => payload }, waitUntil: w })),
    click: data => wait(w => ev.notificationclick({ notification: { data, close() {} }, action: '', waitUntil: w })),
    nav: () => wait(w => ev.fetch({ request: { url: 'https://chrisjangdaejang-ux.github.io/jangdaejang-calc/assistant/', method: 'GET', mode: 'navigate' }, respondWith() {}, waitUntil: w }))
  };
}

(async () => {
  /* 1/2: 깨어난 순간만 통신이 안 되면, 앱을 열지 않아도 같은 알림 처리 안에서 다시 보냄(1/1 08:35 표시 → 08:41 보고) */
  { const om = { t: 'om', mid: 'owner-20270101-v1', msha: 'a'.repeat(64), day: '2027-01-01', ti: '제목입니다', bd: '둘째 줄입니다', sq: 'a', st: 29000000 }, n = { ok: false, agents: true }, w = mkSW({ net: n, wait: [20, 40, 60] }); setTimeout(() => { n.ok = true; }, 45);
    await w.push(om); const done = w.posts.filter(p => !p.fail).map(p => p.b.t); check('⓪ 통신이 곧 돌아오면 그 자리에서 도착·수신 확인 둘 다 한 번씩 · 남은 기록 0 · 알림 한 번', done.sort().join() === 'om,rx' && w.store.ackq.length === 0 && w.shows.length === 1, [done, w.store.ackq, w.shows.length]);
    const w2 = mkSW({ net: { ok: false, agents: true }, wait: [5, 5, 5] }); await w2.push(om); check('⓪ 끝내 안 되면 세 번만 더 해 보고 기기에 남김', w2.posts.length === 5 && w2.store.ackq.length === 2 && w2.shows.length === 1, [w2.posts.length, w2.store.ackq]);
    const w3 = mkSW({ net: { ok: true, agents: true }, wait: [60000] }), t0 = Date.now(); await w3.push(om); check('⓪ 처음에 됐으면 기다리지 않음', Date.now() - t0 < 2000 && w3.posts.length === 2, w3.posts.length);
    const w4 = mkSW({ net: { ok: true, agents: true } }); check('⓪ 실제 기다림은 모두 31초(알림 처리 시간 안)', /WAIT = \[3000, 8000, 20000\]/.test(fs.readFileSync(path.join(ROOT, 'assets/ack-queue.js'), 'utf8')) && !!w4); }
  const omt = { t: 'omt', day: '2026-12-27', ti: '집예보 비서 시험 알림', bd: '내일 아침 8시 비서톡이 이 휴대폰으로 갑니다', req: 1798362240000 };
  /* ① 12/27 17:14 재현: 통신 실패 → 알림은 뜨지만 서버 기록 0 */
  const net = { ok: false, agents: false };
  const w = mkSW({ net });
  await w.push(omt);
  check('① 통신이 안 돼도 알림은 뜸', w.shows.length === 1, w.shows);
  check('① 서버 주소를 못 받으면(api) 도착·수신 확인 두 개를 기기 저장소에 남김(예전: 버림)', Array.isArray(w.store.ackq) && w.store.ackq.length === 2 && w.store.ackq.every(x => x.fe === 'api') && w.store.ackq.map(x => x.b.t).sort().join(',') === 'omt,rx', w.store.ackq);
  check('① 남긴 기록에 본문·알림 주소 없음', !/내일 아침|fcm\.googleapis/.test(JSON.stringify(w.store.ackq)), w.store.ackq);
  /* 서버 주소는 받았는데 보내기가 끊김 */
  net.agents = true;
  await w.push({ ...omt, req: omt.req + 1 });
  check('① 주소는 받았지만 보내기 실패(net) → 남김 · 주소는 기기에 기억(api)', w.store.ackq.length === 4 && w.store.ackq.slice(-2).every(x => x.fe === 'net') && w.store.api === API, [w.store.ackq.length, w.store.api]);
  /* ② 다음 앱 열기: 통신 회복 → late·fe 붙여 다시 보내고 지움 */
  net.ok = true;
  for (const x of w.store.ackq) x.at -= 4 * 60000;   // 4분 전에 실패한 것으로
  const wn = mkSW({ net, store: w.store });   // 나중에 앱을 열 때(서비스 워커가 새로 깨어남)
  await wn.nav();
  const re = wn.posts.filter(p => !p.fail);
  check('② 앱을 열면 남긴 4개를 다시 보냄(오래된 것부터) · 저장소 비움', re.length === 4 && w.store.ackq.length === 0, [re.length, w.store.ackq]);
  check('② 다시 보낸 것에 late(분)·fe(처음 실패 이유)', re.every(p => p.b.late >= 4 && p.b.late <= 5 && /^(api|net)$/.test(p.b.fe)) && re[0].b.fe === 'api', re.map(p => [p.b.t, p.b.late, p.b.fe]));
  check('② 다시 보낸 것도 기기 번호·종류·요청 번호만', re.every(p => p.b.id === wn.id && !/내일 아침|fcm/.test(JSON.stringify(p.b))) && re.some(p => p.b.t === 'omt' && p.b.req === omt.req), re);
  /* 다시 보내는 사이에 새로 실패한 기록이 지워지지 않음 */
  const n7 = { ok: true, agents: true }, w7 = mkSW({ net: n7, store: { ackq: [{ b: { action: 'pushAck', t: 'omt', id: 'a'.repeat(32), req: 5 }, at: Date.now() - 60000, fe: 'net' }] } });
  const f7 = w7.nav(); n7.ok = false; await w7.push({ ...omt, req: 77 }); await f7;
  check('다시 보내는 중에 새로 실패한 기록은 남음(덮어쓰지 않음)', w7.store.ackq.some(x => x.b.req === 77) && !w7.store.ackq.some(x => x.b.req === 5 && w7.posts.some(p => !p.fail && p.b.req === 5)), w7.store.ackq);
  /* 통신 정상: 바로 보내고 저장소에 남기지 않음 */
  const w2 = mkSW({ net: { ok: true, agents: true } });
  await w2.push(omt);
  check('정상 통신: 도착·수신 확인 바로 보냄 · 남기는 것 없음', w2.posts.filter(p => !p.fail).length === 2 && !(w2.store.ackq && w2.store.ackq.length), [w2.posts.length, w2.store.ackq]);
  /* 기억해 둔 주소로: agents.js 못 받아도 보냄 */
  const w3 = mkSW({ net: { ok: true, agents: false }, store: { api: API } });
  await w3.push(omt);
  check('agents.js 를 못 받아도 기억한 서버 주소로 보냄', w3.posts.filter(p => !p.fail).length === 2, w3.posts);
  /* 알림 누름 때도 다시 보냄 · 하루 지난 것은 버림 · 20개까지 */
  const w4 = mkSW({ net: { ok: true, agents: true }, store: { ackq: [{ b: { action: 'pushAck', t: 'rx', k: 'omt', id: 'a'.repeat(32) }, at: Date.now() - 2 * 864e5, fe: 'net' }, { b: { action: 'pushAck', t: 'omt', id: 'a'.repeat(32) }, at: Date.now() - 60000, fe: 'to' }] } });
  await w4.click({ u: 'x', id: 'omt' });
  const r4 = w4.posts.filter(p => !p.fail && p.b.t !== 'clk');
  check('알림을 누르면 남긴 것을 다시 보냄 · 하루 지난 것은 버림', r4.length === 1 && r4[0].b.t === 'omt' && r4[0].b.fe === 'to' && w4.store.ackq.length === 0, [r4, w4.store.ackq]);
  const w5 = mkSW({ net: { ok: false, agents: true } });
  for (let i = 0; i < 12; i++) await w5.push({ ...omt, req: omt.req + i });
  check('계속 실패해도 저장은 최근 20개까지', w5.store.ackq.length === 20, w5.store.ackq.length);
  /* 다시 보내다 또 실패하면 남은 것은 그대로 */
  const w6 = mkSW({ net: { ok: false, agents: true }, store: { ackq: [{ b: { action: 'pushAck', t: 'omt', id: 'a'.repeat(32) }, at: Date.now() - 60000, fe: 'net' }] } });
  await w6.nav();
  check('다시 보내기도 실패하면 지우지 않고 남김', w6.store.ackq.length === 1, w6.store.ackq);

  /* 1/2 #1074 지적 3: HTTP 200 이어도 본문이 ok 가 아니면 보낸 것이 아님 */
  { const om = { t: 'om', mid: 'owner-20270102-v1', msha: 'a'.repeat(64), day: '2027-01-02', ti: '제목입니다', bd: '둘째 줄입니다', sq: 'a', st: 29000000 };
    for (const [nm, v] of [["{ok:false, err:'server'}(잠금 실패)", { ok: false, err: 'server' }], ['오류 쪽(HTML)', 'html'], ['ok 없는 답', {}]]) {
      const n = { ok: true, agents: true, body: () => v }, w = mkSW({ net: n }); await w.push(om);
      check('③ 200 + ' + nm + ' → 도착·표시 둘 다 기기에 남김(이유 srv)', w.store.ackq.length === 2 && w.store.ackq.every(x => x.fe === 'srv') && w.store.ackq.map(x => x.b.t).sort().join() === 'om,rx', w.store.ackq);
      const w1 = mkSW({ net: n, store: w.store }); await w1.nav(); check('③ 다시 보내도 또 ' + nm + ' → 지우지 않음', w.store.ackq.length === 2, w.store.ackq);
      n.body = null; const w2 = mkSW({ net: n, store: w.store }); await w2.nav(); check('③ 서버가 돌아오면 둘 다 한 번씩 · 저장소 비움(' + nm + ')', w2.posts.map(p => p.b.t).sort().join() === 'om,rx' && w.store.ackq.length === 0, w2.posts); }
    { const n = { ok: true, agents: true, body: b => b.t === 'rx' ? { ok: false, err: 'server' } : null }, w = mkSW({ net: n, store: { ackq: [{ b: { action: 'pushAck', t: 'rx', k: 'om', id: 'a'.repeat(32) }, at: Date.now() - 60000, fe: 'net' }, { b: { action: 'pushAck', t: 'om', id: 'a'.repeat(32), mid: om.mid, msha: om.msha }, at: Date.now() - 60000, fe: 'net' }] } }); await w.nav();
      check('③ 하나를 서버가 못 적어도 뒤의 기록은 보냄 · 못 적은 것만 남음', w.store.ackq.length === 1 && w.store.ackq[0].b.t === 'rx', w.store.ackq); }
    /* 알림 띄우기 실패 + 도착 보고 통신 실패 → 통신이 돌아오면 도착만 다시, 표시 확인은 0 */
    { const n = { ok: false, agents: true }, w = mkSW({ net: n, wait: [20, 40, 60], showFail: true }); setTimeout(() => { n.ok = true; }, 45); await w.push(om); const done = w.posts.filter(p => !p.fail).map(p => p.b);
      check('③ 띄우기 실패 + 통신 실패 → 그 자리에서 도착(rx)만 다시 보냄 · 표시 확인 0', done.length === 1 && done[0].t === 'rx' && !w.posts.some(p => p.b.t === 'om') && !w.store.ackq.length && !w.shows.length, [w.posts.map(p => [p.b.t, !!p.fail]), w.store.ackq]);
      const n2 = { ok: false, agents: true }, w2 = mkSW({ net: n2, wait: [5], showFail: true }); await w2.push(om); n2.ok = true; const w3 = mkSW({ net: n2, store: w2.store }); await w3.nav(); check('③ 끝내 안 되면 남겼다가 다음에 도착(rx)만', w3.posts.length === 1 && w3.posts[0].b.t === 'rx', w3.posts); } }

  /* 1/2 #1074 8299335728: 화면 '봤음' 보고도 같은 대기 줄 — 실제 화면 함수(omShown) + 실제 ack-queue.js + 실제 서버 */
  { const HT = fs.readFileSync(path.join(ROOT, 'assistant', 'index.html'), 'utf8'), fsrc = HT.slice(HT.indexOf('  function pvSess()'), HT.indexOf('  // #132: 이미 등록된 기기의 당일 발송')), AQ = fs.readFileSync(path.join(ROOT, 'assets/ack-queue.js'), 'utf8'), D0 = Date.parse('2026-12-27T08:35:00+09:00'), TH = JSON.stringify;
    const page = async o => { const SIMx = require('./owner-server-sim.js'), T = { t: D0 }, sv = o.sv || SIMx.make({ now: () => T.t }), cfg = { id: 'owner-20261227-v1', sha256: 'a'.repeat(64) }, posts = [], store = o.store || {}, dev = { ok: sv.devId, other: 'f'.repeat(32), none: '' }[o.dev];
      if (!o.sv) sv.setLedger([{ request: 'c', sha: 'cf', at: D0 - 300000, day: '2026-12-27', mid: cfg.id, msha: cfg.sha256, status: 'accepted', to: [sv.devId] }]); let nowMs = o.at || D0, sess = o.sess || ''; const c = { down: o.down || 0 };
      class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(nowMs); } static now() { return nowMs; } } const ctx = vm.createContext({ console, crypto: crypto.webcrypto, TextEncoder, AbortSignal, setTimeout, clearTimeout, URL, Date: FD, indexedDB: fakeIDB(store), OMSRC: 'today', PUSH: { STORE: 'jdj_apush' }, LSO: { getItem: () => TH({ id: dev }) }, st: { get: () => null }, preview: () => true, morningTarget: () => ({ querySelector: () => 1 }), document: { addEventListener() {} },
        fetch: async (u, q) => { const b = JSON.parse(q.body); T.t = nowMs; if (c.down > 0) { c.down--; posts.push([b, 'fail']); return { ok: true, json: async () => ({ ok: false, err: 'server' }) }; } const r = sv.post(b); posts.push([b, r.saved]); return { ok: true, json: async () => r }; } });
      ctx.window = ctx.self = ctx; ctx.addEventListener = () => {}; ctx.location = new URL('https://x.test/jangdaejang-calc/assistant/'); ctx.JDJ_AGENTS = { api: API }; ctx.JDJ_AUTH = { sessTok: () => sess }; ctx.JDJ_ACK_WAIT = o.wait || [10, 10, 10];
      vm.runInContext(AQ + '\n(function () {' + fsrc.replace('setTimeout(function () { JDJ_ACKQ.flush(); }, 4000);', '') + '\nthis.omShown = omShown; }).call(this);', ctx); if (!o.noShow) ctx.omShown(cfg); for (let i = 0; i < 40; i++) await new Promise(r => setTimeout(r, 12));   // 흉내 서버가 무거워 시간이 아니라 차례로 기다림
      return { sv, store, posts, ctx, left: () => (store.ackq || []).length, seen: () => sv.seen()[0], set: (k, v) => { if (k === 'at') nowMs = v; else if (k === 'sess') sess = v; else c[k] = v; } }; };
    const S0 = require('./owner-server-sim.js').make({ now: () => D0 }).session, GUEST = 'd'.repeat(64);
    let p = await page({ dev: 'ok' }); check('④ 알림 기기: 한 번 보고 · 줄 비움', p.posts.length === 1 && p.seen().shown === D0 && !p.left(), p.posts);
    p = await page({ dev: 'ok', down: 2 }); check('④ 서버가 두 번 못 적음(ok:false) → 화면이 스스로 다시 보내 저장 · 줄 비움', p.posts.length === 3 && p.posts[2][1] === true && p.seen().shown === D0 && !p.left(), p.posts);
    p = await page({ dev: 'none', sess: S0, down: 1 }); check('④ 로그인 화면: 못 적으면 다시 보내 저장(pv) · 저장소에 세션 값이 없음', p.posts.length === 2 && p.seen().shownBy === 'pv' && !p.left(), p.posts);
    p = await page({ dev: 'other', sess: S0, down: 1 }); check('④ 다른 알림 번호의 화면: 기기 번호는 대상 아님 → 로그인 화면 보고로 저장', p.posts.map(x => x[1]).join() === 'fail,false,true' && p.seen().shownBy === 'pv' && !p.left(), p.posts);
    p = await page({ dev: 'none' }); check('④ 구독도 로그인도 없는 화면은 보고하지 않음', !p.posts.length && !p.left() && !p.seen().shown, p.posts);
    p = await page({ dev: 'none', sess: S0, down: 99, wait: [5] }); const kept = p.store.ackq; check('④ 끝내 안 되면 기기에 남김 · 원래 시각·원고 · 세션 값은 적지 않음', kept.length === 1 && kept[0].at === D0 && kept[0].b.mid === 'owner-20261227-v1' && !TH(kept).includes(S0) && kept[0].sg.length === 16, kept);
    const at0 = kept[0].at; p.store.ackq[0].at = Date.now(); const w = mkSW({ net: { ok: true, agents: true }, store: p.store }); await w.nav(); check('④ 서비스 워커는 로그인 화면 보고를 건드리지 않음', !w.posts.length && p.store.ackq.length === 1 && p.store.ackq[0].n === kept[0].n, w.posts); p.store.ackq[0].at = at0;
    const keep1 = JSON.stringify(p.store.ackq), n1 = p.posts.length; p.set('down', 0); p.set('at', D0 + 30 * 60000); p.set('sess', ''); await p.ctx.JDJ_ACKQ.flush(); check('④ 그사이 로그아웃 → 보내지 않고 남김', p.store.ackq.length === 1 && p.posts.length === n1); p.set('sess', GUEST); await p.ctx.JDJ_ACKQ.flush(); check('④ 그사이 다른 사람이 로그인 → 보내지 않고 지움', !p.left() && p.posts.length === n1 && !p.seen().shown, p.store.ackq);
    p.store.ackq = JSON.parse(keep1); p.set('sess', S0); await p.ctx.JDJ_ACKQ.flush(); check('④ 같은 로그인으로 돌아오면 원래 본 시각으로 저장', !p.left() && p.seen().shown === D0, [p.seen(), p.posts.slice(-1)]);
    p = await page({ dev: 'ok', down: 99, wait: [1, 1, 1] }); for (let i = 0; i < 30; i++) await p.ctx.JDJ_ACKQ.flush(); check('④ 다시 보내기는 모두 12번까지', p.posts.length === 12 && !p.left(), [p.posts.length, p.store.ackq]);
    p = await page({ dev: 'ok', down: 99, wait: [1] }); p.store.ackq[0].at = Date.now() - 5 * 60000; const m = mkSW({ net: { ok: true, agents: true }, store: p.store }); await m.nav(); check('④ 알림 기기의 화면 보고는 서비스 워커도 이어서 보냄(같은 줄)', m.posts.length === 1 && m.posts[0].b.action === 'pushTestShown' && Math.abs(m.posts[0].b.late - 5) < .05 && !p.store.ackq.length, m.posts); }

  /* 1/2 8300033599-3: 화면과 서비스 워커가 같은 줄을 동시에 · 지난 줄 · 보내는 사이 로그인이 바뀜 */
  { const AQ = fs.readFileSync(path.join(ROOT, 'assets/ack-queue.js'), 'utf8'), serial = store => { let q = Promise.resolve(); const base = fakeIDB(store); return { open() { const rq = {}; q = q.then(() => new Promise(done => { const r0 = base.open(); r0.onsuccess = () => { const db = r0.result, t0 = db.transaction; rq.result = { close() {}, transaction: (...a) => { const tx = t0(...a), so = tx.objectStore, out = {}; out.objectStore = n => { const o = so(n); return { get: k => { const g = o.get(k), w = {}; g.onsuccess = () => { w.result = g.result; w.onsuccess && w.onsuccess(); if (!out.put) done(); }; return w; }, put: (v, k) => { out.put = 1; o.put(v, k); } }; }; tx.oncomplete = () => { out.oncomplete && out.oncomplete(); done(); }; return out; } }; rq.onsuccess(); }; })); return rq; } }; },
      mk = (store, post, o) => { const c = vm.createContext(Object.assign({ console, crypto: crypto.webcrypto, TextEncoder, AbortSignal, setTimeout, clearTimeout, URL, Date, JDJ_AGENTS: { api: API }, fetch: async (u, q) => ({ ok: true, json: async () => post(JSON.parse(q.body)) }) }, o)); c.indexedDB = store.idb = store.idb || serial(store.s); vm.runInContext(AQ, c); return c.JDJ_ACKQ; }, rec = x => Object.assign({ b: { action: 'pushAck', t: 'rx', k: 'om', id: 'a'.repeat(32), mid: 'owner-20270102-v1' }, at: Date.now() - 60000, n: 10, fe: 'net' }, x), zz = ms => new Promise(r => setTimeout(r, ms));
    let st = { s: { ackq: [rec()] } }, n = 0, a = mk(st, async () => { n++; await zz(20); return { ok: true, saved: true }; }), b = mk(st, async () => { n++; await zz(60); return { ok: false }; }); await Promise.all([a.flush(), b.flush()]); check('⑤ 화면과 서비스 워커가 같은 줄을 동시에 → 한쪽만 보냄 · 되살아나지 않음', n === 1 && !(st.s.ackq.length && n && st.s.ackq[0].n !== 11), [n, st.s.ackq]);
    st = { s: { ackq: [rec()] } }; b = mk(st, async () => { st.s.ackq = []; return { ok: false }; }); await b.flush(); check('⑤ 보내는 사이 다른 쪽이 지운 줄은 실패해도 되살리지 않음', st.s.ackq.length === 0, st.s.ackq);
    st = { s: { ackq: [rec({ c: Date.now() + 30000 })] } }; n = 0; a = mk(st, async () => { n++; return { ok: true }; }); await a.flush(); const held = n; st.s.ackq[0].c = Date.now() - 1; await a.flush(); check('⑤ 다른 쪽이 잡은 줄은 건너뛰고, 잡은 채 꺼졌으면 시간이 지나 다시 보냄', held === 0 && n === 1 && !st.s.ackq.length, [held, n]);
    st = { s: { ackq: [rec({ at: Date.now() - 25 * 36e5 })] } }; n = 0; a = mk(st, async () => { n++; return { ok: true }; }); await a.flush(); check('⑤ 24시간 지난 줄: 보내지 않고 저장소에서 지움', n === 0 && st.s.ackq.length === 0, [n, st.s.ackq]);
    /* 8301370559-2: 지우기·고치기·이어 보내기는 지금 내가 잡은 줄일 때만. 잡은 시간(40초)은 시계를 앞으로 돌려 지나게 함 */
    { const clk = () => { const o = { d: 0 }; o.Date = class extends Date { constructor(...a) { super(...(a.length ? a : [Date.now() + o.d])); } static now() { return Date.now() + o.d; } }; return o; }, gate = () => { let go; const p = new Promise(r => { go = r; }); return { p, go }; }, ALT = { b: { action: 'pushTestShown', pv: 1 }, sg: '' };
      for (const [nm, ans, alt, bAns, want] of [['옛 쪽 실패', { ok: false }, 0, { ok: true, saved: true }, 2], ['옛 쪽 대상 아님(대신 보낼 보고 있음)', { ok: true, saved: false }, 1, { ok: true, saved: true }, 2], ['옛 쪽 성공', { ok: true, saved: true }, 0, { ok: false }, 2]]) for (const when of ['새 쪽이 보내는 중', '새 쪽이 끝낸 뒤']) {
        const T = clk(), gA = gate(), gB = gate(), log = []; st = { s: { ackq: [rec(alt ? { alt: ALT } : {})] } }; const M = (nm2, g, r) => mk(st, async b2 => { log.push(nm2 + (b2.pv ? '+pv' : '')); if (g) await g.p; return r; }, { Date: T.Date }); a = M('A', gA, ans); b = M('B', gB, bAns); const c = M('C', 0, { ok: true, saved: true });
        const till = async k => { for (let i = 0; i < 2000 && log.length < k; i++) await zz(5); }, fa = a.flush(); await till(1); T.d += 41000; const fb = b.flush(); await till(2);   /* 시간이 아니라 보내기가 정말 시작된 것을 보고 넘어감(붐비는 서버에서도 같음) */
        if (when === '새 쪽이 끝낸 뒤') { gB.go(); await fb; } const before = JSON.stringify(st.s.ackq); gA.go(); await fa; const after = JSON.stringify(st.s.ackq), mid = when === '새 쪽이 보내는 중'; if (mid) await c.flush(); const nC = log.length; gB.go(); await fb;
        check('⑤ 잡은 시간이 지나 새 쪽이 잡은 뒤, ' + nm + ' · ' + when + ' → 새 쪽의 줄을 건드리지 않음 · 세 번째 보내기 0', before === after && nC === want, [log, before, after]); }
      const t0 = Date.now(), T = { now: () => t0 }, D2 = class extends Date { static now() { return t0; } }; for (const save of [1, 0]) { st = { s: {} }; n = 0; const P = async () => { n++; await zz(20); return { ok: save === 1, saved: true }; }; a = mk(st, P, { Date: D2 }); b = mk(st, P, { Date: D2 }); const B = rec().b; await Promise.all([a.send(B, { at: t0 }), b.send(B, { at: t0 })]); check('⑤ 화면과 서비스 워커가 같은 일을 같은 순간에 새로 보고 → 한 번만 보냄 · 줄도 하나(' + (save ? '성공' : '실패') + ')', n === 1 && st.s.ackq.length === (save ? 0 : 1), [n, st.s.ackq]); }
      const got = []; for (const ms of [0, 20, 2000, 2999, 3001]) { st = { s: {} }; const at = Date.parse('2027-01-02T23:59:59+09:00'), D3 = class extends Date { static now() { return at + ms; } }; a = mk(st, async b2 => { got.push([ms, b2.late]); return { ok: true, saved: true }; }, { Date: D3 }); await a.send(rec().b, { at }); } check('⑤ 지난 시간은 얼마나 짧든 늘 실음(23:59:59 일 → 00:00:01 첫 보고 = .0333분)', got.length === 5 && got.every(x => Math.abs(x[1] - x[0] / 60000) < .0001), got);
      st = { s: {} }; n = 0; a = mk(st, async b2 => { n++; return b2.pv ? { ok: true, saved: true } : { ok: true, saved: false }; }); a.sess = () => 'S'; const tg = await a.tag('S'), j2 = await a.send(rec().b, { alt: { b: ALT.b, sg: tg } }); check('⑤ (대조) 잡고 있는 동안 대상 아님 → 로그인 화면 보고로 한 번 이어 보냄 · 줄 비움', n === 2 && j2.saved && !st.s.ackq.length, [n, j2, st.s.ackq]);
      const dead = mk({ s: {}, idb: { open() { throw Error('막힘'); } } }, async b2 => { n++; return b2.pv ? { ok: true, saved: true } : { ok: true, saved: false }; }); dead.sess = () => 'S'; n = 0; await dead.send(rec().b, { alt: { b: ALT.b, sg: tg } }); check('⑤ 저장소를 못 쓰는 휴대폰은 그냥 한 번(대상 아님이면 대신 한 번) 보냄', n === 2, n); }
    for (const [nm, hook] of [['서버 주소를 기다리는 사이', 'api'], ['세션 해시를 셈하는 사이', 'hash']]) { let sess = 'A'.repeat(64); st = { s: {} }; n = 0; const wc = crypto.webcrypto, slow = { subtle: { digest: async (...q) => { const r = await wc.subtle.digest(...q); if (hook === 'hash' && armed) sess = 'B'.repeat(64); return r; } } }; let armed = false; a = mk(st, async () => { n++; return { ok: true, saved: true }; }, { crypto: slow }); a.sess = () => sess; const tag = await a.tag(sess); armed = true; if (hook === 'api') { const f = a.api; a.api = async () => { const v = await f(); sess = 'B'.repeat(64); return v; }; } await a.send({ action: 'pushTestShown', pv: 1 }, { sg: tag }); check('⑤ ' + nm + ' 다른 사람이 로그인 → 보내지 않고 지움', n === 0 && !(st.s.ackq || []).length, [n, st.s.ackq]); } }

  /* ② 서버(실제 doPost) */
  const SIM = require('./owner-server-sim.js');
  let now = Date.parse('2026-12-27T08:30:00Z');   // 17:30 KST
  const s = SIM.make({ now: () => now });
  const req = now - 26 * 60000, sent = now - 20 * 60000;   // 17:04 요청 · 17:10 보냄
  s.setProp('OM_TEST', JSON.stringify({ day: '2026-12-27', n: 1, req, taken: sent, toId: s.devId, to: s.devId.slice(0, 6), done: sent, r: { n: 1, okN: 1 } }));
  const a1 = s.post({ action: 'pushAck', t: 'rx', k: 'omt', id: s.devId, late: 16, fe: 'net' });
  const a2 = s.post({ action: 'pushAck', t: 'omt', id: s.devId, req, late: 16, fe: 'net' });
  const st = s.post({ action: 'pushTestStatus', tok: s.token }).omt, rx = s.fn('pushRxGet')()[s.devId];
  check('서버: 늦게 온 시험 알림 수신 확인 → 요청·기기에 묶임 · 수신 시각 = 지금 − 16분(17:14)', a2.ok && st.ackOk === 1 && st.ack === now - 16 * 60000, [a2, st.ack, now - 16 * 60000]);
  check('서버: 늦게 온 도착(rx)도 실제 시각으로', a1.ok && Array.isArray(rx) && rx[0] === now - 16 * 60000, rx);
  const H = fs.readFileSync(path.join(ROOT, 'assistant', 'index.html'), 'utf8');
  check('화면: 기록이 없을 때 \'떴다면 정상 · 안 떴을 때만 설정 확인\' 순서(대표 12/27 21:36)', /휴대폰에 알림이 떴다면 정상이에요/.test(H) && /알림이 뜨지 않았을 때만 휴대폰 설정/.test(H) && !/아직 휴대폰의 수신 확인은 없어요 — 알림이 오지 않았다면/.test(H));
  check('화면: 도착 확인에 실제로 띄운 시각을 보여 줌', /도착 확인: 휴대폰이 시험 알림을 받았어요/.test(H) && (H.match(/show\(r\.r, r\.ack\)/g) || []).length === 2);
  const log = JSON.parse(s.prop('OWNER_SEND_LOG') || '[]').map(e => e.result);
  check('서버: 운영 기록에 late 한 줄(기기 앞 6자·종류·분·이유)', log.some(x => x === 'late:' + s.devId.slice(0, 6) + ':rx/omt:+16m:net') && log.some(x => x === 'late:' + s.devId.slice(0, 6) + ':omt:+16m:net'), log);
  const a3 = s.post({ action: 'pushAck', t: 'rx', k: 'omt', id: s.devId, late: 99999, fe: 'evil<script>' });
  check('서버: 하루(1,440분)가 지난 보고는 만료로 받지 않음(시각을 지어내지 않음)', a3.ok && !a3.saved && a3.old === 1 && !/99999|evil/.test(s.prop('OWNER_SEND_LOG')), JSON.parse(s.prop('OWNER_SEND_LOG')).pop());
  const ps = s.post({ action: 'pushTestStatus', tok: s.token });
  check('상태: 시험 알림 수신 확인 묶임(ackOk)·안 맞는 것(acksU) 보임', ps && ps.omt && ps.omt.ack === now - 16 * 60000 && ps.omt.ackOk === 1 && Array.isArray(ps.omt.acksU), ps && ps.omt);
  const s2 = SIM.make({ now: () => now });
  s2.setProp('OM_TEST', JSON.stringify({ day: '2026-12-27', n: 1, req, taken: sent, toId: s2.devId, done: sent, r: { n: 1, okN: 1 } }));
  s2.post({ action: 'pushAck', t: 'omt', id: s2.devId, req: req + 1 });
  const ps2 = s2.post({ action: 'pushTestStatus', tok: s2.token });
  check('상태: 요청 번호가 안 맞는 수신 확인은 acksU 로(없음과 구분)', ps2.omt.ack === 0 && ps2.omt.acksU.length === 1, ps2.omt);
  const b0 = s2.post({ action: 'pushAck', t: 'rx', k: 'omt', id: s2.devId });
  check('서버: 늦지 않은 기록은 late 줄 없음', b0.ok && !JSON.parse(s2.prop('OWNER_SEND_LOG') || '[]').some(e => /^late:/.test(e.result)));

  /* 표시 확인 줄 */
  const OSC = fs.readFileSync(path.join(ROOT, 'tools', 'owner-shown-check.js'), 'utf8');
  check('표시 확인: 시험 알림 도착 지연 줄·안 맞는 수신 확인 줄', /시험 알림 도착 지연/.test(OSC) && /요청·기기와 안 맞는 것/.test(OSC));

  console.log('수신 기록 다시 보내기: ' + pass + '개 통과, ' + fail + '개 실패');
  process.exit(fail ? 1 : 0);
})();
