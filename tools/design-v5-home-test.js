/* 합격 디자인 v5 2단계 — 홈 화면 시험. 실행: node tools/design-v5-home-test.js </dev/null   (실제 공개 자료로 보려면 REAL=1, 화면 사진은 SHOTS=폴더)
   ① 연결 전 홈에서 갈 수 있던 모든 주소(tools/fixtures/home-links-before-v5.json)로 지금도 갈 수 있고, 눌렀을 때 그 화면 폴더가 저장소에 실제로 있음
   ② 폭 360·390·430·768·1024·1280·1440 × 글자 100·130·160% × 관심 소식 상태(등록 전·소식 있음·못 받음)마다
      가로 넘침 0 · 글자 잘림 0 · 단추끼리 겹침 0 · 누르는 곳 44px 이상 · 화면 오류(스크립트·콘솔) 0
   ③ 움직임: 빈 칸 전송 → 그 자리 안내, 지우기, 상가·건물·토지 펼침, 못 받음 → 다시 불러오기, 질문 → 내 비서
   기본은 바깥 자료 없이(CI) 저장소 파일 + 시험용 작은 자료. 브라우저가 없으면 ①의 일부만 보고 건너뜀 */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), REAL = process.env.REAL === '1', SHOTS = process.env.SHOTS || '';
let pass = 0, fail = 0;
const check = (n, ok, i) => { if (ok) pass++; else { fail++; console.log('  실패: ' + n + (i !== undefined ? ' ' + JSON.stringify(i).slice(0, 600) : '')); } };
const BEFORE = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/home-links-before-v5.json'), 'utf8')).links;
check('연결 전 주소 목록이 있음(30개 이상)', BEFORE.length >= 30, BEFORE.length);
let PW; for (const n of ['playwright', process.env.PLAYWRIGHT_PATH, '/opt/npm-tools/node_modules/playwright']) { if (!n || PW) continue; try { PW = require(n); } catch (e) {} }
if (!PW || !fs.existsSync(PW.chromium.executablePath())) { console.log('design-v5-home-test: 브라우저 없음 — 화면 확인 건너뜀'); process.exit(fail ? 1 : 0); }

const KST = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10), YMD = KST.replace(/-/g, '');
const WK = fs.readdirSync(path.join(ROOT, 'weekly')).filter(d => /^\d{4}-\d\d$/.test(d)).sort().pop();   // 저장소에 실제로 있는 마지막 주
/* 시험용 자료(실제 아님, 화면에 공개되지 않음) — 모양만 공개 자료와 같음 */
const SAMPLE = require('./fixtures/home-data-sample.js')(KST, WK), FAKE = SAMPLE.docs, YDAY = new Date(Date.parse(KST) - 864e5).toISOString().slice(0, 10);
const AREA0 = Object.assign({}, FAKE['brief/11710.json'], { ntr: 0, nhi: 0, trades: [] }), M0 = Object.assign({}, FAKE['brief/market.json'], { kr: SAMPLE.zero(), rise: [] }), T0 = Object.assign({}, FAKE['today/index.json'], { by: { all: SAMPLE.zero(true) } }), Q0 = FAKE['brief/qa.json'];
const on = (j, d, h) => Object.assign({}, j, { date: d }, j.at ? { at: d + 'T' + (h || '00:05') + '+09:00' } : {});   // 날짜를 바꿀 때는 만든 시각도 함께
const MT = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', webmanifest: 'application/manifest+json' };
const MODE = { brief: 'ok' };
function fakeServer() {
  return http.createServer((q, s) => {
    let p = decodeURIComponent(q.url.split('?')[0]); const d = /^\/jangdaejang-data\/data\/(.*)$/.exec(p);
    if (d) { const b = FAKE[d[1]]; if (!b) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': 'application/json;charset=utf-8' }); return s.end(JSON.stringify(b)); }
    p = p.replace(/^\/jangdaejang-calc/, ''); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); }
    s.writeHead(200, { 'Content-Type': (MT[f.split('.').pop()] || 'application/octet-stream') + ';charset=utf-8' }); fs.createReadStream(f).pipe(s);
  });
}
const AREAS = { jdj_asst: JSON.stringify({ areas: [{ g: '11710', n: '송파구', sd: '서울' }], topics: ['buy'], apts: [], allApts: true }), jdj_asst_plan: JSON.stringify([0, 1, 7].map((n, i) => ({ id: 'p' + i, d: new Date(Date.parse(KST) + n * 864e5).toISOString().slice(0, 10), k: ['contract', 'jeonse', 'contract'][i], g: '11710', n: '송파구', t: ['아파트 매매 계약하는 날', '지금 사는 집 전세 만기', '이사 갈 집 잔금 치르는 날'][i], done: [] }))),
  jdj_asst_thread: JSON.stringify({ v: 1, log: [{ who: 'me', t: '전세 만기 전에 무엇부터 확인해야 하는지 차례대로 알려 줘', at: Date.now() - 864e5 }] }) };
const STATES = [['등록 전', {}, false, /아직 등록한 관심 부동산이 없어요/], ['소식 있음', AREAS, false, /비서톡 모두 보기|내 일정/], ['못 받음', AREAS, true, /맞춤 소식을 불러오지 못했어요/]];
const WIDTHS = (process.env.WIDTHS || '360,390,430,768,1024,1280,1440').split(',').map(Number), SCALES = [1, 1.3, 1.6];

/* 화면 안에서 재기 */
const MEASURE = () => {
  const W = document.documentElement.clientWidth, out = [], z = parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
  const vis = e => { if (e.checkVisibility && !e.checkVisibility({ contentVisibilityAuto: true })) return false; const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && r.right > 0; };
  const nm = e => (e.id ? '#' + e.id : e.tagName.toLowerCase() + '.' + String(e.className && e.className.baseVal === undefined ? e.className : '').split(' ')[0]) + ' ' + (e.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 24);
  const roots = [...document.querySelectorAll('#home2, header.top, .jtab')];
  if (document.documentElement.scrollWidth > Math.ceil(innerWidth / 1) + 1) out.push('가로 넘침 ' + document.documentElement.scrollWidth + '/' + innerWidth);
  for (const root of roots) {
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      const e = n.parentElement; if (!n.textContent.trim() || !e || !vis(e) || e.closest('[aria-hidden="true"],.jsh-btn span')) continue;
      const g = document.createRange(); g.selectNodeContents(n); const rs = [...g.getClientRects()].filter(r => r.width > 0); if (!rs.length) continue;
      const R = Math.max(...rs.map(r => r.right)), L = Math.min(...rs.map(r => r.left)), B = Math.max(...rs.map(r => r.bottom)), T = Math.min(...rs.map(r => r.top));
      if (R > innerWidth + 1 || L < -1) out.push('글자가 화면 밖 ' + nm(e));
      if (e.closest('label,.jt-b')) continue;   // 읽기 전용 글 · 그림 모서리에 걸친 안 읽은 수
      const box = e.closest('.h2-item,.jst,.jst-re,.h2-card,.h2-cont,.h2-ask,.h2-int,.h2-go nav>a,.h2-strat nav>*,.h2-kind nav>a,.h2-nr>a,.h2-dg>div,.h2-ts,.h2-ex button,.h2-b1,.h2-b2,.h2-dmore,.h2-talk,.h2-send,.jtab a');
      if (box) { const b = box.getBoundingClientRect(); if (R > b.right + 1 || L < b.left - 1 || B > b.bottom + 2 || T < b.top - 2) out.push('글자가 칸 밖 ' + nm(e) + ' ⊄ ' + nm(box)); }
      for (let x = e; x && x !== document.body; x = x.parentElement) { const o = getComputedStyle(x); if (/hidden|clip/.test(o.overflowX) && x.scrollWidth > x.clientWidth + 1 && x.clientWidth > 2) { out.push('글자 잘림 ' + nm(x)); break; } }
      if (/^[\d,.]{4,}$/.test(n.textContent.trim()) && new Set(rs.map(r => Math.round(r.top))).size > 1) out.push('숫자가 두 줄로 쪼개짐 ' + nm(e));
    }
  }
  const taps = [...document.querySelectorAll('#home2 a[href], #home2 button, #home2 summary, #home2 input, .jtab a, header.top a, header.top button')].filter(vis);
  const rects = taps.map(e => ({ e, r: e.getBoundingClientRect() }));
  for (const { e, r } of rects) {
    const inText = e.matches('.h2-ainote a'), card = e.matches('a.h2-head');   // 문장 속 링크는 빼고, 소식 카드는 카드 전체가 눌림(::before)
    const b = card ? e.closest('.h2-item').getBoundingClientRect() : r;
    if (!inText && !e.closest('.bizinfo') && (b.height < 43.5 || (b.width < 43.5 && !e.closest('.h2-ln,.h2-fb')))) out.push('누르는 곳이 작음 ' + nm(e) + ' ' + Math.round(b.width) + '×' + Math.round(b.height));
  }
  const main = rects.filter(x => x.e.closest('#home2') && !x.e.matches('a.h2-head'));
  for (let i = 0; i < main.length; i++) for (let j = i + 1; j < main.length; j++) { const a = main[i].r, b = main[j].r; if (main[i].e.contains(main[j].e) || main[j].e.contains(main[i].e)) continue;
    if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) out.push('겹침 ' + nm(main[i].e) + ' ↔ ' + nm(main[j].e)); }
  return { out: [...new Set(out)], taps: taps.length };
};
const SCALE = S => { document.querySelectorAll('body, body *').forEach(e => { if (e.__f === undefined) e.__f = parseFloat(getComputedStyle(e).fontSize) || 0; }); document.querySelectorAll('body, body *').forEach(e => { if (e.__f) e.style.setProperty('font-size', e.__f * S + 'px'); }); };

(async () => {
  let base, stop = () => {};
  if (REAL) { const E = require('./e2e/server.js'), s = await E.start(8817); base = 'http://127.0.0.1:8817/jangdaejang-calc/'; stop = () => s.close(); console.log('실제 공개 자료 판 ' + E.snapshot().sha); }
  else { const s = fakeServer(); await new Promise(r => s.listen(0, '127.0.0.1', r)); base = 'http://127.0.0.1:' + s.address().port + '/jangdaejang-calc/'; stop = () => s.close(); }
  const b = await PW.chromium.launch(); let cases = 0, taps = 0;
  const open = async (w, seed, cut) => {
    const c = await b.newContext({ viewport: { width: w, height: w < 760 ? 800 : 900 }, locale: 'ko-KR', isMobile: w < 760, hasTouch: w < 760, serviceWorkers: 'block' });
    await c.route(u => u.hostname !== '127.0.0.1', r => r.abort());
    if (cut) await c.route(/data\/brief\/index\.json/, r => (c.__cut === false ? r.continue() : r.fulfill({ status: 503, body: '' })));
    await c.addInitScript(s => { try { if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); for (const k in s) localStorage.setItem(k, s[k]); } } catch (e) {} }, seed);
    const p = await c.newPage(); p.errs = [];
    p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) p.errs.push(m.text()); });
    p.on('response', r => { if (r.status() === 404 && r.url().includes('/jangdaejang-calc/')) p.errs.push('없는 파일 ' + r.url()); });
    await p.goto(base, { waitUntil: 'load' });
    await p.waitForFunction(() => { const t = document.getElementById('h2Today'); return t && !document.querySelector('#home2 .jst-load'); }, null, { timeout: REAL ? 30000 : 8000 }).catch(() => p.errs.push('소식 칸이 채워지지 않음'));
    await p.waitForTimeout(250); return p;
  };
  for (const w of WIDTHS) for (const [name, seed, cut, want] of STATES) {
    const p = await open(w, seed, cut);
    const txt = await p.innerText('.h2-int'); check(`${w}px ${name}: 상태 안내`, want.test(txt), txt.slice(0, 200));
    if (REAL) check(`${w}px ${name}: 실제 자료 숫자가 보임`, await p.evaluate(() => !document.getElementById('h2Dash').hidden && /\d/.test(document.getElementById('h2NB').innerText) && !/NaN|undefined/.test(document.getElementById('home2').innerText)));
    await p.evaluate(() => { document.getElementById('h2Nr').click(); document.getElementById('h2Q').value = '송파구 아파트 시세 알려 줘'; document.getElementById('h2Clr').hidden = false; });
    for (const S of SCALES) {
      await p.evaluate(SCALE, S); await p.waitForTimeout(60);
      const r = await p.evaluate(MEASURE); cases++; taps += r.taps; check(`${w}px 글자 ${Math.round(S * 100)}% ${name}`, !r.out.length, r.out);
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `home-${w}-${Math.round(S * 100)}-${STATES.findIndex(x => x[0] === name)}.png`), fullPage: true });
    }
    check(`${w}px ${name}: 화면 오류 0`, !p.errs.length, p.errs); await p.context().close();
  }
  /* ① 주소 */
  const p = await open(390, {}, false);
  const now = await p.evaluate(() => [...document.querySelectorAll('#home2 a[href], .jtab a[href], header.top a[href]')].map(a => a.getAttribute('href').replace(/^\/jangdaejang-calc\//, '/')));
  const norm = h => h.replace(/^\.\//, '/').replace(/^(\/weekly\/)\d{4}-\d\d\/$/, '$1'),   // 주간: 자료를 받으면 그 주 화면으로(연결 전과 같은 규칙)
    lost = BEFORE.filter(x => !now.map(norm).includes(norm(x[1]))); check(`연결 전 주소 ${BEFORE.length}개가 모두 같은 곳으로`, !lost.length, lost);
  const gone = [...new Set(now)].filter(h => /^\//.test(h)).filter(h => { const d = path.join(ROOT, h.replace(/[?#].*$/, '')); return !fs.existsSync(path.join(d, 'index.html')); }).filter(h => !(/^\/villa\//.test(h) && !fs.existsSync(path.join(ROOT, 'villa'))));
  check('홈의 모든 주소가 저장소에 실제로 있는 화면', !gone.length, gone);
  const anchor = now.filter(h => /^\/.*#\w/.test(h)).filter(h => { const [a, k] = h.split('#'); return !fs.readFileSync(path.join(ROOT, a.replace(/\?.*/, ''), 'index.html'), 'utf8').includes(`id="${k}"`); }); check('#자리 주소는 그 화면에 그 자리가 있음', !anchor.length, anchor);
  /* ③ 움직임 */
  await p.click('.h2-send'); check('빈 칸 전송: 그 자리에서 안내, 화면 이동 없음', /적어 주세요/.test(await p.innerText('#h2Err')) && await p.evaluate(() => document.activeElement.id === 'h2Q' && document.getElementById('h2Q').getAttribute('aria-invalid') === 'true') && p.url() === base);
  const y0 = await p.evaluate(() => Math.round(document.querySelector('.h2-send').getBoundingClientRect().left));
  await p.fill('#h2Q', '잠실'); check('글을 적으면 안내가 사라지고 지우기 단추가 나옴 · 전송 단추 자리는 그대로', await p.evaluate(y => document.getElementById('h2Err').hidden && !document.getElementById('h2Clr').hidden && Math.round(document.querySelector('.h2-send').getBoundingClientRect().left) === y, y0));
  await p.click('#h2Clr'); check('지우기', await p.evaluate(() => document.getElementById('h2Q').value === '' && document.getElementById('h2Clr').hidden && document.activeElement.id === 'h2Q'));
  await p.click('#h2Nr'); check('상가·건물·토지: 눌러서 셋 중 고르기', await p.evaluate(() => document.getElementById('h2Nr').getAttribute('aria-expanded') === 'true' && [...document.querySelectorAll('#h2NrP a')].map(a => a.textContent).join() === '상가,건물,토지'));
  await p.fill('#h2Q', '전세 만기 준비'); await Promise.all([p.waitForURL(/\/assistant\//, { timeout: 15000 }).catch(() => {}), p.press('#h2Q', 'Enter')]); check('질문 → 내 비서로(질문 글은 주소에 남기지 않음)', /\/assistant\//.test(p.url()) && !/[?&]q=/.test(p.url()), p.url());
  await p.context().close();
  const e = await open(390, AREAS, true); e.context().__cut = false; await e.click('#h2Today .jst-re');
  await e.waitForFunction(() => !/불러오지 못했어요/.test(document.querySelector('.h2-int').innerText) && !document.querySelector('#h2Today .jst-re, #h2Today .jst-load'), null, { timeout: 15000 }).catch(() => {});
  check('못 받음 → 다시 불러오기 → 소식', /송파구/.test(await e.innerText('#h2Today')), (await e.innerText('#h2Today')).slice(0, 200)); await e.context().close();
  /* 네 상태: '새 소식이 없어요'는 필요한 자료를 모두 오늘 것으로 받고 계산도 끝났을 때만(ChatGPT #1078 반례 2건 + 나머지 경우) */
  if (!REAL) {
    const Y = new Date(Date.parse(KST) - 864e5).toISOString().slice(0, 10), ok = { A: AREA0, M: M0, Q: Q0 }, X = {};
    const one = { jdj_asst: AREAS.jdj_asst };
    for (const real of [false, true]) for (const [n, ch, want] of [   // real=false: 비서가 낸 소식이 하나도 없는 날 · true: 비서가 낸 소식 그대로
      ['모두 오늘 것 · 0건', {}, 'none'], ['지역 자료가 어제 것', { A: on(AREA0, Y) }, 'fail'], ['지역 파일 못 받음', { A: null }, 'fail'], ['지역 수집 실패', { A: Object.assign({}, AREA0, { win: { t: { none: true, st: 'fail', to: Y } } }) }, 'fail'],
      ['지역 확인 지연', { A: Object.assign({}, AREA0, { win: { t: { none: true, st: 'none', to: Y } } }) }, 'fail'], ['전국 자료 못 받음', { M: null }, 'fail'], ['전국 자료가 어제 것', { M: on(M0, Y) }, 'fail'], ['품질 기록 못 받음', { Q: null }, 'fail'], ['품질 기록이 어제 것', { Q: on(Q0, Y) }, 'fail'], ['목록 못 받음', { I: null }, 'fail'], ['목록 모양이 다름', { I: { areas: 'bad' } }, 'fail'], ['목록이 {}', { I: {} }, 'fail'], ['계산이 멈춤', { boom: 1 }, 'calc'], ['계산 파일이 없음', { boom: 2 }, 'calc']]) {
      const v = Object.assign({}, ok, ch), c = await b.newContext({ viewport: { width: 390, height: 800 }, serviceWorkers: 'block' }); await c.route(u => u.hostname !== '127.0.0.1', r => r.abort());
      const js = j => r => j ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(j) }) : r.fulfill({ status: 503, body: '' });
      await c.route(/data\/brief\/11710\.json/, js(v.A)); await c.route(/data\/brief\/market\.json/, js(v.M)); await c.route(/data\/brief\/qa\.json/, js(v.Q)); if (v.I !== undefined) await c.route(/data\/brief\/index\.json/, js(v.I));
      if (!v.boom && !real) v.boom = 3; if (v.boom) await c.route(/assets\/assistant-core\.js/, async r => { const t = await (await r.fetch()).text(); return r.fulfill({ status: 200, contentType: 'text/javascript', body: t + (v.boom === 1 ? ';JDJ_ASSIST.proactive=function(){throw Error("시험")}' : v.boom === 3 ? ';JDJ_ASSIST.proactive=function(){return []}' : ';delete JDJ_ASSIST.proactive') }); });
      await c.addInitScript(s => { for (const k in s) localStorage.setItem(k, s[k]); }, one); const p = await c.newPage(); await p.goto(base); await p.waitForFunction(() => document.getElementById('h2Today') && !document.querySelector('#h2Today .jst-load'), null, { timeout: 8000 }).catch(() => {});
      const g = await p.evaluate(() => { const e = document.querySelector('#h2Today > .jst'); return { k: e ? e.dataset.state : '카드', t: document.getElementById('h2Today').innerText, re: !!document.querySelector('#h2Today .jst-re') }; }); X[n] = g.k;
      if (real && want !== 'calc') check(`상태(비서 소식 그대로) — ${n}: 못 받았으면 밝히고 다시 불러오기, '없어요'라고 하지 않음`, want === 'none' ? !g.re : g.re && !/새 소식이 없어요/.test(g.t) && /못|아니에요/.test(g.t), g);
      else check(`상태 — ${n}: ${want}`, g.k === want && (want === 'none') === /새 소식이 없어요/.test(g.t) && (want === 'none' || g.re), g);
      await c.close();
    }
    /* 집값 소식: 시각(새벽 1시·낮 1시) × 두 파일의 날짜(오늘·어제·없음) × 0건 — '오늘 거래 없음'은 0건인 파일의 날짜가 오늘일 때만 */
    for (const h of [1, 13]) for (const dt of ['오늘', '어제', '없음']) for (const dm of ['오늘', '어제', '없음']) {
      const D = { 오늘: KST, 어제: Y }, c = await b.newContext({ viewport: { width: 390, height: 800 }, serviceWorkers: 'block' }), js = j => r => j ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(j) }) : r.fulfill({ status: 503, body: '' }); await c.route(u => u.hostname !== '127.0.0.1', r => r.abort());
      await c.route(/data\/brief\/market\.json/, js(D[dm] && on(M0, D[dm]))); await c.route(/data\/today\/index\.json/, js(D[dt] && on(T0, D[dt])));
      const p = await c.newPage(); await p.clock.setFixedTime(new Date(Date.parse(KST + 'T00:00:00+09:00') + h * 36e5)); await p.goto(base); await p.waitForFunction(() => !document.querySelector('#h2NB .jst-load'), null, { timeout: 8000 }).catch(() => {});
      const g = await p.evaluate(() => { const e = document.querySelector('#h2NB .jst'); return [e && e.dataset.state, !!document.querySelector('#h2NB .jst-re')]; }), want = dt === '오늘' ? 'none' : 'fail'; check(`집값 소식 ${h}시 · 거래 파일 ${dt} · 브리핑 ${dm} → ${want}`, g[0] === want && g[1] === (want === 'fail'), g); await c.close();
    }
    /* 받았지만 모양이 틀리거나 서로 맞지 않는 자료(항목 전체는 tools/home-data-test.js 가 훑음) — 화면에는 숫자도 '없어요'도 아니고 못 받음 + 다시 불러오기(ChatGPT #1078) */
    const A3 = SAMPLE.block(true), Z = SAMPLE.zero(true);
    for (const [n, all, kr] of [['all 이 {}', {}, M0.kr], ['n 이 null', Object.assign({}, A3, { n: null }), M0.kr], ['n 이 -1', Object.assign({}, Z, { n: -1 }), { n: -1 }], ['0건인데 신고가 1', Object.assign({}, Z, { nhi: 1 }), M0.kr], ['0건인데 하락 1', Object.assign({}, Z, { ndrop: 1 }), M0.kr], ['0건인데 새 거래 줄이 있음', Object.assign({}, Z, { new: A3.new }), M0.kr],
      ['1건인데 신고가 2', Object.assign({}, A3, { n: 1, nhi: 2 }), M0.kr], ['브리핑 신고가가 null', Z && {}, Object.assign({}, SAMPLE.block(), { nhi: null })], ['브리핑 하락이 글자', {}, Object.assign({}, SAMPLE.block(), { ndrop: '' })]]) {
      const c = await b.newContext({ viewport: { width: 390, height: 800 }, serviceWorkers: 'block' }), js = j => r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(j) }); await c.route(u => u.hostname !== '127.0.0.1', r => r.abort());
      await c.route(/data\/brief\/market\.json/, js(Object.assign({}, M0, { kr }))); await c.route(/data\/today\/index\.json/, js(Object.assign({}, T0, { by: { all } }))); const p = await c.newPage(); await p.goto(base); await p.waitForFunction(() => !document.querySelector('#h2NB .jst-load'), null, { timeout: 8000 }).catch(() => {});
      const g = await p.evaluate(() => { const e = document.querySelector('#h2NB .jst'); return [e && e.dataset.state, !!document.querySelector('#h2NB .jst-re'), document.getElementById('h2NB').innerText]; }); check(`집값 소식 잘못된 자료(${n}) → 못 받음`, g[0] === 'fail' && g[1] && !/\d+건|-\d|NaN|신고된 거래가 없어요/.test(g[2]), g); await c.close(); }
    /* 틀린 신고가 줄: 건수는 보이고 그 줄만 안 보임 — 잘못된 지역 링크·NaN%·1,000만 0 */
    for (const [n, o, want] of [['바른 줄', {}, 1], ['상승률이 글자', { up: 'no' }, 0], ['지역 코드가 XX', { g: 'XX' }, 0], ['금액이 목록', { p: [1000] }, 0], ['금액이 이전 최고보다 낮음', { p: 90000 }, 0]]) { const c = await b.newContext({ viewport: { width: 390, height: 800 }, serviceWorkers: 'block' }); await c.route(u => u.hostname !== '127.0.0.1', r => r.abort()); await c.route(/data\/today\/index\.json/, r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(Object.assign({}, T0, { by: { all: Object.assign({}, A3, { hi: [Object.assign({}, A3.hi[0], o)] }) } })) }));
      const p = await c.newPage(); await p.goto(base); await p.waitForFunction(() => !document.querySelector('#h2NB .jst-load'), null, { timeout: 8000 }).catch(() => {}); const g = await p.evaluate(() => [document.querySelectorAll('#h2NB .h2-top').length, document.getElementById('h2NB').innerText]); check(`집값 소식 신고가 줄(${n}) → ${want}줄, 건수는 그대로`, g[0] === want && /3/.test(g[1]) && !/NaN|Infinity/.test(g[1]), g); await c.close(); }
    /* 나머지 칸: 모은 자료 · 주간 · 집값 소식을 못 받으면 숨기거나 없음이라 하지 않고 못 불러옴 + 다시 불러오기 */
    const c = await b.newContext({ viewport: { width: 390, height: 800 }, serviceWorkers: 'block' }); let cut = true; await c.route(u => u.hostname !== '127.0.0.1', r => r.abort()); await c.route(/jangdaejang-data\//, r => cut ? r.fulfill({ status: 503, body: '' }) : r.continue());
    const p = await c.newPage(); await p.goto(base); await p.waitForFunction(() => !document.querySelector('#home2 .jst-load'), null, { timeout: 8000 }).catch(() => {});
    const q = ['#h2Dash', '#h2Wk', '#h2News', '#h2Today'], st = () => p.evaluate(q => q.map(x => [...document.querySelectorAll(x + ' .jst')].map(e => e.dataset.state).join('+')), q), s0 = await st(); check('자료를 하나도 못 받으면 네 칸 모두 못 불러옴', s0.slice(0, 3).every(x => x === 'fail') && /fail/.test(s0[3]), s0);
    cut = false; for (const x of q.slice(0, 3)) { await p.click(x + ' .jst-re'); await p.waitForTimeout(500); } const s1 = await st(); check('다시 불러오기를 누르면 그 칸이 채워짐', s1.slice(0, 3).every(x => !x), s1); await c.close();
  }
  await b.close(); stop();
  console.log(`design-v5-home: ${pass} 통과 · ${fail} 실패 — 폭 ${WIDTHS.length} × 글자 ${SCALES.length} × 상태 ${STATES.length} = ${cases}가지, 누르는 곳 ${taps}번 잼, 연결 전 주소 ${BEFORE.length}개${REAL ? ' · 실제 공개 자료' : ''}`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
