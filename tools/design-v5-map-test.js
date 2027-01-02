/* 합격 디자인 v5 3단계 — 지도 모양 시험. 실행: node tools/design-v5-map-test.js </dev/null   (화면까지: REAL=1 — 실제 공개 자료 + 브라우저)
   ① 모양 파일은 지도 화면(body.jm-full)에만, 겉모습 값만(숨기기·자리 옮기기 없음) — 핀·단추를 없애거나 가리지 않게
   ② REAL=1: 모양 파일을 뺐을 때와 넣었을 때 핀 글자(값)·종류·거래·단추 목록이 똑같음 + 폭 7가지에서 가로 넘침·지도 단추끼리 겹침·누르는 곳 44px 미만·스크립트 오류 0 */
'use strict';
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0; const check = (n, ok, i) => { if (ok) pass++; else { fail++; console.log('  실패: ' + n + (i !== undefined ? ' ' + JSON.stringify(i).slice(0, 700) : '')); } };
const css = fs.readFileSync(path.join(ROOT, 'assets/map-v5.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''), html = fs.readFileSync(path.join(ROOT, 'map/index.html'), 'utf8');
const sels = css.replace(/@media[^{]*\{/g, '').split('}').map(x => x.split('{')[0].trim()).filter(Boolean);
check('모든 규칙이 지도 화면 안에만', sels.length >= 25 && sels.every(s => s.split(/,(?![^(]*\))/).every(x => /^body\.jm-full/.test(x.trim()))), sels.filter(s => !/^body\.jm-full/.test(s)));
check('숨기기·자리 옮기기·크기 줄이기 없음(겉모습만)', !/(^|[;{\s])(display|visibility|opacity\s*:\s*0|position|top|left|right|bottom|transform|width\s*:\s*0|height|min-height|max-height|pointer-events|z-index)\s*:/.test(css.replace(/width: 36px;/, '')), (css.match(/(display|visibility|position|transform|height|z-index)\s*:[^;]*/g) || []));
check('지도 화면이 자기 스타일 뒤에 한 번만 실음', (html.match(/map-v5\.css/g) || []).length === 1 && html.indexOf('map-v5.css') > html.indexOf('</style>'));
if (process.env.REAL !== '1') { console.log(`design-v5-map: ${pass} 통과 · ${fail} 실패 (화면 비교는 REAL=1 로 따로)`); process.exit(fail ? 1 : 0); }
let PW; for (const n of ['playwright', process.env.PLAYWRIGHT_PATH, '/opt/npm-tools/node_modules/playwright']) { if (!n || PW) continue; try { PW = require(n); } catch (e) {} }
const URLS = ['map/', 'map/?kd=a&dl=j', 'map/?kd=v', 'map/?kd=bld&bty=f', 'map/?k=bld&us=h', 'map/?k=land'], WIDTHS = [360, 390, 430, 768, 1024, 1280, 1440];
(async () => {
  const E = require('./e2e/server.js'), s = await E.start(8819), b = await PW.chromium.launch(); let pins = 0, n = 0;
  const open = async (w, u, off) => {
    const c = await b.newContext({ viewport: { width: w, height: w < 760 ? 800 : 900 }, isMobile: w < 760, hasTouch: w < 760, locale: 'ko-KR', serviceWorkers: 'block' }); await c.route(x => x.hostname !== '127.0.0.1', r => r.abort()); if (off) await c.route(/map-v5\.css/, r => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
    const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await p.goto('http://127.0.0.1:8819/jangdaejang-calc/' + u); await p.waitForFunction(() => document.querySelectorAll('.leaflet-marker-icon').length > 0, null, { timeout: 25000 }).catch(() => errs.push('핀 없음'));
    let last = ''; for (let i = 0; i < 20; i++) { await p.waitForTimeout(500); const t = await p.evaluate(() => document.querySelectorAll('.leaflet-marker-icon').length + document.getElementById('map').innerText); if (t === last) break; last = t; }
    const r = await p.evaluate(() => { const v = e => { const q = e.getBoundingClientRect(), c = getComputedStyle(e); return q.width > 0 && q.height > 0 && c.visibility !== 'hidden'; }, T = q => [...document.querySelectorAll(q)].filter(v).map(e => (e.innerText || e.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim());
      const ctl = [...document.querySelectorAll('.mbar button, .mbar input, .mbar select, .mside button, .legend button, .jtab a')].filter(v), R = ctl.map(e => e.getBoundingClientRect()), nm = e => (e.id || e.className) + ' ' + (e.innerText || e.getAttribute('aria-label') || '').trim().slice(0, 14), out = [];
      if (document.documentElement.scrollWidth > innerWidth + 1) out.push('가로 넘침'); const small = [], hit = [];
      ctl.forEach((e, i) => { if (R[i].height < 43.5 || R[i].width < 43.5) small.push(nm(e) + ' ' + Math.round(R[i].width) + '×' + Math.round(R[i].height)); });
      const f = ctl.map((e, i) => [e, R[i]]).filter(x => x[0].closest('.mside,.legend')); for (let i = 0; i < f.length; i++) for (let j = i + 1; j < f.length; j++) { const a = f[i][1], c = f[j][1]; if (Math.min(a.right, c.right) - Math.max(a.left, c.left) > 2 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 2) hit.push(nm(f[i][0]) + '↔' + nm(f[j][0])); }
      return { pins: T('#map .jm-b').sort(), chips: T('#krow button, #mode button, #mode a'), ctl: ctl.map(nm), out, small, hit }; });
    if (process.env.SHOTS && !off) await p.screenshot({ path: path.join(process.env.SHOTS, `map-${w}-${URLS.indexOf(u)}.png`) }); await c.close(); return Object.assign(r, { errs });
  };
  for (const w of WIDTHS) for (const u of (w === 390 || w === 1280 ? URLS : URLS.slice(0, 1))) {
    const a = await open(w, u, true), z = await open(w, u, false); n++; pins += z.pins.length; const t = `${w}px ${u}`;
    check(t + ': 핀 글자(값)가 모양을 입히기 전과 같음', z.pins.length > 0 && JSON.stringify(a.pins) === JSON.stringify(z.pins), { 전: a.pins.length, 후: z.pins.length, 다른것: z.pins.filter(x => !a.pins.includes(x)).slice(0, 5) });
    check(t + ': 종류·거래·단추 목록이 같음', JSON.stringify([a.chips, a.ctl]) === JSON.stringify([z.chips, z.ctl]));
    check(t + ': 가로 넘침 · 화면 오류 0', !z.out.length && !z.errs.length, [z.out, z.errs]);
    const nu = z.small.filter(x => !a.small.includes(x)).concat(z.hit.filter(x => !a.hit.includes(x))); check(t + ': 새로 작아지거나 겹친 단추 0', !nu.length, nu); if (a.small.length || a.hit.length) console.log('  (원래 있던 것) ' + t, JSON.stringify([a.small, a.hit]).slice(0, 300));
  }
  /* 목록의 네 상태(1280px 왼쪽 목록): 일부러 못 받게 · 깨진 자료 · 늦게 · 조건에 맞는 것 없음 → 다시 불러오기로 되살아남 */
  const L = async (u, rule, sel, want, heal) => {
    const c = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' }); let on = true; await c.route(x => x.hostname !== '127.0.0.1', r => r.abort()); if (rule) await c.route(rule[0], r => (on ? rule[1](r) : r.continue()));
    const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await p.goto('http://127.0.0.1:8819/jangdaejang-calc/' + u); const st = () => p.evaluate(q => { const e = document.querySelector(q + ' .jst'); return e ? e.dataset.state : document.querySelectorAll(q + ' li').length ? '목록' : '빈칸'; }, sel);
    let g = ''; for (let i = 0; i < 40; i++) { await p.waitForTimeout(500); g = await st(); if (g === want) break; } const t = await p.evaluate(q => document.querySelector(q).innerText, sel); check(`목록 ${u} → ${want}`, g === want && !errs.length && (want === 'none' || !/없어요|없습니다/.test(t.replace(/없다는 뜻이 아니에요/g, ''))), [g, errs, t.slice(0, 160)]);
    if (heal) { on = false; await p.click(sel + ' .jst-re'); let h = ''; for (let i = 0; i < 40; i++) { await p.waitForTimeout(500); h = await st(); if (h === '목록') break; } check(`목록 ${u}: 다시 불러오기 → 목록`, h === '목록', h); } await c.close();
  };
  const no = r => r.fulfill({ status: 503, body: '' }), broken = r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"b":[{"x":1}],"dn":5,"c":3}' }), D = /jangdaejang-data\/data\/(pmap\/|s\d\d|bmap\/\d)/;
  await L('map/?kd=v&lat=37.5247&lng=127.0473&z=15', [/data\/pmap\/v\/\d/, no], '#mlist', 'fail', true); await L('map/?kd=v&lat=37.5247&lng=127.0473&z=15', [/data\/pmap\/v\/\d/, broken], '#mlist', 'calc', true); await L('map/?kd=v&lat=37.5247&lng=127.0473&z=15', [/data\/pmap\/v\/\d/, () => {}], '#mlist', 'load');
  await L('map/?kd=a&lat=37.5247&lng=127.0473&z=15', [D, no], '#mlist', 'fail', true); await L('map/?kd=a&lat=34.0&lng=125.2&z=15', null, '#mlist', 'none');
  await L('map/?k=bld&lat=37.5247&lng=127.0473&z=14', [/data\/bmap\/\d/, no], '#bmBody', 'fail', true); await L('map/?k=bld&lat=37.5247&lng=127.0473&z=14', [/data\/bmap\/\d/, () => {}], '#bmBody', 'load'); await L('map/?k=bld&us=h&pr=p5&ar=a1&lat=37.5247&lng=127.0473&z=15', null, '#bmBody', 'none');
  await b.close(); s.close(); console.log(`design-v5-map: ${pass} 통과 · ${fail} 실패 — 화면 ${n}가지를 입히기 전·후로 비교, 핀 ${pins}개, 자료 판 ${E.snapshot().sha}`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
