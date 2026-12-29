/* 있던 단추·메뉴가 사라지지 않았는지 — 실행: node tools/visible-controls-test.js  (일부러 없앨 때만: node tools/visible-controls-test.js --update)
   대표 12/29 11:39 '왜 제대로 된 걸 숨겨 버리지? 오류를 잡아도 끝이 없는 게 이런 실수 때문' — 12/28 공유 단추만 숨기려다 묶음째 숨겨 휴대폰에서 ⚙ 설정·오늘 톡·검색이 사라졌는데 시험은 모두 통과했음.
   주요 화면을 휴대폰(360·412)과 PC(1280)로 띄워, 눈에 보이고 가려지지 않아 실제로 눌리는 단추·링크·입력칸 목록을 저장본(tools/visible-controls.json)과 비교. 하나라도 없어지면 실패.
   바깥 자료는 막고 띄워 날마다 바뀌는 내용에 흔들리지 않게 함(고정된 단추·메뉴만 봄) */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = process.env.VC_ROOT || path.join(__dirname, '..'), BASE = process.env.VC_BASE || path.join(__dirname, 'visible-controls.json'), UP = process.argv.includes('--update');
let PW; try { PW = require(process.env.PLAYWRIGHT_PATH || 'playwright'); } catch (e) { console.log('playwright 없음 — 건너뜀(화면 시험은 e2e 칸에서 실행)'); process.exit(0); }
const PAGES = ['', 'assistant/', 'map/', 'mine/', 'all/', 'value/', 'buy/', 'check/', 'tax/', 'jeonse/', 'chungyak/', 'login/'], WIDTHS = [360, 412, 1280];
const MT = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png' };
const srv = http.createServer((q, s) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': (MT[f.split('.').pop()] || 'application/octet-stream') + ';charset=utf-8' }); fs.createReadStream(f).pipe(s); });
/** 화면에서: 보이고(크기·투명도) 스크롤해 가운데로 옮겼을 때 다른 것에 가려지지 않는 단추·링크·입력칸 */
const collect = async () => {
  const frame = () => new Promise(r => { let d = 0; const f = () => { if (!d) { d = 1; r(); } }; requestAnimationFrame(f); setTimeout(f, 60); });
  const out = {}, name = e => e.id ? '#' + e.id : (e.getAttribute('data-pan') ? 'pan:' + e.getAttribute('data-pan') : e.tagName.toLowerCase() + ':' + String(e.getAttribute('aria-label') || e.textContent || e.placeholder || e.getAttribute('href') || '').replace(/\s+/g, ' ').replace(/\d+/g, '0').trim().slice(0, 28));
  for (const e of document.querySelectorAll('button,a[href],input,select,textarea,summary,[role=button]')) {
    if (e.id === 'toEnd' || e.id === 'jrp-tab' || e.closest('#chat .gch-log')) continue;   // 대화 내용(아침 원고·소식 단추)은 날마다 바뀜 · 화살표·의견 단추는 스크롤 위치에 따라 비켜 숨음(각각 전용 시험) — 고정된 단추·메뉴만
    const st = getComputedStyle(e), r0 = e.getBoundingClientRect();
    if (r0.width < 8 || r0.height < 8 || st.visibility !== 'visible' || +st.opacity < .1 || e.type === 'hidden') continue;
    /* 화면 이동·늦게 그려지는 칸 때문에 아직 제자리가 아니면 한 장면씩 기다려 최대 6번 다시 봄(CI 가 느릴 때 멀쩡한 링크를 '사라짐'으로 세지 않게). 계속 가려져 있으면 못 누르는 단추 */
    for (let k = 0; k < 6; k++) {
      e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }); if (k) await frame();
      const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      if (t && (t === e || e.contains(t) || t.contains(e) || (e.labels && [...e.labels].some(l => l.contains(t))))) { out[name(e)] = 1; break; }
    }
  }
  return Object.keys(out).filter(k => !/:$/.test(k)).sort();
};
(async () => {
  await new Promise(r => srv.listen(0, r)); const U = 'http://localhost:' + srv.address().port + '/', b = await PW.chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}), got = {};
  const one = async (pg, w) => {
    if (!fs.existsSync(path.join(ROOT, pg, 'index.html'))) return;
    const c = await b.newContext({ viewport: { width: w, height: 844 }, serviceWorkers: 'block', reducedMotion: 'reduce', isMobile: w < 1000, hasTouch: w < 1000 }), p = await c.newPage();
    await c.route(u => !/^http:\/\/localhost/.test(u.href), r => r.abort());
    await c.route(/owner-msg\.json/, r => r.fulfill({ status: 404, body: '' })); await p.clock.install({ time: new Date(process.env.VC_DATE || '2026-12-29T10:00:00+09:00') });   // 날짜·그날 원고와 무관하게
    try {
      await p.goto(U + pg, { waitUntil: 'load', timeout: 30000 }); await p.waitForTimeout(pg === 'assistant/' ? 3500 : 1800); got[(pg || '홈') + ' ' + w] = await p.evaluate(collect);
      if (pg === 'assistant/') {   // 설정 안쪽까지: 보이는 단추를 사람처럼 눌러서
        if (w < 1000) { await p.click('#setJump', { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(700); }
        got['내 비서 설정 ' + w] = await p.evaluate(collect);
        for (const k of ['push', 'setup', 'plans']) { await p.click('[data-pan=' + k + ']', { timeout: 4000 }).catch(() => {}); await p.waitForTimeout(400); got['내 비서 설정 ' + k + ' ' + w] = await p.evaluate(collect); }
      }
    } finally { await c.close(); }
  };
  const jobs = []; WIDTHS.forEach(w => PAGES.forEach(p => jobs.push([p, w]))); const run = async () => { while (jobs.length) { const [p, w] = jobs.shift(); try { await one(p, w); } catch (e) { got['!' + p + w] = String(e.message).slice(0, 120); } } };
  await Promise.all([run(), run(), run(), run()]); await b.close(); srv.close();
  if (UP) { fs.writeFileSync(BASE, JSON.stringify(got, Object.keys(got).sort(), 1) + '\n'); console.log('저장본을 새로 만들었어요: 화면 ' + Object.keys(got).length + '개 · 단추 ' + Object.values(got).flat().length + '개'); process.exit(0); }
  const old = JSON.parse(fs.readFileSync(BASE, 'utf8')); let bad = 0, n = 0;
  Object.keys(old).forEach(k => { n += old[k].length; const now = new Set(Array.isArray(got[k]) ? got[k] : []), gone = old[k].filter(x => !now.has(x)); if (gone.length) { bad += gone.length; console.log('  실패: [' + k + '] 사라진 단추·메뉴 ' + gone.length + '개 → ' + gone.slice(0, 12).join(' · ')); } });
  const err = Object.keys(got).filter(k => k[0] === '!'); if (err.length) { bad += err.length; console.log('  실패: 화면을 띄우지 못함 ' + err.map(k => k + ' ' + got[k]).join(' / ')); }
  if (bad) console.log('일부러 없앤 것이면 node tools/visible-controls-test.js --update 로 저장본을 바꾸고, PR 에 무엇을 왜 없앴는지 적어 주세요.');
  console.log(`visible-controls: 단추·메뉴 ${n - bad}/${n} 그대로 · 사라짐 ${bad}`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
