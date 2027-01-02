/* ⑦ 대표 실제 화면 경로(P0 #132 — 12/12·12/13·12/14 사흘 연속 '서버는 접수했는데 대표 화면에 원고가 안 보임', 그런데 보내기 전 관문은 통과).
   예전 관문 ①은 서버 답을 손으로 만들어(ownerToday 가 늘 원고를 알려 줌) 알림 기기·표시 기록·다시 묻기·예전 원고 파일 같은 실제 갈림길을 하나도 지나지 않았어요.
   여기서는:
   - 운영 사이트(o.site)를 실제로 열고, 오늘 원고(관문이 검사하는 그 원고 c)를 원고 파일로 줘요.
   - 서버 답은 tools/owner-server-sim.js — agent-backend.gs 의 실제 doPost·pushTestClaim·pushTestDone(접수)·ownerToday·pushTestPeek·pushTestShown 을 그대로 실행.
     답 모양은 실제 웹 앱의 마지막 답(200·JSON·접근 허용 머리말)과 같아요. 실제 서버로는 아무것도 보내지 않아요(표시 기록 ACK 도 흉내 서버에만).
   - 대표가 원고를 여는 모든 길을 하나씩:
     (a) 설치 앱 · 서버에 등록된 대표 알림 기기 · 알림을 눌러 열기(서비스 워커의 실제 알림 처리 asstText 를 돌려 알림 문장도 원고인지)
     (b) 같은 앱을 나중에 홈 아이콘으로 열기(알림은 왔지만 누르지 않음)
     (c) 브라우저 탭 · 미리 보기 · 서버와 다른 알림 기기 번호(12/14 08:15 실패)
     (d) 브라우저 탭 · 미리 보기 · 알림 구독 없음
     (e) 접수 전에 열어 둔 탭 → 접수 → 다른 앱 갔다가 돌아옴(visibilitychange)
     (f) 다른 화면이 먼저 보여 줘 표시 기록(shown)이 있는 상태에서 두 번째 기기(설치 앱·대표 기기 번호)를 열기
     (g) 서버 첫 답이 9초(8초 넘음) 늦고 알림 확인은 오류 · (g2) 서버 첫 답이 오류(500)
     (h) 서비스 워커 저장소에 어제 원고 파일이 남아 있고 원고 파일 첫 요청이 네트워크에서 실패
   - 통과 조건(하나라도 어기면 실패 = 보내지 않음): 제한 시간 안에 오늘 원고 말풍선 1개(id 일치·첫 30자 일치·펼쳐짐), 대체 카드(자동 소식·핫이슈·안내 줄) 없음,
     어제 원고 없음, 화면 오류 없음, 표시 기록(pushTestShown — 원고 id·해시) 요청을 보냄, (f) 를 빼면 흉내 서버 기록에 표시(shown)가 오늘 원고 해시로 남음. */
'use strict';
const fs = require('fs'), path = require('path');
const OM = require('../assets/owner-msg.js'), SIM = require('./owner-server-sim.js');
const API = (/const API = '([^']+)'/.exec(fs.readFileSync(path.join(__dirname, '..', 'assets', 'agents.js'), 'utf8')) || [])[1] || '';
const WD = ['일', '월', '화', '수', '목', '금', '토'];
const kst = (day, hm) => Date.parse(`${day}T${hm}+09:00`);
const norm = s => String(s || '').replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
/* 12/22: 공용 아침 원고(daily-msg.json → 화면 말풍선 data-mid 'dy:daily-…', 같은 .gb.bot.om 모양)가 main 에 올라온 날부터
   '.gb.bot.om' 만 보던 이 검사가 공용 원고를 대표 원고로 착각((e) 접수 전인데 원고가 보임 · (g2) 원고 id 다름 dy:…).
   대표 원고는 data-mid 'om:owner-…' 인 말풍선만 기다리고, 말풍선 개수(n)는 공용 원고까지 모두 세어 '대표 원고가 오면 공용 원고는 접힘'도 함께 확인 */
const OWN = '#chat [data-mid^="om:owner-"] .gb.bot.om, #chat .gb.bot.om[data-mid^="om:owner-"]';
const SUBST = /핫이슈|부동산 이슈 \d가지|오늘 전국 소식|알림이 (꺼져|막혀) 있어|원고를 받을 수 없어요/;

/** 어제 원고(같은 모양, 날짜만 어제) — (h) 서비스 워커 저장소에 남은 예전 파일 */
async function yesterdayOf(c) {
  const t = new Date(Date.parse(c.date + 'T00:00:00Z') - 864e5), y = t.toISOString().slice(0, 10), [, m, d] = y.split('-').map(Number);
  const text = c.text.replace(/\d{1,2}월 \d{1,2}일 ?.요일/, `${m}월 ${d}일 ${WD[t.getUTCDay()]}요일`) + (c.text.indexOf('(어제 원고)') < 0 ? '\n\n(어제 원고)' : '');
  const o = Object.assign({}, c, { id: `owner-${y.replace(/-/g, '')}-v1`, date: y, from: y, to: y, text });
  o.sha256 = await OM.sha(text); return o;
}

const PATHS = [
  { k: 'a', name: '설치 앱·대표 알림 기기·알림 눌러 열기', app: true, sub: 'dev', sw: true, push: true, fromPush: true },
  { k: 'b', name: '같은 앱을 나중에 홈 아이콘으로 열기', app: true, sub: 'dev', sw: true, push: true, later: 25 * 60e3 },
  { k: 'c', name: '브라우저 탭·미리 보기·다른 알림 기기 번호(12/14 실패)', sub: 'other' },
  { k: 'd', name: '브라우저 탭·미리 보기·알림 구독 없음' },
  { k: 'e', name: '접수 전에 연 탭 → 접수 → 돌아옴(visibilitychange)', beforeAcc: true },
  { k: 'f', name: '다른 화면이 먼저 표시한 뒤 두 번째 기기(설치 앱)', app: true, sub: 'dev', shownBefore: true },
  { k: 'g', name: '서버 첫 답 9초(8초 넘음)·알림 확인 오류', sub: 'other', slow: 9000, peekFail: 1, limit: 45000 },
  { k: 'g2', name: '서버 첫 답 오류(500) 뒤 정상', fail: 1, limit: 45000 },
  { k: 'h', name: '서비스 워커 저장소에 어제 원고 파일·첫 요청 실패', sw: true, staleSw: true }
];

/** c = 오늘 원고, site = 운영(또는 시험) 사이트 주소, o = { dataDir, only:['c'], limit, today } → 관문 표 줄 */
async function pathsCheck(c, site, outDir, o) {
  o = o || {};
  process.env.PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS = '1';   // 서비스 워커가 보내는 요청도 흉내 서버로(실제 서버로 새지 않게)
  let pw; try { pw = require('playwright'); } catch (e) { return [{ id: '⑦ 대표 실제 화면 경로', ok: false, why: 'playwright 없음' }]; }
  if (!/^https:\/\/script\.google\.com\//.test(API)) return [{ id: '⑦ 대표 실제 화면 경로', ok: false, why: '서버 주소(assets/agents.js)를 못 읽음' }];
  const SITE = site.replace(/\/?$/, '/'), origin = new URL(SITE).origin, day = o.today || c.date;
  const OLD = await yesterdayOf(c), first = norm(c.text).slice(0, 30), oldFirst = norm(OLD.text.split('\n')[0]);
  fs.mkdirSync(path.join(outDir, 'shots'), { recursive: true });
  const br = await pw.chromium.launch(require('./owner-gate.js').launchOpt()), out = [];
  const dataDir = o.dataDir ? path.resolve(o.dataDir) : '';
  try {
    for (const P of PATHS.filter(p => !o.only || o.only.includes(p.k))) {
      const id = `⑦ 대표 실제 화면 경로 (${P.k}) ${P.name}`;
      /* 시험 도구 쪽 오류(운영 사이트 접속 지연·서비스 워커 설치 실패 등)만 새 화면으로 한 번 더 — 화면이 열렸는데 원고가 안 보인 것은 다시 하지 않고 그대로 실패 */
      let r = null;
      for (let k = 0; k < 2; k++) {
        try { r = Object.assign({ id }, await onePath(P)); } catch (e) { r = { id, ok: false, why: '시험 오류: ' + String(e && e.message || e).slice(0, 140) }; }
        if (r.ok || !/시험 오류|시험 준비 오류/.test(r.why)) break;
        if (!k) console.log(`[⑦ 다시] (${P.k}) ${r.why}`);
      }
      out.push(r);
    }
  } finally { await br.close(); }
  return out;

  async function onePath(P) {
    /* 흉내 서버 시계: base(시험이 정한 KST 시각) + 실제로 흐른 시간 */
    let base = 0, real0 = Date.now();
    const at = ms => { base = ms; real0 = Date.now(); }, now = () => base + (Date.now() - real0);
    const sim = SIM.make({ now });
    const ACC = kst(day, '08:30:20'), OPEN = P.beforeAcc ? kst(day, '08:28:00') : kst(day, '08:45:00') + (P.later || 0);
    /* 발송 워크플로가 하는 그대로: pushTestClaim(원고 id·해시·날짜) → 알림 중계 접수 → pushTestDone accepted */
    const accept = () => {
      const t = now(), cl = sim.post({ action: 'pushTestClaim', tok: sim.token, request: '4917' + (t % 1e6) + '-1', sha: 'd'.repeat(40), at: t, mid: c.id, msha: c.sha256, mday: c.date });
      if (!cl || !cl.ok) throw Error('흉내 서버가 원고 접수를 거절: ' + (cl && cl.err));
      const dn = sim.post({ action: 'pushTestDone', tok: sim.token, request: '4917' + (t % 1e6) + '-1', sha: 'd'.repeat(40), status: 'accepted' });
      if (!dn || !dn.ok) throw Error('접수 기록 실패');
    };
    if (!P.beforeAcc) { at(ACC); accept(); }
    if (P.shownBefore) { at(ACC + 60e3); const r = sim.post({ action: 'pushTestShown', pv: 1, s: sim.session, mid: c.id, msha: c.sha256 }); if (!r.saved) throw Error('먼저 표시 기록 준비 실패'); }
    const subId = P.sub === 'dev' ? sim.devId : P.sub === 'other' ? 'aa11bb22cc33dd44ee55ff6600778899' : '';
    const ctx = await br.newContext({ viewport: { width: 412, height: 900 }, isMobile: true, hasTouch: true, serviceWorkers: P.sw ? 'allow' : 'block', locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    try {
      await ctx.clock.install({ time: new Date(OPEN - 15000) });   // 화면 시계(오늘 원고 날짜) — 실제 시간처럼 흐름
      await ctx.addInitScript(s => {
        try { localStorage.setItem('jdj_assistant_preview', '1'); if (s.sub) localStorage.setItem('jdj_apush', JSON.stringify({ id: s.sub, m: 1, u: 0, t: s.day })); } catch (e) {}
        if (s.app) { const mm = window.matchMedia.bind(window); window.matchMedia = q => /display-mode:\s*standalone/.test(q) ? { matches: true, media: q, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} } : mm(q); try { Object.defineProperty(navigator, 'standalone', { get: () => true }); } catch (e) {} }
        if (s.hide) { let hid = false; Object.defineProperty(document, 'hidden', { get: () => hid, configurable: true }); Object.defineProperty(document, 'visibilityState', { get: () => hid ? 'hidden' : 'visible', configurable: true }); window.__jdjHide = h => { hid = h; document.dispatchEvent(new Event('visibilitychange')); }; }
      }, { sub: subId, app: !!P.app, day, hide: !!P.beforeAcc });
      /* 길 막기: 사이트·자료 밖 주소는 막음(광고·분석 등). 실제 서버 주소는 아래 흉내 서버로만 */
      await ctx.route(/.*/, r => { const u = r.request().url(); return u.startsWith(origin + '/') ? r.fallback() : r.abort(); });
      await ctx.route(/googletagmanager|jsdelivr|fonts\.g|clarity\.ms/, r => r.fulfill({ status: 204, body: '' }));
      if (dataDir) await ctx.route(/\/jangdaejang-data\//, r => { const m = /\/jangdaejang-data\/([^?#]*)/.exec(decodeURIComponent(r.request().url())), f = m && path.join(dataDir, m[1]);
        if (!f || !f.startsWith(dataDir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
        return r.fulfill({ status: 200, contentType: /\.json$/.test(f) ? 'application/json' : 'application/octet-stream', body: fs.readFileSync(f) }); });
      /* 원고 파일: 오늘 원고(글자 그대로). (h) 해시 없는 주소는 네트워크 실패 → 서비스 워커가 저장해 둔 어제 파일을 줌 */
      let ownerFileN = 0, staleN = 0, askN = 0;
      await ctx.route(/\/assistant\/owner-msg\.json/, r => { ownerFileN++; const u = r.request().url();
        if (P.staleSw && !/[?&]h=/.test(u)) { staleN++; return r.abort('internetdisconnected'); }
        return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(c) }); });
      /* 구글 서버 흉내: 실제 웹 앱은 POST → 302 → script.googleusercontent.com 의 JSON(접근 허용 머리말 *) 으로 답해요.
         브라우저가 따라가는 302 다음 요청은 시험 도구가 가로채지 못해 실제 구글로 나가므로, 마지막 답(200·JSON·접근 허용)을 바로 줘요(본문은 실제 서버 함수 결과) */
      let slow = P.slow || 0, peekFail = P.peekFail || 0, fail = P.fail || 0;
      const H = { 'access-control-allow-origin': '*' };
      await ctx.route(/^https:\/\/script\.google(usercontent)?\.com\//, async r => {
        const q = r.request();
        if (q.method() !== 'POST') return r.fulfill({ status: 200, contentType: 'application/json', headers: H, body: '{"ok":true}' });
        let b = {}; try { b = JSON.parse(q.postData() || '{}'); } catch (e) {}
        if (b.action === 'ownerToday' || b.action === 'pushTestPeek') {
          askN++;
          if (fail && b.action === 'ownerToday') { fail--; return r.fulfill({ status: 500, contentType: 'text/html', headers: H, body: '<html><body>Service error: Spreadsheets</body></html>' }); }
          if (peekFail && b.action === 'pushTestPeek') { peekFail--; return r.fulfill({ status: 500, contentType: 'text/html', headers: H, body: '<html><body>Service error</body></html>' }); }
          if (slow && b.action === 'ownerToday') { const w = slow; slow = 0; await new Promise(z => setTimeout(z, w)); }
        }
        return r.fulfill({ status: 200, contentType: 'application/json; charset=utf-8', headers: H, body: JSON.stringify(sim.post(b)) });
      });
      await ctx.route(/workers\.dev/, r => r.fulfill({ status: 200, contentType: 'application/json', headers: H, body: '{"ok":true}' }));
      const pg = await ctx.newPage(), errs = [];
      pg.on('pageerror', e => errs.push(String(e && e.message).slice(0, 120)));
      let note = null;
      if (P.sw) {
        /* 같은 사이트의 가벼운 주소에서 서비스 워커를 실제로 설치하고, 앱이 예전에 남긴 '대표 기기' 표시(kv/otid — 화면 ownerTestSync 가 남기는 값)를 넣음 */
        await pg.goto(SITE + 'manifest.webmanifest', { waitUntil: 'load', timeout: 60000 });
        const swOk = await pg.evaluate(async s => {
          const reg = await navigator.serviceWorker.register(s.SITE + 'sw.js', { scope: s.SITE });
          const w = reg.installing || reg.waiting || reg.active;
          if (w && w.state !== 'activated') await new Promise(res => { const t = setTimeout(res, 90000); w.addEventListener('statechange', () => { if (w.state === 'activated') { clearTimeout(t); res(); } }); });
          await new Promise(res => { const rq = indexedDB.open('jdj_asst', 1); rq.onupgradeneeded = () => rq.result.createObjectStore('kv'); rq.onsuccess = () => { const db = rq.result, tx = db.transaction('kv', 'readwrite'); if (s.sub) tx.objectStore('kv').put([s.sub, s.API], 'otid'); tx.oncomplete = () => { db.close(); res(); }; }; rq.onerror = () => res(); });
          if (s.staleSw) { const ks = await caches.keys(), V = ks.find(k => /^jdj-v\d+/.test(k)); if (!V) return 'no-cache'; const cc = await caches.open(V); const body = JSON.stringify(s.OLD), h = { headers: { 'content-type': 'application/json' } };
            await cc.put(s.SITE + 'assistant/owner-msg.json?day=' + s.day, new Response(body, h)); await cc.put(s.SITE + 'assistant/owner-msg.json', new Response(body, h)); }
          return reg.active ? 'ok' : 'not-active';
        }, { SITE, API, sub: P.sub === 'dev' ? sim.devId : '', staleSw: !!P.staleSw, OLD, day });
        if (swOk !== 'ok') throw Error('서비스 워커 준비 실패: ' + swOk);
        if (P.push) {
          /* 알림 도착: 서비스 워커의 실제 알림 처리(asstText → pushTestPeek → kv/omsend · 알림 문장). 서비스 워커 시계도 오늘 08:00 대 */
          let sw = ctx.serviceWorkers().find(w => /\/sw\.js/.test(w.url()));
          if (!sw) sw = await ctx.waitForEvent('serviceworker', { timeout: 20000 });
          at(ACC + 10e3);
          note = await sw.evaluate(async T => { const R = Date, off = T - R.now(); class D extends R { constructor(...a) { if (a.length) super(...a); else super(R.now() + off); } static now() { return R.now() + off; } } self.Date = D; return await asstText(); }, ACC + 10e3);
        }
      }
      at(OPEN); const t0 = Date.now(), call0 = sim.calls.length;
      const url = SITE + 'assistant/' + (P.fromPush ? `?preview=assistant&n=${(OPEN).toString(36)}&from=push#m=${encodeURIComponent('om:' + c.id)}` : '');
      await pg.goto(url, { waitUntil: 'load', timeout: 60000 });
      let tBack = 0;
      if (P.beforeAcc) {
        /* 접수 전: 첫 확인(빈 답)을 본 뒤 다른 앱으로 → 그사이 08:00 접수 → 20초 뒤 돌아옴 */
        const t1 = Date.now(); while (!sim.calls.some(x => x.action === 'ownerToday') && Date.now() - t1 < 20000) await pg.waitForTimeout(250);
        await pg.waitForTimeout(800);
        const early = await pg.$(OWN);
        if (early) throw Error('접수 전인데 대표 원고가 보임(시험 준비 오류)');
        await pg.evaluate(() => window.__jdjHide(true));
        at(ACC); accept();
        await pg.waitForTimeout(20000);
        await pg.evaluate(() => window.__jdjHide(false)); tBack = Date.now();
      }
      const limit = P.limit || o.limit || 30000, since = tBack || t0;
      const seen = await pg.waitForSelector(OWN, { timeout: Math.max(1000, limit - (Date.now() - since)) }).then(() => true).catch(() => false);
      const ms = Date.now() - since;
      await pg.waitForTimeout(3000);   // 표시 기록(ACK) 요청·다시 그리기까지
      const v = await pg.evaluate(s => {
        const L = document.querySelector('#chat .gch-log') || document.body, oms = Array.from(document.querySelectorAll('#chat .gb.bot.om'));
        const e = document.querySelector(s.OWN) || oms[0], box = e && e.closest('[data-mid]');
        if (e) e.scrollIntoView({ block: 'start' });
        return { n: oms.length, mid: box ? box.getAttribute('data-mid') : '', t: e ? e.innerText.replace(/\s+/g, ' ') : '', closed: !!(e && e.closest('details:not([open])')), h: e ? e.getBoundingClientRect().height : 0,
          diag: document.querySelectorAll('#chat [data-mid^="omdiag:"]').length, subst: (L.innerText.match(new RegExp(s.SUBST)) || [''])[0], old: L.innerText.replace(/\s+/g, ' ').indexOf(s.oldFirst) >= 0 };
      }, { SUBST: SUBST.source, oldFirst, OWN });
      await pg.screenshot({ path: path.join(outDir, 'shots', `paths-${P.k}.png`) }).catch(() => {});
      const ctl = await pg.evaluate(() => !!(navigator.serviceWorker && navigator.serviceWorker.controller)).catch(() => false);
      const acks = sim.calls.slice(call0).filter(x => x.action === 'pushTestShown' && x.mid === c.id && x.msha === c.sha256), L = sim.seen() || [], seen1 = L.filter(x => x.mid === c.id).pop() || {};
      const f = [];
      if (!seen) f.push(`${Math.round(limit / 1000)}초 안에 오늘 원고가 안 보임`);
      else {
        if (v.n !== 1) f.push(`원고 말풍선 ${v.n}개(공용 원고가 접히지 않았는지)`);
        if (v.mid !== 'om:' + c.id) f.push('원고 id 다름: ' + v.mid);
        if (norm(v.t).indexOf(first) < 0) f.push('원고 첫 30자 불일치');
        if (v.closed) f.push('접힌 채');
        else if (v.h < 120) f.push('말풍선이 너무 작음');
      }
      if (v.diag || v.subst) f.push('대체 카드·안내 줄 보임: ' + (v.subst || 'omdiag'));
      if (v.old) f.push('어제 원고가 보임');
      if (!acks.length && P.sub) f.push('표시 기록(ACK) 요청 없음');
      else if (acks.some(x => x.pv === 1)) f.push('로그인하지 않은 화면이 로그인 화면 보고(pv)를 보냄');
      else if (P.sub !== 'dev' && seen1.shown) f.push('로그인하지 않은 화면인데 대표가 본 것으로 적힘');   // 1/2 #1074 지적 2 — 구독·로그인 없는 화면은 요청해도 적히지 않아야 함
      else if (P.sub === 'dev' && !P.shownBefore && !(seen1.shown > 0 && seen1.shownSha === c.sha256)) f.push('서버 표시 기록 저장 안 됨(' + acks.map(x => x.id ? '기기' : 'pv').join('·') + ')');
      if (P.push && P.sub === 'dev') { const ln = c.text.split('\n').filter(x => x.trim()); if (!note || note.body !== (ln[1] || ln[0]).replace(/\*\*/g, '').slice(0, 160)) f.push('알림 문장이 원고가 아님: ' + String(note && note.body).slice(0, 40)); }
      if (P.sw && !ctl) f.push('시험 준비 오류: 서비스 워커가 화면을 맡지 않음');
      if (P.staleSw && !staleN) f.push('시험 준비 오류: 원고 파일 첫 요청 실패가 일어나지 않음');
      if (P.staleSw && ownerFileN < 2) f.push('원고 파일을 다시 받지 않음');
      if (errs.length) f.push('화면 오류 ' + errs[0]);
      return { ok: !f.length, why: f.length ? f.join(' · ') : `${(ms / 1000).toFixed(1)}초에 표시 · 표시 기록 ${acks.map(x => x.id ? '기기' : 'pv').join('+')}${P.shownBefore ? '(이미 기록됨)' : ''} · 서버 확인 ${askN}번${P.beforeAcc && ms < 500 ? ' · 돌아오기 전 다시 확인으로 이미 표시' : ''}${P.staleSw ? ' · 어제 파일 대신 해시 주소로 다시 받음' : ''}`, shot: `shots/paths-${P.k}.png`, ms };
    } finally { await ctx.close().catch(() => {}); }
  }
}
module.exports = { pathsCheck, PATHS, yesterdayOf };
