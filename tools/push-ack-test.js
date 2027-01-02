/* 대표 원고 알림 '기기 수신 확인' — 실행: node tools/push-ack-test.js
   대표 12/20 09:00 '비서톡으로는 안 왔고 집예보 앱에 들어가니 와 있네. 원인 찾아보고 해결하고 보고해.'
   08:30 Cloudflare 발송 기록은 'sent:cf 1/1'(푸시 서비스가 받음)뿐이라 휴대폰이 실제로 알림을 띄웠는지 아무도 몰랐음 → 서버 v185·wk9·sw:
   ① 서비스 워커: 원고(om)·시험(omt) 알림을 띄운 뒤에만 기기 번호(알림 주소 SHA-256 앞 32자)·원고 id·해시로 pushAck — 본문·주소 없음,
      기기 저장소가 멈춰도 1.5초 안에 알림을 띄움, 띄우기 실패면 수신 확인을 보내지 않음
   ② 서버(실제 doPost 흉내): pushAck 는 알림 신청 줄에 있는 번호 + 오늘 보낸 같은 원고에만 한 번, pushOmNoAck 는 원고마다 한 번 운영 메일, pushDiag 는 주소·키 없음
   ③ Cloudflare 10분 실행(08:00~10:59): 접수 뒤 10분 넘게 수신 확인이 없을 때만 pushOmNoAck(대체 글 없음)
   ④ 표시 확인(owner-shown-check): 휴대폰 수신 확인 여부를 따로 보여 주고, 접수 30분 넘게 수신 확인이 없으면 실패 */
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, got === undefined ? '' : JSON.stringify(got).slice(0, 400)); } };
const sha = s => crypto.createHash('sha256').update(String(s), 'utf8').digest('hex');

(async () => {
  /* ① 서비스 워커 */
  const SW = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const run = async (payload, opt) => {
    opt = opt || {};
    const ev = {}, order = [], posts = [], rxs = [], order0 = [], shows = [];
    const endpoint = 'https://fcm.googleapis.com/fcm/send/owner-phone-abc';
    const ctx = {
      self: null, console, URL, TextEncoder, crypto: crypto.webcrypto, AbortSignal, setTimeout, clearTimeout,
      location: new URL('https://chrisjangdaejang-ux.github.io/jangdaejang-calc/sw.js'),
      importScripts() {}, caches: { open: async () => ({}), keys: async () => [] },
      indexedDB: { open() { const rq = {}; if (!opt.idbHang) setTimeout(() => { const store = { put() {}, get() { const g = {}; setTimeout(() => { g.result = null; g.onsuccess && g.onsuccess(); }); return g; } }; rq.result = { transaction: () => { const tx = { objectStore: () => store }; setTimeout(() => tx.oncomplete && tx.oncomplete()); return tx; }, close() {} }; rq.onsuccess && rq.onsuccess(); }); return rq; } },
      fetch: async (u, o) => {
        if (/agents\.js$/.test(String(u))) return { text: async () => "const API = 'https://script.google.com/macros/s/TEST/exec';" };
        const bb = o && o.body ? JSON.parse(o.body) : null;
        if (bb && bb.t === 'rx') { rxs.push(bb); order0.push('rx'); return { ok: true, json: async () => ({ ok: true }) }; }   // v206 도착 신호는 따로 모음
        posts.push({ u: String(u), b: bb }); order.push('ack'); order0.push('ack'); return { ok: true, json: async () => ({ ok: true }) };
      }
    };
    ctx.self = { location: ctx.location, addEventListener: (n, f) => { ev[n] = f; }, registration: {
      showNotification: async (t, o) => { shows.push(o); if (opt.showFail || (opt.richFail && o.icon)) { const er = Error('no permission'); er.name = 'TypeError'; throw er; } order.push('show:' + t + '|' + o.body); order0.push('show'); },
      pushManager: { getSubscription: async () => ({ endpoint }) } }, clients: { claim() {}, matchAll: async () => [] }, skipWaiting() {} };
    vm.createContext(ctx);
    vm.runInContext(SW, ctx);
    let wait = null;
    const t0 = Date.now();
    ev.push({ data: { json: () => payload }, waitUntil: p => { wait = p; } });
    try { await wait; } catch (e) { order.push('err'); }
    return { order, posts, rxs, order0, shows, ms: Date.now() - t0, id: sha(endpoint).slice(0, 32) };
  };
  const om = { t: 'om', mid: 'owner-20261220-v1', msha: 'a'.repeat(64), day: '2026-12-20', ti: '장대장님, 좋은 아침이에요.', bd: '오늘은 이번 주 흐름을 짚어 볼게요.' };
  const r1 = await run(om);
  check('① 원고 알림: 먼저 알림을 띄우고 그다음 수신 확인 1번', r1.order.length === 2 && /^show:/.test(r1.order[0]) && r1.order[1] === 'ack', r1.order);
  const b1 = r1.posts[0] && r1.posts[0].b;
  check('① 수신 확인 내용: pushAck · t=om · 기기 번호(알림 주소 SHA-256 앞 32자 = 서버 줄 번호) · 원고 id·해시만', b1 && b1.action === 'pushAck' && b1.t === 'om' && b1.id === r1.id && b1.mid === om.mid && b1.msha === om.msha && Object.keys(b1).sort().join() === 'action,id,mid,msha,t' && /^https:\/\/script\.google\.com\//.test(r1.posts[0].u), r1.posts);
  check('① 수신 확인에 본문·알림 주소 없음', !/좋은 아침|이번 주|fcm\.googleapis/.test(JSON.stringify(r1.posts)), r1.posts);
  const r2 = await run(om, { idbHang: true });
  check('① 기기 저장소가 멈춰도 1.5초쯤 뒤 알림은 뜸(수신 확인도)', /^show:/.test(r2.order[0]) && r2.order[1] === 'ack' && r2.ms >= 1400 && r2.ms < 4000, [r2.order, r2.ms]);
  const r3 = await run(om, { showFail: true });
  check('① 알림 띄우기 실패면 수신 확인을 보내지 않음(그래야 경보가 감)', r3.posts.length === 0, r3);
  const r4 = await run({ t: 'omt', day: '2026-12-20', ti: '집예보 비서 시험 알림', bd: '내일 아침 8시 비서톡이 이 휴대폰으로 갑니다' });
  check('① 시험 알림(omt)도 수신 확인(t=omt, 원고 id 없음)', r4.posts.length === 1 && r4.posts[0].b.t === 'omt' && !('mid' in r4.posts[0].b) && r4.posts[0].b.id === r4.id, r4.posts);
  const r5 = await run({ t: 'rp', rid: 'r0123456789abcd', bd: 'x', re: 'y' });
  check('① 고객 회신(rp) 등 다른 알림은 수신 확인을 보내지 않음', r5.posts.length === 0, r5.posts);
  /* v206(대표 12/23 11:50 시험 알림 — 접수 1/1, 휴대폰 표시·수신 확인 없음): 띄우기 전 '도착(rx)' · 꾸민 알림 실패 → 기본 알림 */
  check('① v206 원고 알림: 띄우기 전에 도착(rx) 1번 — 기기 번호·종류만(원고 id·본문 없음)', r1.rxs.length === 1 && JSON.stringify(Object.keys(r1.rxs[0]).sort()) === '["action","id","k","t"]' && r1.rxs[0].k === 'om' && r1.rxs[0].id === r1.id && r1.order0.indexOf('rx') < r1.order0.indexOf('ack'), r1);
  check('① v206 시험 알림(omt)도 도착(rx)', r4.rxs.length === 1 && r4.rxs[0].k === 'omt', r4.rxs);
  check('① v206 띄우기 실패여도 도착(rx)은 남음(아예 안 온 것과 구분) · 수신 확인은 없음', r3.rxs.length === 1 && r3.posts.length === 0, r3);
  check('① v206 고객 회신(rp)·공용 원고(dy)는 도착 신호 없음(서버 호출 늘리지 않음)', r5.rxs.length === 0 && (await run({ t: 'dy', mid: 'daily-20261220-v1', msha: 'b'.repeat(64), day: '2026-12-20', ti: 't', bd: 'b' })).rxs.length === 0);
  const r6 = await run(om, { richFail: true });
  check('① v206 꾸민 알림(아이콘·배지) 실패 → 글자만 기본 알림으로 다시 띄우고 수신 확인에 오류 이름(se)만', r6.shows.length === 2 && !r6.shows[1].icon && !r6.shows[1].badge && r6.posts.length === 1 && r6.posts[0].b.t === 'om' && r6.posts[0].b.se === 'TypeError', r6);
  check('① v206 정상일 때 수신 확인에 se 없음', !('se' in r1.posts[0].b), r1.posts[0].b);

  /* ② 서버(실제 함수) */
  const SIM = require('./owner-server-sim.js');
  let now = Date.parse('2026-12-19T23:30:00Z');   // 12/20 08:30 KST
  const s = SIM.make({ now: () => now });
  const gs = fs.readFileSync(path.join(ROOT, 'tools', 'agent-backend.gs'), 'utf8');
  check('② 서버 v185 이상 · 요약 줄이 v184 위', /const SERVER_VERSION = 'v(?:1(?:8[5-9]|9\d)|[2-9]\d\d)';/.test(gs) && gs.indexOf('v185 변경 요약') > 0 && gs.indexOf('v185 변경 요약') < gs.indexOf('v184 변경 요약'));
  const msha = sha('원고'), mid = 'owner-20261220-v1';
  s.setLedger([{ request: 'cf-1', sha: 'cf', at: now, done: now + 3000, day: '2026-12-20', mid, msha, status: 'accepted', via: 'cf', n: 1, okN: 1, to: [s.devId] }]);
  let a = s.post({ action: 'pushAck', t: 'om', id: 'f'.repeat(32), mid, msha });
  check('② 알림 신청 줄에 없는 번호는 기록 안 함', a.ok && a.saved === false && !s.ledger()[0].recv, a);
  /* 1/2 #1074 지적 2: 앞 6자만 같은 다른 기기(신청 줄 있음)의 수신·도착·누름·표시는 거절 */
  { const tw = s.devId.slice(0, 6) + 'f'.repeat(26); s.rows.push(['k' + tw, 'https://fcm.googleapis.com/fcm/send/twin', 1, '', '', '', '', '', '', s.acct]);
    a = s.post({ action: 'pushAck', t: 'om', id: tw, mid, msha });
    check('② 앞 6자만 같은 다른 기기의 수신 확인 → 거절', a.saved === false && !s.ledger()[0].recv, a);
    const q1 = s.post({ action: 'pushTestShown', id: tw, mid, msha }), q2 = s.post({ action: 'pushAck', t: 'clk', k: 'om', id: tw, mid });
    check('② 앞 6자만 같은 다른 기기의 표시·누름 → 거절', q1.saved === false && !s.ledger()[0].shown && !q2.saved && !s.prop('PUSH_CNT_om_ck') && !s.prop('PUSH_CNT_om_sh'), [q1, q2]);
    s.rows.pop(); }
  a = s.post({ action: 'pushAck', t: 'om', id: s.devId, mid, msha: sha('다른 글') });
  check('② 다른 해시는 기록 안 함', a.ok && a.saved === false && !s.ledger()[0].recv, a);
  a = s.post({ action: 'pushAck', t: 'om', id: s.devId, mid: 'owner-20261219-v1', msha });
  check('② 다른 원고 id 는 기록 안 함', a.ok && a.saved === false, a);
  now += 20000;
  a = s.post({ action: 'pushAck', t: 'om', id: s.devId, mid, msha });
  const L1 = s.ledger()[0];
  check('② 같은 원고·줄에 있는 번호 → 기기 수신 시각·번호 전체 기록', a.ok && a.saved === true && L1.recv === now && JSON.stringify(L1.recvBy) === JSON.stringify([s.devId]), [a, L1]);
  now += 20000;
  a = s.post({ action: 'pushAck', t: 'om', id: s.devId, mid, msha });
  check('② 같은 기기 두 번째 확인은 덮어쓰지 않음(첫 수신 시각 유지)', a.saved === false && s.ledger()[0].recv === L1.recv, s.ledger()[0]);
  const st = s.post({ action: 'pushTestStatus', tok: s.token });
  const e0 = st.ledger && st.ledger[0];
  check('② 상태 확인(인증)에 n·okN·via·recv·recvBy·noack', e0 && e0.n === 1 && e0.okN === 1 && e0.via === 'cf' && e0.recv === L1.recv && e0.recvBy[0] === s.devId.slice(0, 6) && e0.noack === 0, e0);
  check('② 상태 확인 로그에 recv:번호 앞 6자', (st.log || []).some(x => x.result === 'recv:' + s.devId.slice(0, 6)), st.log);
  let na = s.post({ action: 'pushOmNoAck', tok: s.token, mid, msha });
  check('② 수신 확인이 있으면 미수신 경보 없음', na.ok && na.skip === 'recv' && !s.notes.some(x => /noack/.test(x[1])), [na, s.notes]);
  const mid2 = 'owner-20261220-v2', msha2 = sha('원고2');
  s.setLedger(s.ledger().concat([{ request: 'cf-2', sha: 'cf', at: now, done: now, day: '2026-12-20', mid: mid2, msha: msha2, status: 'accepted', via: 'cf', n: 1, okN: 1, to: [s.devId] }]));
  na = s.post({ action: 'pushOmNoAck', tok: 'wrong', mid: mid2, msha: msha2 });
  check('② 미수신 경보는 토큰 필요', na.ok === false && na.err === 'auth', na);
  na = s.post({ action: 'pushOmNoAck', tok: s.token, mid: mid2, msha: msha2 });
  check('② 보낸 지 8분 전이면 아직 경보 없음', na.ok && na.skip === 'early', na);
  now += 11 * 60000;
  na = s.post({ action: 'pushOmNoAck', tok: s.token, mid: mid2, msha: msha2 });
  check('② 11분 넘게 수신 확인 없음 → 운영 메일 1번 + 기록 noack', na.ok && na.alerted === true && s.notes.filter(x => x[1] === 'owner-noack-' + mid2).length === 1 && s.ledger()[1].noack === now, [na, s.notes]);
  now += 10 * 60000;
  na = s.post({ action: 'pushOmNoAck', tok: s.token, mid: mid2, msha: msha2 });
  check('② 같은 원고는 다시 경보하지 않음', na.ok && na.skip === 'done' && s.notes.filter(x => x[1] === 'owner-noack-' + mid2).length === 1, na);
  na = s.post({ action: 'pushOmNoAck', tok: s.token, mid: 'owner-20261220-v9', msha: msha2 });
  check('② 보내지 않은 원고는 경보 없음', na.ok === false && na.err === 'not_sent', na);
  s.setProp('OM_TEST', JSON.stringify({ day: '2026-12-20', n: 1, req: now, taken: now, done: now, to: s.devId.slice(0, 6), toId: s.devId, r: { n: 1, okN: 1 } }));
  /* v234(ChatGPT #132 반례 3): 요청 번호(req) 없는 수신(예전 서비스 워커)·다른 요청 번호는 묶이지 않은 수신(acksU)에만 — 시험 통과 근거 아님 */
  a = s.post({ action: 'pushAck', t: 'omt', id: s.devId });
  let ot0 = JSON.parse(s.prop('OM_TEST'));
  check('② v234 요청 번호 없는 시험 알림 수신 → acksU 만(ack·ackOk 없음)', a.saved === true && !ot0.ack && !ot0.ackOk && (ot0.acksU || []).length === 1, ot0);
  a = s.post({ action: 'pushAck', t: 'omt', id: s.devId, req: now - 1 });
  ot0 = JSON.parse(s.prop('OM_TEST'));
  check('② v234 다른 요청 번호 → 묶이지 않음(같은 기기 두 번째는 저장 안 함)', a.saved === false && !ot0.ack, ot0);
  /* v235 반례 ③: 앞 6자만 같은 다른 기기(같은 req)는 묶이지 않음 */
  { const st0 = JSON.parse(s.prop('OM_TEST')); s.setProp('OM_TEST', JSON.stringify(Object.assign({}, st0, { toId: s.devId.slice(0, 6) + 'f'.repeat(26) }))); }
  a = s.post({ action: 'pushAck', t: 'omt', id: s.devId, req: now });
  ot0 = JSON.parse(s.prop('OM_TEST'));
  check('② v235 앞 6자만 같은 다른 기기 → ackOk 없음', !ot0.ackOk && !ot0.ack, ot0);
  { const st0 = JSON.parse(s.prop('OM_TEST')); s.setProp('OM_TEST', JSON.stringify(Object.assign({}, st0, { toId: s.devId }))); }
  a = s.post({ action: 'pushAck', t: 'omt', id: s.devId, req: now });
  const ot = JSON.parse(s.prop('OM_TEST'));
  check('② 시험 알림 수신 확인(같은 요청 번호·보낸 기기) → OM_TEST.ack·ackOk(발송 기록은 그대로)', a.saved === true && a.bound === true && ot.ack === now && ot.ackOk === 1 && ot.ackBy === s.devId && s.ledger().length === 2, ot);
  check('② 화면 omTestStatus 가 ack 를 돌려줌', /ack: \+st\.ack \|\| 0/.test(gs));
  const dg = s.post({ action: 'pushDiag', tok: s.token });
  check('② pushDiag: 줄 수·번호 앞 6자·호스트만(주소·키 없음)', dg.ok && dg.n === 1 && dg.rows[0].id6 === s.devId.slice(0, 6) && dg.rows[0].host === 'fcm.googleapis.com' && !/gate-sim-owner-device/.test(JSON.stringify(dg)), dg);
  check('② pushDiag 는 토큰 필요', s.post({ action: 'pushDiag', tok: 'x' }).err === 'auth');
  /* v206 도착(rx)·기기 진단(dg) */
  const ack0 = JSON.parse(s.prop('OM_TEST')).ack;
  let rx = s.post({ action: 'pushAck', t: 'rx', k: 'omt', id: 'f'.repeat(32) });
  check('② v206 알림 신청 줄에 없는 번호의 도착(rx)은 기록 안 함', rx.ok && rx.saved === false && !s.prop('PUSH_RX'), rx);
  now += 1000;
  rx = s.post({ action: 'pushAck', t: 'rx', k: 'omt', id: s.devId });
  const rxm = JSON.parse(s.prop('PUSH_RX') || '{}');
  check('② v206 도착(rx) → PUSH_RX {번호 전체: [시각, 종류]} · 수신 확인(ack)으로 치지 않음', rx.ok && rx.rx === true && rxm[s.devId] && rxm[s.devId][0] === now && rxm[s.devId][1] === 'omt' && JSON.parse(s.prop('OM_TEST')).ack === ack0 && Object.keys(rxm).length === 1, [rx, rxm]);
  const dg2 = s.post({ action: 'pushDiag', tok: s.token });
  check('② v206 pushDiag 에 도착 기록(rx)', dg2.ok && dg2.rx && dg2.rx[s.devId.slice(0, 6)][1] === 'omt' && dg2.dg && typeof dg2.dg === 'object', dg2);
  check('② v206 도착 기록은 최근 10대만', (() => { const SB = {}; vm.createContext(SB); vm.runInContext(gs.slice(gs.indexOf('function pushRxPlan'), gs.indexOf('function pushRxSave')), SB); let m = {}; for (let i = 0; i < 15; i++) m = SB.pushRxPlan(m, ('0'.repeat(31) + i.toString(16)).slice(-32), 'om', 1000 + i); return Object.keys(m).length === 10 && m['0'.repeat(31) + 'e'] && !m['0'.repeat(32)]; })());
  check('② v206 기기 진단(dg) 모양 검사: 허용 글자만', /function pushDgSave\(id, dg\)[\s\S]{0,120}\/\^\[a-z0-9\|\.:_-\]\{3,80\}\$\//.test(gs) && /pushDgSave\(id, b\.dg\)/.test(gs));
  const se = s.post({ action: 'pushAck', t: 'om', id: s.devId, mid, msha, se: 'TypeError' });
  check('② v206 수신 확인 se(오류 이름) → 로그 showerr:번호 앞 6자:이름', se.ok && (s.post({ action: 'pushTestStatus', tok: s.token }).log || []).some(x => x.result === 'showerr:' + s.devId.slice(0, 6) + ':TypeError'), se);
  check('② 수신 확인 요청 분기는 잠금 안에서(기록을 바꾸므로)', gs.indexOf("if (b.action === 'pushAck') return pushAck(b);") > gs.indexOf('return withLock(() => {', gs.indexOf('function pushDispatch')));

  /* ③ Cloudflare 10분 실행 */
  const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'pack-'));
  fs.copyFileSync(path.join(ROOT, 'worker', 'src', 'morning.js'), path.join(TMP, 'morning.mjs'));
  const M = await import(path.join(TMP, 'morning.mjs'));
  const env = { GAS_URL: 'https://x', PUSH_TOKEN: 't', VAPID_PUBLIC_KEY: 'p', VAPID_PRIVATE_KEY: 'k' };
  const T = Date.parse('2026-12-19T23:30:00Z');
  const fake = led => { const calls = []; return { calls, gas: async b => { calls.push(b); if (b.action === 'pushTestStatus') return { ok: true, ledger: led, log: [] }; if (b.action === 'pushOmNoAck') return { ok: true, alerted: true }; return { ok: true }; } }; };
  const E = o => Object.assign({ day: '2026-12-20', at: T, done: T + 5000, status: 'accepted', mid: 'owner-20261220-v1', msha, recv: 0, noack: 0 }, o);
  let f = fake([E()]), r = await M.omAckCheck(env, T + 7 * 60000, { gas: f.gas });
  check('③ 발송 7분 뒤: 아직 경보 없음(12/24 wk14 기준 8분 — 08:01 접수면 08:10 실행이 다시 보냄)', r.act === 'skip' && !f.calls.some(c => c.action === 'pushOmNoAck'), r);
  f = fake([E()]); r = await M.omAckCheck(env, T + 11 * 60000, { gas: f.gas });
  check('③ 발송 11분 뒤 수신 확인 없음 → pushOmNoAck 1번(원고 id·해시만)', r.act === 'noack' && f.calls.filter(c => c.action === 'pushOmNoAck').length === 1 && f.calls.find(c => c.action === 'pushOmNoAck').mid === 'owner-20261220-v1', [r, f.calls]);
  check('③ 경보 길에 대체 글 발송 없음', !f.calls.some(c => /pushOmTargets|pushOmLedger|pushDaily/.test(c.action)), f.calls);
  f = fake([E({ recv: T + 20000 })]); r = await M.omAckCheck(env, T + 11 * 60000, { gas: f.gas });
  check('③ 수신 확인 있으면 경보 없음', r.act === 'skip' && f.calls.length === 1, r);
  f = fake([E({ noack: T + 11 * 60000 })]); r = await M.omAckCheck(env, T + 21 * 60000, { gas: f.gas });
  check('③ 이미 경보한 원고는 다시 부르지 않음', r.act === 'skip' && f.calls.length === 1, r);
  f = fake([E({ day: '2026-12-19' })]); r = await M.omAckCheck(env, T + 11 * 60000, { gas: f.gas });
  check('③ 어제 기록은 보지 않음', r.act === 'skip' && f.calls.length === 1, r);
  f = fake([E({ status: 'failed' }), E({ status: 'claimed' })]); r = await M.omAckCheck(env, T + 11 * 60000, { gas: f.gas });
  check('③ 실패·보내는 중 기록은 이 점검 대상 아님', r.act === 'skip', r);
  f = fake([E()]); r = await M.omAckCheck(env, Date.parse('2026-12-20T02:00:00Z'), { gas: f.gas });
  check('③ 11:00 뒤에는 점검하지 않음(서버 호출 없음)', r.act === 'skip' && r.why === 'not_time' && f.calls.length === 0, r);
  f = fake([E()]); r = await M.omAckCheck({}, T + 11 * 60000, { gas: f.gas });
  check('③ 비밀값 없으면 아무것도 안 함', r.why === 'no_secrets' && f.calls.length === 0, r);
  const idx = fs.readFileSync(path.join(ROOT, 'worker', 'src', 'index.js'), 'utf8');
  check('③ 10분 예약 실행에 연결 · wk9', /omAckCheck\(env, ev && ev\.scheduledTime \|\| Date\.now\(\)\)/.test(idx) && /const WK_VERSION = 'wk(9|[1-9][0-9])';/.test(idx));

  /* ④ 표시 확인 */
  const { plan, diag } = require('./owner-shown-check.js');
  const day = '2026-12-20', omj = { v: 2, send: true, date: day, id: mid, sha256: msha }, N = Date.parse('2026-12-20T00:30:00Z');
  const stOf = x => ({ ok: true, ledger: [Object.assign({ mid, msha, status: 'accepted', at: N - 60 * 60000, shown: N - 30 * 60000, shownSha: msha }, x)], log: [{ mid, result: 'shown:pv', at: N - 30 * 60000 }] });
  let p = plan(omj, stOf({ recv: N - 59 * 60000, recvBy: ['20f4e1'] }), day, N, 570, N - 70 * 60000);
  check('④ 휴대폰 수신 확인 있으면 통과 + 수신 시각 표시', p.ok && /휴대폰 알림 수신 확인 08:31 KST/.test(p.why), p);
  p = plan(omj, stOf({ okN: 1, n: 1 }), day, N, 570, N - 70 * 60000);
  check('④ 화면 표시는 있어도 휴대폰 수신 확인이 30분 넘게 없으면 실패', !p.ok && /휴대폰 알림 수신 확인 없음/.test(p.why), p);
  p = plan(omj, stOf({ at: N - 10 * 60000 }), day, N, 570, N - 20 * 60000);
  check('④ 접수 30분 안이면 수신 확인 대기', p.ok && /수신 확인 대기/.test(p.why), p);
  const dl = diag({ ok: true, ledger: [{ day, at: N - 60 * 60000, mid, status: 'accepted', recv: N - 59 * 60000, recvBy: ['20f4e1'] }], log: [] }, null, day);
  check('④ 진단에 수신 확인 시각·번호', /수신 08:31\(20f4e1\)/.test(dl[0]), dl);

  console.log(`push-ack(기기 수신 확인): ${pass}개 통과, ${fail}개 실패`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('오류', e); process.exit(1); });
