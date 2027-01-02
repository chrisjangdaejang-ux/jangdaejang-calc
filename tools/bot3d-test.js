/* 내 비서 3D 캐릭터 시험(대표 12/11 15:02·15:11·15:14·15:15) — node tools/bot3d-test.js </dev/null
   ① 파일·코드: three.js r128 사이트 안 포함(외부 CDN 없음) · 실시간 3D 기본 꺼짐 · 정지 그림 14장 · 브랜드 자산 42장+영상 · 그림자 맵 끔·30장 상한·배율 상한·dispose
   ② 조건(node): 동작 줄이기·움직임 끄기·데이터 절약·끔 스위치·WebGL 없음 → 정지 그림
   ③ 화면(Playwright 412×915 휴대폰·1280×900 PC — 없으면 건너뜀):
      기본 = 정지 그림(three.js 안 받음)·표정 따라감·대화 시작하면 정리 · 어두운 화면 그림 · 대화 속 카드·표·지도 안 가림 · 흰/검은 바탕 대비 3:1 이상
      실시간 3D 켬(이 기기 jdj_bot3d=on) = 화면 다 그린 뒤 1초 넘어서만 three.js · 30장 상한 · 배율 ≤2 · 화면 밖·백그라운드 멈춤 · 대화 시작하면 dispose
      켬이어도 동작 줄이기·WebGL 없음·데이터 절약 → 정지 그림(three.js 안 받음) */
'use strict';
require('./verdict.js');   // 못 받음·브라우저 없음을 통과로 세지 않음
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.join(__dirname, '..'), read = p => fs.readFileSync(path.join(ROOT, p), 'utf8'), ex = p => fs.existsSync(path.join(ROOT, p));
let pass = 0, fail = 0;
const check = (n, c, x) => { if (c) pass++; else { fail++; console.log('  실패: ' + n + (x !== undefined ? ' ' + JSON.stringify(x).slice(0, 300) : '')); } };
const STATES = ['idle', 'listen', 'voice', 'think', 'happy', 'alert', 'serious'];

/* ---------- ① 파일·코드 ---------- */
const M = read('assets/bot3d-mount.js'), B = read('assets/bot3d.js'), H = read('assistant/index.html');
const three = ex('assets/vendor/three/three.min.js') ? read('assets/vendor/three/three.min.js') : '';
check('three.js r128 사이트 안 포함 + MIT 라이선스', /REVISION\s*=\s*"128"|"128"/.test(three.slice(0, 4000) + (three.match(/REVISION="?\d+"?/) || [''])[0]) && ex('assets/vendor/three/LICENSE'));
check('외부 CDN 의존 없음(mount·3D·화면)', !/https?:\/\//.test(M.replace(/\/\*[\s\S]*?\*\//g, '')) && !/https?:\/\//.test(B.replace(/\/\*[\s\S]*?\*\//g, '')) && !/(cdn|unpkg|jsdelivr)[^"']*three/i.test(H));
check('실시간 3D 기본 꺼짐(CFG.live false — 성능 기준 통과 뒤에만 켬)', /var CFG = \{ live: false,/.test(M));
check('그림자 맵 끔 · 30장 상한 · 배율 상한(기본 2, 저사양 1.5)', /shadowMap\.enabled = false/.test(B) && !/castShadow = true/.test(B) && /maxFps: 30/.test(M) && /dpr: 2, dprLow: 1\.5/.test(M) && /Math\.min\(root\.devicePixelRatio \|\| 1, opts\.dpr \|\| 2\)/.test(B));
check('dispose: 그림·재질·WebGL 문맥 정리 + 이벤트 해제', /geometry\.dispose\(\)/.test(B) && /m\.dispose\(\)/.test(B) && /renderer\.dispose\(\)/.test(B) && /forceContextLoss/.test(B) && /removeEventListener/.test(B));
check('지연 로드: load 뒤 + requestIdleCallback · 화면 밖(IntersectionObserver)·백그라운드(visibilitychange) 멈춤', /addEventListener\('load', after/.test(M) && /requestIdleCallback/.test(M) && /IntersectionObserver/.test(M) && /visibilitychange/.test(M));
check('표정은 평면 캐릭터 상태(data-st)를 따라감 — 새 상태를 만들지 않음', /attributeFilter: \['class', 'data-st'\]/.test(M) && !/\.setState\('(think|happy)'/.test(M));
check('평상시 움직임 무작위 간격(같은 박자 반복 없음)·몸 움직임 가끔', /IDL\.yawAt = now \+ rnd\(/.test(B) && /IDL\.fNext = now \+ rnd\(8000, 18000\)/.test(B));
check('답변 완료 = 미소 + 끄덕임 1번(반복 점프 없음)', /if \(state === 'happy'\) \{ rx = st < 0\.7/.test(B) && !/st % 2\.4/.test(B));
const still = STATES.flatMap(s => ['light', 'dark'].map(t => `assets/bot3d/${s}-${t}.webp`));
check('정지 그림 14장(상태 7 × 밝은/어두운) WebP·각 40KB 이하', still.every(f => ex(f) && fs.statSync(path.join(ROOT, f)).size < 40e3 && fs.readFileSync(path.join(ROOT, f)).slice(8, 12).toString() === 'WEBP'), still.filter(f => !ex(f)));
const png = STATES.flatMap(s => ['light', 'dark'].flatMap(t => [1024, 512, 128].map(z => [`assets/brand/character/bot-${s}-${t}-${z}.png`, z])));
check('브랜드 자산: 투명 PNG 42장(7 × 2 × 1024·512·128) 크기 맞음', png.every(([f, z]) => { if (!ex(f)) return false; const b = fs.readFileSync(path.join(ROOT, f)); return b.readUInt32BE(16) === z && b.readUInt32BE(20) === z && b[25] === 6; }), png.filter(([f]) => !ex(f)).map(a => a[0]).slice(0, 5));
check('브랜드 자산: 루프 영상 MP4 2개 + 움직이는 WebP', ['loop-light.mp4', 'loop-dark.mp4', 'loop.webp'].every(f => ex('assets/brand/character/' + f)));
check('화면 연결: bot3d-mount.js 실음 + 평면 비서 붙인 뒤 auto', /<script src="\.\.\/assets\/bot3d-mount\.js\?v=\d+"><\/script>/.test(H) && /if \(BOTUI && window\.JDJ_BOT3D\) window\.JDJ_BOT3D\.auto\(\$\('chat'\)\)/.test(H));
check('three.js 를 화면이 직접 싣지 않음(필요할 때만 mount 가)', !/vendor\/three/.test(H));
check('원고(omApply) 그대로', /function omApply\(/.test(H));
check('서비스 워커 캐시 목록(SHELL)에 무거운 3D 파일 없음(내 비서 파일은 쓸 때 저장)', !/three\.min|bot3d/.test((/const SHELL = \[([\s\S]*?)\];/.exec(read('sw.js')) || [])[1] || ''));

/* ---------- ② 조건(node) ---------- */
function fresh(env) {
  delete require.cache[require.resolve('../assets/bot3d-mount.js')];
  const keep = {}; ['localStorage', 'matchMedia', 'navigator', 'document', 'performance'].forEach(k => { keep[k] = Object.getOwnPropertyDescriptor(globalThis, k); });
  const ls = env.ls || {};
  const def = (k, v) => Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  def('localStorage', { getItem: k => (k in ls ? ls[k] : null), setItem: (k, v) => { ls[k] = String(v); } });
  def('matchMedia', q => ({ matches: !!(env.mq && env.mq[q]) }));
  def('navigator', Object.assign({ userAgent: 'node' }, env.nav || {}));
  def('document', { createElement: () => ({ getContext: () => (env.gl === false ? null : { getExtension: () => null }) }) });
  const m = require('../assets/bot3d-mount.js');
  const r = { why: m.why(), live: m.liveOn(), low: !!m.lowSpec() };
  Object.keys(keep).forEach(k => { if (keep[k]) Object.defineProperty(globalThis, k, keep[k]); else delete globalThis[k]; });
  return r;
}
check('조건: 기본은 실시간 3D 꺼짐', fresh({}).live === false);
check('조건: 이 기기 미리 켜기(jdj_bot3d=on)', fresh({ ls: { jdj_bot3d: 'on' } }).live === true);
check('조건: 모두 정상이면 3D 가능', fresh({}).why === '');
check('조건: 동작 줄이기 → 정지 그림', fresh({ mq: { '(prefers-reduced-motion: reduce)': true } }).why === 'reduced');
check('조건: 캐릭터 움직임 끄기 → 정지 그림', fresh({ ls: { jdj_bot_motion: 'off' } }).why === 'motionoff');
check('조건: 데이터 절약·2G → 정지 그림', fresh({ nav: { connection: { saveData: true } } }).why === 'savedata' && fresh({ nav: { connection: { effectiveType: 'slow-2g' } } }).why === 'savedata');
check('조건: WebGL 없음 → 정지 그림', fresh({ gl: false }).why === 'nowebgl');
check('조건: 저사양(메모리 4GB 이하·4코어 이하) → 배율 1.5', fresh({ nav: { deviceMemory: 2 } }).low === true && fresh({ nav: { deviceMemory: 8, hardwareConcurrency: 8 } }).low === false);
console.log(`3D 캐릭터 코드·조건: ${pass}개 통과, ${fail}개 실패`);

/* ---------- ③ 화면 ---------- */
let pw = null; try { pw = require('playwright'); } catch (e) {}
if (!pw) { console.log('playwright 없음 — 화면 확인 건너뜀'); process.exit(fail ? 1 : 0); }
const TY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (!u.startsWith('/jangdaejang-calc/')) { r.writeHead(404); return r.end(); }
  let f = path.join(ROOT, u.slice(18)); if (u.endsWith('/')) f = path.join(f, 'index.html');
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
});
const sleep = ms => new Promise(ok => setTimeout(ok, ms));
const MOB = { viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true };
(async () => {
  await new Promise(ok => srv.listen(0, ok));
  const URL0 = `http://localhost:${srv.address().port}/jangdaejang-calc/assistant/`;
  const br = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  async function open(o) {
    o = o || {};
    const ctx = await br.newContext(Object.assign({}, o.pc ? { viewport: { width: 1280, height: 900 } } : MOB, o.ua ? { userAgent: o.ua } : {}, o.scheme ? { colorScheme: o.scheme } : {}, o.rm ? { reducedMotion: 'reduce' } : {}));
    await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
    const p = await ctx.newPage(), reqs = [];
    p.on('request', q => { if (/three\.min\.js/.test(q.url())) reqs.push(Date.now()); });
    if (o.ls) await p.addInitScript(ls => { Object.keys(ls).forEach(k => localStorage.setItem(k, ls[k])); }, o.ls);
    if (o.nogl) await p.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t) { return /webgl/.test(t) ? null : g.apply(this, arguments); }; });
    if (o.save) await p.addInitScript(() => { Object.defineProperty(navigator, 'connection', { value: { saveData: true, effectiveType: '4g' } }); });
    await p.addInitScript(() => { addEventListener('load', () => { window.__loadAt = Date.now(); }); });
    const pe = []; p.on('pageerror', e => pe.push(e.message));
    await p.goto(URL0, { waitUntil: 'load' });
    return { p, ctx, reqs, pe };
  }
  const info = p => p.evaluate(() => window.JDJ_BOT3D && window.JDJ_BOT3D.info());
  async function waitMode(p, m, ms) {
    const t = Date.now(); let i;
    while (Date.now() - t < (ms || 8000)) { i = await info(p); if (i && i.mode === m && (m !== 'still' || await p.evaluate(() => !!document.querySelector('.jbot-hero.b3-on .b3-img')))) return i; await sleep(150); }
    return i;
  }
  async function send(p, t) { await p.fill('#gcIn', t); await p.press('#gcIn', 'Enter'); await sleep(900); }

  /* 1) 기본: 정지 그림 */
  {
    const { p, ctx, reqs, pe } = await open();
    const i = await waitMode(p, 'still');
    const d = await p.evaluate(() => { const h = document.querySelector('.jbot-hero'), im = h && h.querySelector('.b3-img'), sv = h && h.querySelector('.bot-svg'); return { on: h && h.classList.contains('b3-on'), src: im && im.getAttribute('src'), st: h && h.getAttribute('data-st'), svgHidden: sv && getComputedStyle(sv).visibility === 'hidden', w: h && Math.round(h.getBoundingClientRect().width), first: h && h.classList.contains('b3-first') }; });
    check('기본: 첫 화면 큰 비서 = 3D 정지 그림(실시간 꺼짐)', i && i.mode === 'still' && i.why === 'live-off' && d.on && d.svgHidden, { i, d });
    check('기본: 그림이 지금 표정(data-st)과 같음', d.src && d.src.indexOf('bot3d/' + d.st + '-light.webp') >= 0, d);
    check('기본: three.js 를 받지 않음', reqs.length === 0, reqs.length);
    check('첫 방문은 조금 크게(96px)', d.first && d.w === 96, d);
    await p.focus('#gcIn'); await p.type('#gcIn', '잠실', { delay: 20 }); await sleep(300);
    const s2 = await p.evaluate(() => { const h = document.querySelector('.jbot-hero'); return { st: h.getAttribute('data-st'), src: h.querySelector('.b3-img').getAttribute('src') }; });
    check('입력 중이면 듣는 표정 그림으로', s2.st === 'listen' && /bot3d\/listen-light\.webp/.test(s2.src), s2);
    await p.press('#gcIn', 'Enter'); await sleep(900);
    const i2 = await info(p), gone = await p.evaluate(() => !document.querySelector('.jbot-hero') && !document.querySelector('.b3-img'));
    check('대화 시작하면 큰 비서·그림 정리', gone && i2.mode === 'none', i2);
    check('오류 없음', pe.length === 0, pe);
    await ctx.close();
  }
  /* 2) 두 번째 방문은 원래 크기(84px) · PC 104px · 카드·표·지도 안 가림 */
  for (const pc of [false, true]) {
    const { p, ctx } = await open({ pc, ls: { jdj_bot3d_seen: '1' } });
    await waitMode(p, 'still');
    const r = await p.evaluate(() => {
      const h = document.querySelector('.jbot-hero'), hr = h.getBoundingClientRect(), im = h.querySelector('.b3-img').getBoundingClientRect();
      const hit = [];
      document.querySelectorAll('#chat .gch-log .gb, #chat .gch-log table, #chat .gch-log .qs2, #chat .gch-log canvas:not(.b3-cv), #chat .gch-log svg:not(.bot-svg):not(.bot-face), #chat .gch-log [class*="map"], #chat .gch-log [class*="card"], #chat .gch-in').forEach(e => {
        if (h.contains(e) || e.contains(h)) return; const r = e.getBoundingClientRect(); if (!r.width || !r.height) return;
        if (r.left < im.right - 1 && r.right > im.left + 1 && r.top < im.bottom - 1 && r.bottom > im.top + 1) hit.push(e.className && e.className.baseVal != null ? e.className.baseVal : e.className);
      });
      return { w: parseFloat(getComputedStyle(h).width), hit };   // PC 는 화면 전체 확대(zoom)가 있어 CSS 크기로
    });
    check((pc ? 'PC' : '휴대폰') + ': 큰 비서 크기 ' + (pc ? 104 : 84) + 'px', r.w === (pc ? 104 : 84), r);
    check((pc ? 'PC' : '휴대폰') + ': 큰 비서가 말풍선·카드·표·지도·입력줄을 가리지 않음', r.hit.length === 0, r.hit);
    await ctx.close();
  }
  /* 3) 어두운 화면(삼성 인터넷 강제 어둡게) → 어두운 화면용 그림 */
  {
    const { p, ctx } = await open({ scheme: 'dark', ua: 'Mozilla/5.0 (Linux; Android 14; SM-S921N) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36' });
    const i = await waitMode(p, 'still'); const src = await p.evaluate(() => document.querySelector('.jbot-hero .b3-img').getAttribute('src'));
    check('어두운 화면: 어두운 화면용 그림', i.dark === true && /-dark\.webp/.test(src), { i, src });
    await ctx.close();
    const l = await open({ scheme: 'dark' }); const i2 = await waitMode(l.p, 'still');
    check('밝게 그리는 화면(기기만 다크)은 밝은 그림', i2.dark === false, i2); await l.ctx.close();
  }
  /* 4) 흰/검은 바탕 대비(캐릭터 몸 색 대비 3:1 이상) */
  {
    const { p, ctx } = await open();
    const cr = await p.evaluate(async () => {
      function L(r, g, b) { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); }
      const out = {};
      for (const [t, bg] of [['light', [255, 255, 255]], ['dark', [18, 18, 18]]]) {
        const im = new Image(); im.src = window.JDJ_BOT3D.img('idle', t === 'dark'); await im.decode();
        const c = document.createElement('canvas'); c.width = c.height = 320; const x = c.getContext('2d'); x.fillStyle = `rgb(${bg})`; x.fillRect(0, 0, 320, 320); x.drawImage(im, 0, 0);
        const d = x.getImageData(0, 0, 320, 320).data, c0 = document.createElement('canvas'); c0.width = c0.height = 320; const x0 = c0.getContext('2d'); x0.drawImage(im, 0, 0); const a = x0.getImageData(0, 0, 320, 320).data;
        const Lb = L(...bg), rs = [];
        for (let i = 0; i < d.length; i += 4 * 7) if (a[i + 3] > 240) { const l = L(d[i], d[i + 1], d[i + 2]); rs.push((Math.max(l, Lb) + 0.05) / (Math.min(l, Lb) + 0.05)); }
        rs.sort((p, q) => p - q); out[t] = +rs[Math.floor(rs.length / 2)].toFixed(2);
      }
      return out;
    });
    check('대비: 흰 바탕 밝은 그림 3:1 이상', cr.light >= 3, cr);
    check('대비: 검은 바탕 어두운 그림 3:1 이상', cr.dark >= 3, cr);
    await ctx.close();
  }
  /* 5) 실시간 3D 켬(이 기기 미리 켜기) */
  {
    const { p, ctx, reqs, pe } = await open({ ls: { jdj_bot3d: 'on', jdj_bot3d_seen: '1' } });
    const i = await waitMode(p, '3d', 12000);
    const loadAt = await p.evaluate(() => window.__loadAt);
    check('켬: 3D 로 바뀜(캔버스)', i && i.mode === '3d' && await p.evaluate(() => !!document.querySelector('.jbot-hero .b3-cv')), i);
    check('켬: three.js 는 화면을 다 그린 뒤 1초 넘어서만', reqs.length === 1 && reqs[0] - loadAt >= 1000, { d: reqs[0] - loadAt, n: reqs.length });
    const f0 = (await info(p)).stats.frames; await sleep(3000); const s1 = (await info(p)).stats;
    check('켬: 초당 30장 상한(3초 ≤ 96장)', s1.frames - f0 <= 96 && s1.frames - f0 > 10, s1.frames - f0);
    check('켬: 화면 배율 ≤ 2', s1.dpr <= 2, s1.dpr);
    console.log(`  수치: 3초 ${s1.frames - f0}장 · 한 장 평균 ${s1.avgMs}ms · 배율 ${s1.dpr} · three.js 받기+실행 ${i.loadMs}ms`);
    await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await sleep(300); const fh = (await info(p)).stats.frames; await sleep(800); const ih = await info(p);
    check('켬: 다른 앱으로 나가면 멈춤', ih.running === false && ih.stats.frames === fh, ih);
    await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await sleep(300); check('켬: 돌아오면 다시 움직임', (await info(p)).running === true);
    await p.evaluate(() => { const h = document.querySelector('.jbot-hero'); h.style.position = 'relative'; h.style.top = '3000px'; }); await sleep(500);
    check('켬: 화면 밖이면 멈춤', (await info(p)).running === false);
    await p.evaluate(() => { document.querySelector('.jbot-hero').style.top = '0'; }); await sleep(500);
    await p.evaluate(() => window.JDJ_BOT && window.JDJ_BOT.news && window.JDJ_BOT.news()); await sleep(200);
    check('켬: 표정 따라감(새 소식 → alert)', (await info(p)).state === 'alert');
    await send(p, '잠실 시세');
    const i3 = await info(p);
    check('켬: 대화 시작하면 3D 정리(dispose)', i3.mode === 'none' && i3.disposes >= 1 && await p.evaluate(() => !document.querySelector('.b3-cv')), i3);
    check('켬: 오류 없음', pe.length === 0, pe);
    await ctx.close();
  }
  /* 6) 켬이어도 정지 그림: 동작 줄이기·WebGL 없음·데이터 절약 */
  for (const [nm, o, w] of [['동작 줄이기', { rm: true }, 'reduced'], ['WebGL 없음', { nogl: true }, 'nowebgl'], ['데이터 절약', { save: true }, 'savedata']]) {
    const { p, ctx, reqs } = await open(Object.assign({ ls: { jdj_bot3d: 'on' } }, o));
    const i = await waitMode(p, 'still', 8000); await sleep(1500);
    check('켬 + ' + nm + ' → 정지 그림, three.js 안 받음', i && i.why === w && reqs.length === 0 && await p.evaluate(() => !!document.querySelector('.jbot-hero .b3-img')), { i, n: reqs.length });
    await ctx.close();
  }
  /* 7) 켬 + 움직임 끄기 설정을 바꾸면 3D → 정지 그림 */
  {
    const { p, ctx } = await open({ ls: { jdj_bot3d: 'on', jdj_bot3d_seen: '1' } });
    await waitMode(p, '3d', 12000);
    await p.evaluate(() => window.JDJ_BOT.setMotion(false)); await sleep(400);
    const i = await info(p);
    check('켬: 캐릭터 움직임 끄기 → 3D 정리하고 정지 그림', i.mode === 'still' && i.why === 'motionoff' && i.disposes >= 1, i);
    await ctx.close();
  }
  await br.close(); srv.close();
  console.log(`3D 캐릭터(코드+화면): ${pass}개 통과, ${fail}개 실패`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('시험 오류', e); process.exit(1); });
