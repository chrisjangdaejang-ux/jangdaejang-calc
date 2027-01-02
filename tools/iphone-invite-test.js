/* 지인 아이폰 알림(대표 12/29 09:49 '알림 설정 했는데 아예 안 왔다') — 실제 화면을 띄우고 눌러서 확인 · 실행: node tools/iphone-invite-test.js
   브라우저 알림 기능·서버 답만 모의(실제 아이폰·Apple 서버 아님). 맨 위 줄·알림 설정 글·단추가 누른 직후 같은 상태인지 봄 */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..'), TOK = 'abcdefghij0123456789zz';
let PW; try { PW = require(process.env.PLAYWRIGHT_PATH || 'playwright'); } catch (e) { try { PW = require('playwright-core'); } catch (e2) { console.log('playwright 없음 — 건너뜀'); process.exit(0); } }
let ok = 0, bad = 0; const check = (n, c, g) => { if (c) ok++; else { bad++; console.log('  실패:', n, JSON.stringify(g)); } };
const MT = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', webmanifest: 'application/manifest+json', png: 'image/png', svg: 'image/svg+xml' };
const srv = http.createServer((q, s) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': (MT[f.split('.').pop()] || 'application/octet-stream') + ';charset=utf-8' }); fs.createReadStream(f).pipe(s); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const U = 'http://localhost:' + srv.address().port + '/assistant/';
  const b = await PW.chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1', AND = 'Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 Chrome/159.0 Mobile Safari/537.36';
  const open = async o => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, userAgent: o.ua || IOS, serviceWorkers: 'block' }), posts = [], p0 = { mode: '', n: 0 };
    await c.route(u => !/^http:\/\/localhost/.test(u.href), async r => { const u = r.request().url(); if (!/script\.google\.com/.test(u)) return r.abort(); let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} posts.push(d);
      let j = { ok: false, why: 'x' }; if (/action=pushKey/.test(u)) j = { ok: true, key: 'BAAA' }; else if (d.action === 'betaJoin') j = o.beta === 'off' ? { ok: false, why: 'off' } : d.code === TOK ? { ok: true, live: true } : { ok: false, why: 'gone' };
      else if (d.action === 'pushSub') j = p0.mode === 'gone1' && !p0.n++ ? { ok: false, gone: 1 } : p0.mode === 'net' ? null : (p0.mode || o.srv) === 'fail' ? { ok: false, err: 'x' } : { ok: true, id: require('crypto').createHash('sha256').update(d.e).digest('hex').slice(0, 32), k: (p0.mode || o.srv) === 'nokey' ? false : true, o: 0 }; else if (d.action === 'pushUnsub') j = p0.mode === 'off' ? { ok: false, code: 'trace' } : p0.mode === 'net' ? null : { ok: true };
      if (!j) return r.abort(); await r.fulfill({ json: j }); });
    await c.route(/assets\/config\.js/, async r => { const t = fs.readFileSync(path.join(ROOT, 'assets/config.js'), 'utf8'); await r.fulfill({ contentType: 'text/javascript;charset=utf-8', body: o.closed ? t.replace('PUSH_OPEN: true', 'PUSH_OPEN: false') : t }); });
    await c.addInitScript(o => {
      const G = k => localStorage.getItem(k), sub = () => ({ endpoint: 'https://web.push.apple.com/' + 'x'.repeat(30), toJSON: () => o.nokeys ? {} : { keys: { p256dh: 'P'.repeat(87), auth: 'A'.repeat(22) } }, unsubscribe: async () => { localStorage.removeItem('_sub'); return true; } });
      if (o.sa) Object.defineProperty(navigator, 'standalone', { get: () => true });
      if (o.none) { delete window.PushManager; delete window.Notification; }
      else {
        window.PushManager = function () {}; window.Notification = function () {}; Object.defineProperty(window.Notification, 'permission', { get: () => G('_perm') || 'default' });
        window.Notification.requestPermission = async () => { window._asked = (window._asked || 0) + 1; localStorage.setItem('_perm', o.perm || 'granted'); return o.perm || 'granted'; };
        const reg = { active: {}, pushManager: { getSubscription: async () => G('_sub') ? sub() : null, subscribe: async () => { localStorage.setItem('_sub', '1'); return sub(); }, permissionState: async () => 'granted' }, showNotification: async () => {}, update: async () => {}, addEventListener: () => {} };
        Object.defineProperty(navigator, 'serviceWorker', { get: () => ({ getRegistration: async () => reg, register: async () => reg, ready: Promise.resolve(reg), addEventListener: () => {}, controller: null }) });
      }
      if (!G('_i')) { localStorage.setItem('_i', '1'); if (o.tok) localStorage.setItem('jdj_beta_tok', o.tok); }
    }, { sa: o.sa, none: o.none, perm: o.perm, tok: o.tok, nokeys: o.nokeys });
    const p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.posts = posts; p.p0 = p0;
    await p.goto(U + (o.q || ''), { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => document.getElementById('sbT') && !/불러오는/.test(document.getElementById('pushSt').textContent + '') || document.getElementById('memLb').textContent.length > 3); await p.waitForTimeout(900);
    p.st = () => p.evaluate(() => { const v = i => !document.getElementById(i).hidden, t = i => document.getElementById(i).textContent; return { top: t('sbT'), top2: t('memLb'), det: t('pushSt'), on: v('pushOn'), off: v('pushOff'), carry: v('invCarry'), paste: v('invPaste'), msg: t('invCarryMsg'), mem: t('memMsg'), pm: t('pushMsg'), tok: localStorage.getItem('jdj_beta_tok'), asked: window._asked || 0, w: document.documentElement.scrollWidth }; });
    p.hit = async id => { await p.evaluate(i => document.getElementById(i).click(), id); await p.waitForTimeout(700); return p.st(); };
    p.put = async v => { await p.evaluate(x => { document.getElementById('invIn').value = x; }, v); return p.hit('invOk'); };
    return p;
  };
  const ON = s => s.top === '맞춤 소식: 받는 중' && s.top2 === s.top && /^휴대폰 알림: 받는 중/.test(s.det) && s.off && !s.on, NOT = s => s.top !== '맞춤 소식: 받는 중' && s.top2 === s.top && !/^휴대폰 알림: 받는 중/.test(s.det) && !s.off;
  let p, s;
  p = await open({ closed: 1 }); s = await p.hit('subOn'); check('초대 없는 사파리: 준비 중이라고 보임', NOT(s) && /준비 중/.test(s.top) && !p.posts.some(x => x.action === 'pushSub'), s);
  p = await open({ closed: 1, q: '?beta=' + TOK, none: 1 }); s = await p.hit('subOn'); check('초대 사파리(알림 기능 없음): 홈 화면에 추가하라고 보임', NOT(s) && /홈 화면/.test(s.top) && /홈 화면/.test(s.det) && s.carry && !s.on, s); check('초대 번호는 주소에서 지워짐', !/beta=/.test(p.url()));
  p = await open({ sa: 1, tok: TOK, none: 1 }); s = await p.hit('subOn'); check('오래된 아이폰 홈 화면 앱: 받을 수 없다고 보임', NOT(s) && /안 됨/.test(s.top) && /16\.4/.test(s.det) && !s.on, s);
  p = await open({ closed: 1, sa: 1 }); s = await p.st(); check('홈 화면 앱(초대 없음): 넣는 칸 보임', s.paste && !s.carry, s);
  s = await p.put('hello'); check('틀린 모양 거절', /모양/.test(s.msg) && !s.tok, s); s = await p.put('z'.repeat(22)); check('없는 번호 거절·저장 안 함', /쓸 수 없는/.test(s.msg) && !s.tok, s);
  s = await p.put('https://x/assistant/?beta=' + TOK); check('맞는 링크: 저장·다음 안내·허용 창은 아직 안 물음', s.tok === TOK && /맞춤 소식 받기/.test(s.msg) && s.asked === 0 && !s.paste && NOT(s), s);
  s = await p.hit('subOn'); const sent = p.posts.filter(x => x.action === 'pushSub').pop(); check('누르고 허용한 바로 뒤: 위·아래 모두 받는 중', ON(s) && s.asked >= 1, s); check('서버에 Apple 주소·열쇠·아침 켬으로 신청', sent && /^https:\/\/web\.push\.apple\.com\//.test(sent.e) && sent.m === 1 && sent.pv === 1 && !!sent.k, sent);
  s = await p.hit('pushOff'); check('끈 바로 뒤: 위·아래 모두 꺼짐', NOT(s) && /꺼짐/.test(s.top), s); s = await p.hit('pushOn'); check('다시 켠 바로 뒤: 모두 받는 중', ON(s), s);
  await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1500); s = await p.st(); check('다시 열어도 받는 중', ON(s), s); s = await p.hit('subOff'); check('맞춤 소식 끄면 꺼져 있어요', /꺼져 있어요/.test(s.top) && NOT(s), s); check('화면 오류 없음', !p.errs.length, p.errs);
  p = await open({ sa: 1, tok: TOK, perm: 'denied' }); s = await p.hit('subOn'); check('허용 거부: 꺼짐·막힘 안내', NOT(s) && /꺼짐/.test(s.top) && /막혀/.test(s.det), s);
  p = await open({ sa: 1, tok: TOK, srv: 'fail' }); s = await p.hit('subOn'); check('서버 신청 실패: 받는 중이라고 하지 않음', NOT(s) && /꺼짐/.test(s.top) && /잠시 안 됐어요/.test(s.mem) && s.on, s);
  p = await open({ sa: 1, tok: TOK, srv: 'nokey' }); s = await p.hit('subOn'); check('서버가 열쇠를 못 받음: 받는 중이라고 하지 않음', NOT(s), s);
  p = await open({ sa: 1, tok: TOK, nokeys: 1 }); s = await p.hit('subOn'); check('기기 열쇠 없음: 받는 중이라고 하지 않음', NOT(s), s);
  p = await open({ closed: 1, sa: 1, beta: 'off' }); s = await p.put(TOK); check('초대가 닫혀 있으면 저장 안 함', /닫혀/.test(s.msg) && !s.tok, s);
  p = await open({ ua: AND, tok: TOK }); s = await p.hit('subOn'); check('안드로이드 초대: 그대로 받는 중 · 아이폰 안내 없음', ON(s) && !s.carry && !s.paste, s); check('가로 넘침 없음', s.w === 390, s.w);
  p = await open({ ua: AND, tok: TOK, none: 1 }); s = await p.hit('subOn'); check('알림이 안 되는 앱 속 브라우저: 안 된다고 보임', NOT(s) && /안 됨/.test(s.top), s);
  /* 전체 공개(대표 12/29 10:28): 초대 없이 누구나 — 안내·동의 글이 켜기 전에 보이고, 한 번 누르면 끝 */
  const SBU = 'Mozilla/5.0 (Linux; Android 16; SAMSUNG SM-S938N) AppleWebKit/537.36 SamsungBrowser/31.0 Chrome/140.0 Mobile Safari/537.36', FF = 'Mozilla/5.0 (Android 16; Mobile; rv:150.0) Gecko/150.0 Firefox/150.0';
  for (const [n, o] of [['아이폰 홈 화면 앱', { sa: 1 }], ['안드로이드 크롬', { ua: AND }], ['삼성 인터넷', { ua: SBU }], ['파이어폭스', { ua: FF }]]) { p = await open(o); const c0 = await p.evaluate(() => { const e = document.getElementById('pcons1'); return { v: !e.hidden, t: e.textContent, h: e.querySelector('a').getAttribute('href') }; }); check(n + ': 켜기 전에 받는 항목·동의 안내', c0.v && /알림 주소·암호 키/.test(c0.t) && /동의/.test(c0.t) && c0.h === '../privacy/#asstpush', c0); s = await p.hit('subOn'); const b0 = p.posts.filter(x => x.action === 'pushSub').pop(); check(n + ': 초대 없이 한 번 눌러 받는 중', ON(s) && !s.carry && !s.paste && b0 && b0.pv === 0 && b0.m === 1 && !!b0.k, [s, b0]); }
  /* 서비스 워커가 쓸 값이 진짜 기기 저장소(IndexedDB)에 남는지 — 모의가 아니라 브라우저 저장소로 */
  p = await open({ sa: 1 }); await p.hit('subOn'); let ps = await p.evaluate(() => JDJ_ATHREAD.kvPeek('pset')), lsv = await p.evaluate(() => JSON.parse(localStorage.jdj_apush)); check('켜면 자동 이어받기 값(번호·증명값·열쇠)이 기기에 남음', ps && ps.id === lsv.id && ps.a === lsv.a && ps.a.length === 22 && !!ps.vk, ps); await p.hit('pushOff'); check('끄면 그 값도 지움', await p.evaluate(() => JDJ_ATHREAD.kvPeek('pset')) === null);
  await p.hit('pushOn'); await p.evaluate(() => { localStorage.removeItem('_sub'); return JDJ_ATHREAD.kvSet('pset', { id: 'b'.repeat(32), a: 'N'.repeat(22), vk: 'x' }); }); s = await p.hit('pushOff'); const un = p.posts.filter(x => x.action === 'pushUnsub' && x.id === 'b'.repeat(32)); check('서비스 워커가 바꿔 둔 번호도 증명과 함께 지움 요청', un.length === 1 && /^[a-f0-9]{64}$/.test(un[0].pd), un);
  /* 사람처럼 눈에 보이는 단추만 눌러서(12/28 화면 정리 뒤 휴대폰에서 ⚙ 설정이 통째로 숨어 아무도 알림을 켤 수 없던 것 — 코드로 누르던 시험은 못 잡았음) */
  for (const w of [320, 360, 412]) { p = await open({ ua: AND }); await p.setViewportSize({ width: w, height: 800 }); await p.waitForTimeout(400); let err = ''; try { await p.click('#setJump', { timeout: 4000 }); await p.waitForTimeout(900); await p.click('#subOn', { timeout: 4000 }); await p.waitForTimeout(800); } catch (e) { err = String(e.message).slice(0, 160); } s = await p.st(); check('보이는 ⚙ → [맞춤 소식 받기]만 눌러 켜짐 · 폭 ' + w, !err && ON(s) && s.w === w, [err, s]); }
  p = await open({ none: 1 }); s = await p.hit('subOn'); check('아이폰 사파리: 초대 번호 없이 홈 화면 추가만 안내', NOT(s) && !s.carry && /홈 화면/.test(s.top), s);
  { const g = await p.evaluate(() => { const e = document.getElementById('iosTip'), m = document.getElementById('memTx'); if (!document.getElementById('side').classList.contains('open')) document.getElementById('setbar').click(); const r = e.getBoundingClientRect(); return { t: e.textContent, vis: r.height > 0, first: !!(e.compareDocumentPosition(m) & 4), over: r.right > innerWidth + 1 || r.left < -1 }; });
    check('아이폰 순서 안내: 설정 맨 위 · 주소창 ≡ 안의 공유 · 웹 앱으로 열기 · 화면 폭 안', g.vis && g.first && !g.over && /≡/.test(g.t) && /화면 아래나 위/.test(g.t) && /동작 편집/.test(g.t) && !/생긴 +아이콘/.test(g.t) && /웹 앱으로 열기/.test(g.t) && /아직 켜지지 않았어요/.test(g.t), g);
    if (process.env.SHOT) { await p.evaluate(() => document.getElementById('setbar').scrollIntoView({ block: 'start' })); await p.screenshot({ path: process.env.SHOT }); } }
  { const q = await open({ closed: 1, q: '?beta=' + TOK, none: 1 }), r = await q.evaluate(() => ({ c: !document.getElementById('invCarry').hidden, t: document.getElementById('invCarry').textContent })); check('초대 안내에도 공유 버튼 두 자리 · 동작 편집 · 웹 앱으로 열기', r.c && /화면 아래나 위/.test(r.t) && /≡/.test(r.t) && /동작 편집/.test(r.t) && /웹 앱으로 열기/.test(r.t), r); }
  /* 다시 열었을 때 서버와 맞지 않는 경우(ChatGPT #953) */
  const again = async (mode, edit) => { const p = await open({ sa: 1, tok: TOK }); await p.hit('subOn'); await p.evaluate(e => { const s = Object.assign(JSON.parse(localStorage.jdj_apush), { h: '2026-01-01' }, e); localStorage.jdj_apush = JSON.stringify(s); }, edit || {}); p.p0.mode = mode; await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1800); return p; };
  for (const [n, m] of [['서버가 등록 거절', 'fail'], ['서버에 열쇠 없음', 'nokey']]) { p = await again(m); s = await p.st(); check('다시 열기 · ' + n + ': 다시 연결 필요로 보임', /다시 연결 필요/.test(s.top) && s.top2 === s.top && /다시 연결/.test(s.det) && s.on, s); p.p0.mode = 'ok'; s = await p.hit('pushOn'); check('단추 한 번으로 회복 · ' + n, ON(s), s); }
  p = await again('gone1'); s = await p.st(); check('만료된 주소: 묻지 않고 새로 연결해 받는 중', ON(s), s);
  p = await again('net'); s = await p.st(); check('통신만 끊김: 등록을 끊긴 것으로 바꾸지 않음', ON(s), s);
  p = await again('ok', { m: 0, u: 1, g: ['11680'] }); s = await p.st(); check('아침은 끄고 중요한 소식만: 구분해 보임', /아침 알림 꺼짐/.test(s.top) && /중요한 소식만/.test(s.det) && s.off && s.on, s);
  for (const m of ['off', 'net']) for (const btn of ['pushOff', 'subOff']) { p = await open({ sa: 1 }); await p.hit('subOn'); p.p0.mode = m; s = await p.hit(btn); const w = btn === 'pushOff' ? s.pm : s.mem; check('끄기 화면(' + btn + ', ' + m + '): 서버에서 지웠다고 하지 않음', /아직 지우지 못해서/.test(w) && !/주소도 지웠어요/.test(w) && !s.off, [w, s]); p.p0.mode = 'ok'; await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1500); check('다시 열면 자동으로 지움(' + btn + ', ' + m + ')', await p.evaluate(() => JDJ_APUSH.offLeft()) === 0 && p.posts.filter(x => x.action === 'pushUnsub').length >= 2); }
  /* 1/2 추가 → 허용 → 등록 중 어디서 멈췄는지 화면에 보이고, 서버에는 숫자용 두 칸만 */
  { const IO = v => IOS.replace('Version/26.1', 'Version/' + v), stp = p => p.evaluate(() => { const e = document.getElementById('iosStep'), c = i => document.getElementById('is' + i).className; return { v: !e.hidden, t: document.getElementById('isT').textContent, d: document.getElementById('isD').textContent, c: [c(1), c(2), c(3)].join(), w: document.documentElement.scrollWidth }; });
    for (const [n, o, want, c, word] of [['사파리로 열림(추가 전이나, 추가하고도 사파리로 연 사람)', { none: 1 }, 'add', 'now,,', /1단계/], ['허용을 거절', { sa: 1, perm: 'denied' }, 'deny', 'ok,now,', /2단계/], ['묻는 창을 그냥 닫음', { sa: 1, perm: 'default' }, 'perm', 'ok,now,', /2단계/], ['허용했는데 등록 실패', { sa: 1, srv: 'fail' }, 'reg', 'ok,ok,now', /3단계/], ['iOS 16.3', { none: 1, ua: IO('16.3') }, 'old', ',,', /업데이트/]]) {
      const p = await open(o), z0 = await stp(p); await p.hit('subOn'); const z = await stp(p), q = p.posts.filter(x => x.action === 'pushStep'); check('아이폰 단계 · ' + n, !z0.v && z.v && z.c === c && word.test(z.t) && z.d.length > 10 && z.w <= 390 && q.some(x => x.s === want), [z0, z, q]);
      check('단계 숫자에는 두 칸만(기기 번호·주소 없음) · ' + n, q.length > 0 && q.every(x => Object.keys(x).sort().join() === 'action,s,w' && x.w === 'ios') && new Set(q.map(x => x.s)).size === q.length, q);
      if (process.env.SHOT && want === 'add') { await p.evaluate(() => { if (!document.getElementById('side').classList.contains('open')) document.getElementById('setbar').click(); document.getElementById('setbar').scrollIntoView({ block: 'start' }); }); await p.screenshot({ path: process.env.SHOT.replace('.png', '-step.png') }); } }
    let p = await open({ sa: 1 }); await p.hit('subOn'); let z = await stp(p); check('다 켜지면 단계 칸이 사라지고 on 으로 셈', !z.v && p.posts.some(x => x.action === 'pushStep' && x.s === 'on'), z); await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1200); check('하루에 단계마다 한 번만', p.posts.filter(x => x.action === 'pushStep' && x.s === 'on').length === 1, p.posts.filter(x => x.action === 'pushStep'));
    p = await open({ ua: AND }); await p.hit('subOn'); z = await stp(p); check('안드로이드에는 아이폰 단계 칸이 없음', !z.v && p.posts.some(x => x.action === 'pushStep' && x.w === 'etc' && x.s === 'on'), z); p = await open({ none: 1 }); await p.waitForTimeout(600); check('맞춤 소식을 켜지 않은 사람은 세지 않음', !p.posts.some(x => x.action === 'pushStep')); }
  await b.close(); srv.close(); console.log(`iphone-invite: ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
