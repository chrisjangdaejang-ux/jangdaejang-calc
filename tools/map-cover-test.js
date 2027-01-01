/* PC 지도: 가려서 못 누르는 단추가 없는지 통째로 확인 — 지도 종류 × 창 크기(1024~1920) × 화면 상태.
   2027-01-02 찾은 오류: ① 찾기 결과 아래쪽이 왼쪽 목록 밑으로 들어가 눌리지 않음 ② '기호 설명' 칸이 '내 위치' 단추를 덮음 ③ 이 시험이 더 찾은 것: 1024px 에서 카드를 열면 평형 단추가 [상세 필터] 밑에 깔림.
   방법: 화면에 보이는 단추·링크·입력칸마다 가운데와 네 안쪽 점을 눌러 본 것처럼 그 자리 맨 위 요소를 물어, 모두 다른 것에 가렸으면 실패(스크롤해야 보이는 것은 스크롤해서 봄).
   자료는 지어낸 표본(실제 건물·지번 아님), 밖 주소는 막음. 실행: node tools/map-cover-test.js (사진 SHOT=폴더). playwright 가 없으면 규칙만 확인하고 그렇게 적음 */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), ROOT = process.env.MAP_ROOT || path.join(__dirname, '..');
let ok = 0, bad = 0; const t = (n, c, d) => { if (c) ok++; else { bad++; console.log('  실패: ' + n, d !== undefined ? JSON.stringify(d).slice(0, 600) : ''); } }, sleep = ms => new Promise(r => setTimeout(r, ms));
const done = s => { console.log(`map-cover: ${ok} 통과 · ${bad} 실패${s || ''}`); process.exit(bad ? 1 : 0); };
{ const M = fs.readFileSync(path.join(ROOT, 'map/index.html'), 'utf8'); t('찾기 결과가 열려 있으면 위 칸이 목록·카드보다 위', /\.mwrap:has\(\.sres:not\(:empty\)\) \.mtop\{z-index:3[6-9]\}/.test(M)); t('기호 설명 칸 너비에서 왼쪽 목록·카드 자리를 뺌', /\.legend\{[^}]*max-width:calc\(100% - var\(--ml\) - 84px\)/.test(M)); }
let pw = null; try { pw = require(process.env.PLAYWRIGHT_PATH || 'playwright'); } catch (e) {} if (!pw) done(' (playwright 없음 — 화면 시험은 건너뜀, 통과로 세지 않음)');
const AT = { lat: 37.5243, lng: 127.0487 }, MON = Array.from({ length: 36 }, (_, i) => String((2023 + Math.floor((11 + i) / 12)) * 100 + (11 + i) % 12 + 1)), N = 14;
const apt = i => ['청담동', '가짜아파트' + (i + 1) + '차', String(9001 + i), +(AT.lng + (i % 4 - 1.5) * .0022).toFixed(5), +(AT.lat + (Math.floor(i / 4) - 1.5) * .0012).toFixed(5), [['84㎡대', 84.9, 30, [13000, 13100, 13200], 1, 35, 2, 13200, [[20261116, 84.9, 195000], [20261107, 84.9, 199500]]]], {}];
const sgg = (n, v) => ({ sido: '서울특별시', name: n, s: MON.map(() => v), c: MON.map(() => 9) }), cnt = { c: [20, 60, 90], g: [5, 15, 20], l: [4, 9, 12], n: '강남구' };
const DATA = {
  'index.json': { updated: '2026-12-30', months: MON, dataTo: '202611', sido: [{ id: 's00', name: '서울특별시', short: '서울', units: N, xy: 's00_xy.json', price: 'price/s00.json', punits: N, r: { mom: 1, jr: 50 } }], sgg: { 11680: sgg('강남구', 8000) } },
  's00.json': { units: [] }, 's00_xy.json': { xy: {} }, 'price/s00.json': { units: Array.from({ length: N }, (_, i) => { const a = apt(i); return ['11680', a[0], a[1], '84㎡대', 84.9, 30, MON.map(() => 13000), MON.map(() => '1').join(''), a[2], 0, [], [[20261116, 84.9, 5, 195000, 0, 0]]]; }) },
  'pmap/index.json': { v: '1', g: { 11680: [127.01, 37.46, 127.12, 37.54, N] } }, 'pmap/11680.json': { v: '1', g: '11680', d: Array.from({ length: N }, (_, i) => apt(i)) },
  'bmap/index.json': { to: '202611', sgg: { 11680: cnt } },
  'bmap/11680.json': { to: '202611', d: ['청담동', '논현동'], u: ['제2종근린생활시설', '업무시설'], z: ['제2종일반주거'], e: [], dc: { 청담동: [AT.lng, AT.lat], 논현동: [AT.lng - .006, AT.lat - .003] },
    c: Array.from({ length: 30 }, (_, i) => [i % 2, 20261101 + i % 28, i % 2, 0, 30 + i, 1 + i % 5, 50000 + i * 900, 0]), b: Array.from({ length: 12 }, (_, i) => [i % 2, 20261001 + i, 0, 0, 300 + i, 150 + i, 500000 + i * 9000, 0]),
    l: { to: '202611', pv: 2, e: { 청담동: [4, 9, 12, 1, 2, 3, { 대: [9, 1e7, 2e7, 3e7] }], 논현동: [4, 9, 12, 1, 2, 3, { 대: [9, 1e7, 2e7, 3e7] }] } } }
};
const TY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), end = (c, y, b) => { r.writeHead(c, { 'content-type': y }); r.end(b); }, m = /^\/jangdaejang-data\/data\/(.*)$/.exec(u);
  if (m) return DATA[m[1]] ? end(200, TY['.json'], JSON.stringify(DATA[m[1]])) : end(404, 'text/plain', ''); if (!u.startsWith('/jangdaejang-calc/')) return end(404, 'text/plain', '');
  let f = path.join(ROOT, u.slice(18)); if (u.endsWith('/')) f = path.join(f, 'index.html'); if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) return end(404, 'text/plain', ''); let b = fs.readFileSync(f); if (/assets\/config\.js$/.test(f)) b = String(b).replace(/KAKAO_JS_KEY: '[^']*'/, "KAKAO_JS_KEY: ''"); end(200, TY[path.extname(f)] || 'application/octet-stream', b); });
/* 가려진 단추 찾기(화면 안에서 실행). 카드가 열리면 왼쪽 목록 자리를 카드가 대신하는 것은 원래 동작이라 목록은 그때 보지 않음. only: 이 안의 것만 봄(찾기 결과·필터 창처럼 잠깐 다른 것을 덮는 창이 열려 있을 때) */
const covered = only => { const out = [], root = only ? document.querySelector(only) : document.body; if (!root) return ['없음: ' + only];
  for (const e of root.querySelectorAll('button,a[href],input,select,[role=button]')) {
    if (e.closest('.jm-pin,.jm-n,.leaflet-control-container') || (e.closest('#mlist') && document.body.classList.contains('has-sheet')) || e.disabled || e.type === 'hidden' || !e.getClientRects().length || getComputedStyle(e).visibility === 'hidden' || getComputedStyle(e).pointerEvents === 'none' || +getComputedStyle(e).opacity === 0) continue;
    let sc = e.parentElement, can = false; for (; sc && sc !== document.body; sc = sc.parentElement) { const s = getComputedStyle(sc); if (/auto|scroll/.test(s.overflowX + s.overflowY) && (sc.scrollHeight > sc.clientHeight + 1 || sc.scrollWidth > sc.clientWidth + 1)) { can = true; break; } }
    if (can) { e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); const a = e.getBoundingClientRect(), b = sc.getBoundingClientRect(); if (a.top < b.top + 1 && a.height < b.height) sc.scrollTop -= b.top - a.top + 60; else if (a.bottom > b.bottom - 1) sc.scrollTop += 60; }
    const r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4) continue;
    const P = [[.5, .5], [.2, .3], [.8, .3], [.2, .7], [.8, .7]].map(([x, y]) => [r.left + r.width * x, r.top + r.height * y]), hit = P.map(([x, y]) => document.elementFromPoint(x, y)), good = hit.map(h => !!(h && (h === e || e.contains(h) || (h.closest('label') && h.closest('label').contains(e)) || (e.closest('label') && e.closest('label').contains(h)))));
    if (!good[0] || good.filter(Boolean).length < 4) { const h = hit[good.indexOf(false)]; out.push(`${e.id || e.className || e.tagName}'${(e.getAttribute('aria-label') || e.innerText || '').trim().slice(0, 16)}' ← ${h ? (h.id || String(h.className).slice(0, 24) || h.tagName) : '화면 밖'} (${good.filter(Boolean).length}/5)`); }
  } return out; };
(async () => {
  await new Promise(o => srv.listen(0, '127.0.0.1', o)); const U = `http://127.0.0.1:${srv.address().port}/jangdaejang-calc/map/`, SHOT = process.env.SHOT || ''; if (SHOT) fs.mkdirSync(SHOT, { recursive: true });
  let br; try { br = await pw.chromium.launch(); } catch (e) { srv.close(); done(' (chromium 없음 — 화면 시험은 건너뜀, 통과로 세지 않음)'); }
  const W = (process.env.W || '1024,1280,1366,1600,1920').split(',').map(Number), at = `lat=${AT.lat}&lng=${AT.lng}`;
  const PAGE = [['전체', `?${at}&z=16`], ['아파트', `?${at}&z=16&kd=a`], ['빌라', `?${at}&z=15&kd=v`], ['오피스텔', `?${at}&z=15&kd=o`], ['단독', `?${at}&z=15&kd=d`], ['구분상가·통건물', `?${at}&z=15&kd=bld`], ['토지', `?${at}&z=15&kd=land`], ['지역 분석', `?${at}&z=12&m=reg`], ['구 보기', `?${at}&z=11`], ['상가·건물 지도', `?k=bld&${at}&z=15`], ['땅 지도', `?k=land&${at}&z=15`]];
  for (const w of W) {
    const ctx = await br.newContext({ viewport: { width: w, height: w < 1300 ? 720 : 800 }, locale: 'ko-KR', serviceWorkers: 'block' }); await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort()); await ctx.addInitScript(() => { try { localStorage.setItem('jdj_fb_hint', '1'); } catch (e) {} }); const p = await ctx.newPage();
    for (const [nm, q] of PAGE) {
      await p.goto(U + q, { waitUntil: 'load' }); await p.waitForFunction(() => document.documentElement.dataset.mapEngine || document.querySelector('.leaflet-container'), null, { timeout: 20000 }).catch(() => {}); await sleep(1500); const n = `${w}px ${nm}`, look = async (s, only) => { const r = await p.evaluate(covered, only || ''); t(`${n} · ${s}`, !r.length, r); if (SHOT && r.length) await p.screenshot({ path: path.join(SHOT, `${w}-${nm}-${s}.png`.replace(/[·\s]/g, '')) }); };
      await look('처음');
      /* 찾기 결과: 모든 줄이 눌려야 함 */
      await p.fill('#q', nm === '땅 지도' ? '청담동' : /상가/.test(nm) ? '청담동' : '가짜아파트'); await p.waitForFunction(() => { const s = document.getElementById('sres'); return s && s.children.length && !/중이에요/.test(s.innerText); }, null, { timeout: 15000 }).catch(() => {}); await sleep(300);
      if (await p.$('#sres button')) await look('찾기 결과', '#sres'); else if (/^(전체|아파트)$/.test(nm)) t(`${n} · 찾기 결과 줄이 있음`, false);
      await p.fill('#q', ''); await p.evaluate(() => { document.getElementById('sres').innerHTML = ''; document.activeElement.blur(); }); await sleep(200);
      if (nm === '지역 분석') continue;
      if (await p.evaluate(() => { const b = document.querySelector('#filMoreBtn'); return !!(b && b.offsetParent); })) { await p.click('#filMoreBtn'); await sleep(250); if (await p.$('.fil-ext.open')) await look('상세 필터', '.fil-ext.open'); await p.click('#filMoreBtn').catch(() => {}); await p.keyboard.press('Escape'); await sleep(200); }
      const card = await p.evaluate(() => { const b = document.querySelector('.jm-b.dj,.jm-b.dl,.jm-b'); if (!b || /^G|^S/.test(b.className)) return false; window.dispatchEvent(new Event('pointerdown')); b.click(); return true; }); await sleep(900); if (card) { await look('카드 연 뒤'); await p.evaluate(() => { const x = document.querySelector('#sheet:not([hidden]) .x'); if (x) x.click(); }); await sleep(500); }
      if (await p.evaluate(() => { const b = document.querySelector('#mlistCol'); return !!(b && b.offsetParent); })) { await p.click('#mlistCol'); await sleep(600); await look('목록 접은 뒤'); await p.click('#mlistOpen').catch(() => {}); await sleep(300); }
      if (await p.evaluate(() => { const b = document.querySelector('#mapFullBtn'); return !!(b && b.offsetParent); })) { await p.click('#mapFullBtn'); await sleep(600); await look('전체보기'); await p.keyboard.press('Escape'); await sleep(300); }
    }
    await ctx.close();
  }
  await br.close(); srv.close(); done();
})().catch(e => { console.log('map-cover 멈춤:', e); process.exit(1); });
