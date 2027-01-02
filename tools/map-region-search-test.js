/* 지도 검색 칸에 지역 이름(시·도·시·군·구)만 넣어도 '지도에서 이 지역 보기' 줄 — 실행: node tools/map-region-search-test.js </dev/null
   화면 실사용 시험 12/19(tools/page-sweep/map-sweep.js): '삼척시'·'효행구'를 넣으면 '단지를 찾지 못했어요'만 나왔음.
   ① 코드 확인  ② 화면 확인(Playwright, 시험용 작은 자료 tools/fixtures/map-sheet — 서울 중구만): '중구'·'서울' → 지역 보기 줄 맨 위 → 누르면 지도가 그 지역으로 움직임 */
require('./verdict.js');   // 못 받음·브라우저 없음을 통과로 세지 않음
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.join(__dirname, '..'), FIX = path.join(__dirname, 'fixtures', 'map-sheet');
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, got === undefined ? '' : JSON.stringify(got)); } };
const map = fs.readFileSync(path.join(ROOT, 'map/index.html'), 'utf8');
check('지역 이름 찾기(regionRows): 시·도 이름·시·군·구 전체/끝 이름·시 이름(구가 있는 시)', /function regionRows\(q\)\{/.test(map) && /t === full \|\| t === last \|\| \(t === first && nm\.indexOf\(' '\) > 0\)/.test(map));
check('검색 결과 맨 위에 지역 줄 · 단지(·종류) 결과는 그 아래(합쳐 12줄)', /if \(res\.length \|\| regs\.length \|\| krows\.length(?: \|\| bq\.list\.length)?\) \{ const nA = Math\.max\(0, 12 - regs\.length - [^;]+; showSearchResults\(out, q, (?:withSt\()?regs\.map\(regionRow\)\.join\(''\) \+ \(showAq \? res\.slice\(0, nA\)/.test(map));
check('지역 줄 누르면 지도를 그 지역으로 옮김', /const rg = e\.target\.closest\('button\[data-rlat\]'\); if \(rg\) \{ \$\('sres'\)\.innerHTML = ''; \$\('q'\)\.blur\(\); MAP\.setView\(\+rg\.dataset\.rlat, \+rg\.dataset\.rlng, \+rg\.dataset\.rz\);/.test(map));
check('전국에서 찾은 단지의 시·도 지도 자료를 받고 다시 찾음(지도에 있는 단지를 시세 화면으로 보내지 않게)', /const needSd = \[\.\.\.new Set\(res\.filter\(x => !x\.m\)\.map\(x => x\.id\)\)\]\.filter\(id => !SD\[id\] \|\| SD\[id\]\.st === 'wait'\);/.test(map) && /if \(needSd\.length && ensure\(needSd\)\) \{ ensurePrice\(needSd\);/.test(map));
console.log(`지도 지역 이름 찾기 코드 확인: ${pass}개 통과, ${fail}개 실패`);
let pw = null; try { pw = require('playwright'); } catch (e) {}
if (!pw) { console.log('playwright 없음 — 화면 확인 건너뜀'); process.exit(fail ? 1 : 0); }
const TY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  let f = null;
  if (u.startsWith('/jangdaejang-calc/')) { f = path.join(ROOT, u.slice(18)); if (u.endsWith('/')) f = path.join(f, 'index.html'); }
  else if (u.startsWith('/jangdaejang-data/data/')) f = path.join(FIX, u.slice(23));
  if (!f || !f.startsWith(u.startsWith('/jangdaejang-calc/') ? ROOT : FIX) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
});
const sleep = ms => new Promise(ok => setTimeout(ok, ms));
(async () => {
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  const br = await pw.chromium.launch();
  for (const w of [360, 1280]) {
    const ctx = await br.newContext({ viewport: { width: w, height: 800 }, locale: 'ko-KR', isMobile: w < 900, hasTouch: w < 900, serviceWorkers: 'block' });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(`http://127.0.0.1:${srv.address().port}/jangdaejang-calc/map/?lat=35.1&lng=129.0&z=11`, { waitUntil: 'load' }); await sleep(1500);
    for (const [q, want] of [['중구', '중구'], ['서울', '서울특별시']]) {
      await p.fill('#q', q);
      await p.waitForFunction(() => document.querySelector('#sres button[data-rlat]'), null, { timeout: 8000 }).catch(() => {});
      const s = await p.evaluate(() => { const b = document.querySelector('#sres li:first-child button'); return { rg: !!(b && b.dataset.rlat), t: b ? b.innerText.replace(/\s+/g, ' ') : '', over: document.documentElement.scrollWidth - innerWidth }; });
      check(`${w}px '${q}' → 맨 위에 '${want} · 지도에서 이 지역 보기'`, s.rg && s.t.indexOf(want) === 0 && /지도에서 이 지역 보기/.test(s.t), s);
      check(`${w}px '${q}' 결과 가로 넘침 없음`, s.over <= 0, s.over);
      const before = await p.evaluate(() => location.search);
      await p.click('#sres button[data-rlat]').catch(() => {}); await sleep(900);
      const after = await p.evaluate(() => ({ url: location.search, sres: document.getElementById('sres').children.length }));
      check(`${w}px '${q}' 누르면 지도가 움직이고 결과 닫힘`, after.url !== before && after.sres === 0, [before, after]);
    }
    check(`${w}px 스크립트 오류 없음`, !errs.length, errs.slice(0, 3));
    await ctx.close();
  }
  await br.close(); srv.close();
  console.log(`지도 지역 이름 찾기(코드+화면): ${pass}개 통과, ${fail}개 실패`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('  실패: 화면 확인', e && e.message); try { srv.close(); } catch (x) {} process.exit(1); });
