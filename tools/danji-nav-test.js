/* 단지 상세 요약 칩·칸 이동 탭·서류 점검 카드·금리 카드(assets/danji-nav.js — 대표 2026-12-12 11:03, 1차) 시험
   ① 순수 함수 ② 단지 화면 연결 ③ 화면(Playwright 360·412px): 가로 넘침 없음·탭 sticky·누르면 그 칸으로·스크롤하면 밑줄 이동 — playwright 가 없으면 ③ 건너뜀
   실행: node tools/danji-nav-test.js */
'use strict';
require('./verdict.js');   // 못 받음·브라우저 없음을 통과로 세지 않음
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.join(__dirname, '..'), rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
let pass = 0, fail = 0;
function check(name, ok, info) { if (ok) pass++; else { fail++; console.log('실패: ' + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 300) : '')); } }
const N = require('../assets/danji-nav.js');
const BAD = /(사세요|추천|기회|받으세요)/;
(async () => {
  /* ① */
  const panels = [{ id: '', h: '래미안 84' }, { id: '', h: '최근 실거래 (84㎡)' }, { id: '', h: '평형별 시세' }, { id: 'kcSec', h: '관리비', hidden: true }, { id: 'stnSec', h: '가까운 지하철역·버스정류장' }, { id: 'lifeSec', h: '학군·생활 정보' }, { id: 'djSafe', h: '전세·매매 계약 전 안전 점검' }, { id: '', h: '같은 동·구와 비교' }];
  const P = N.plan(panels);
  check('탭: 있는 칸만(숨은 관리비 뺌)·화면 순서', P.map(x => x.t).join() === '요약,시세·실거래,위치·생활,학군,전세 안전,주변 비교', P);
  check('탭: 관리비 칸이 보이면 들어감', N.plan(panels.map(p => Object.assign({}, p, { hidden: false }))).some(x => x.t === '관리비'));
  check('칩: 있는 것만', JSON.stringify(N.chips({ age: '준공 12년', kc: '월 25만 원' })) === '[{"k":"연식","v":"준공 12년"},{"k":"관리비","v":"월 25만 원"}]' && N.chips({}).length === 0);
  check('주차: 세대당 대수 · 자료 없으면 빈칸', N.parkText([1200, 1000, 1000, 1.2]) === '세대당 1.2대' && N.parkText([1, 1, null, null]) === '' && N.parkText(null) === '');
  check('칩 escape', !/<script>/.test(N.chipsHtml({ age: '<script>' })));
  const sc = N.safeCard('../');
  check('서류 점검 카드: 무료·전세 안전 점검·체크리스트·주소창에 금액 없음', /무료/.test(sc) && /href="\.\.\/jeonse\/safety\/"/.test(sc) && /href="\.\.\/jeonse\/checklist\/"/.test(sc) && /id="djSafe"/.test(sc) && !BAD.test(sc));
  const F = { collected: '2026-12-12', month: '202612', mortgage: { sum: { by_type: { 고정: { min: 3.6, max: 5.2, avg: 4.3 }, 변동: { min: 3.9, max: 5.8, avg: 4.6 } }, top: [{ company: '가나은행', min: 3.6 }] } } };
  const rc = N.rateCard(F, '../');
  check('금리 카드: 공시 범위·평균·기준일·확정 아님·은행 이름 없음', /연 3\.6~5\.8% · 평균 4\.45%/.test(rc) && /2026-12-12/.test(rc) && /2026년 12월 공시/.test(rc) && /확정 제안이 아니에요/.test(rc) && !/가나은행/.test(rc) && !BAD.test(rc));
  check('금리 자료 없으면 카드 없음', N.rateCard(null) === '' && N.rateCard({ collected: 'x' }) === '');
  /* ② */
  const PG = rd('mine/index.html');
  check('단지 화면: 부품·칩 자리·서류 카드·금리 자리·탭 달기', /danji-nav\.js\?v=1/.test(PG) && /id="djChips"/.test(PG) && /JDJ_DNAV\.safeCard\('\.\.\/'\)/.test(PG) && /id="djRateBox"/.test(PG) && /JDJ_DNAV\.mount\(\$\('res'\)\)/.test(PG));
  check('관리비·주차 칩은 자료가 올 때 채움', /DNC\.kc = L\.v; dnChips\(\);/.test(PG) && /DNC\.park = JDJ_DNAV\.parkText\(o\.pk\)/.test(PG));
  check('금리는 집예보 저장본만(fss_loans.json)', /fetch\(DATA \+ 'fss_loans\.json'/.test(PG));
  const SRC = rd('assets/danji-nav.js');
  check('부품: 전송·저장 없음', !/(fetch\(|sendBeacon|localStorage|sessionStorage)/.test(SRC));
  /* ③ 화면 */
  let pw = null; try { pw = require('playwright'); } catch (e) { try { pw = require('/opt/npm-tools/node_modules/playwright'); } catch (e2) {} }
  if (pw) {
    const html = `<!DOCTYPE html><html lang="ko"><head><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/assets/aplus.css?v=50"><style>.panel{min-height:620px;margin:12px 0;padding:16px;border:1px solid #eee}.wrap{padding:0 16px}</style></head><body>
      <header class="top"><b>집예보</b><span>머리줄</span></header><main class="wrap"><section id="res">
      <div class="panel"><h2>래미안 레이크팰리스 더 어반 84㎡</h2><div class="dn-chips" id="djChips">${N.chipsHtml({ age: '준공 12년', hh: '3,002세대', kc: '월 평균 25만 원(전용㎡당 2,950원)', park: '세대당 1.2대' })}</div></div>
      <div class="panel"><h2>최근 실거래 (84㎡)</h2></div><div class="panel"><h2>평형별 시세</h2></div><div class="panel" id="kcSec" hidden></div>
      <div class="panel" id="stnSec"><h2>가까운 지하철역·버스정류장</h2></div><div class="panel" id="lifeSec"><h2>학군·생활 정보</h2></div>${N.safeCard('/')}<div id="djRateBox">${N.rateCard(F, '/')}</div><div class="panel"><h2>같은 동·구와 비교</h2></div>
      </section></main><script src="/assets/danji-nav.js"></script><script>JDJ_DNAV.mount(document.getElementById('res'));</script></body></html>`;
    const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/t') { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return r.end(html); } const f = path.join(ROOT, u); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': /\.css$/.test(f) ? 'text/css' : 'text/javascript' }); r.end(fs.readFileSync(f)); });
    await new Promise(ok => srv.listen(0, ok));
    const br = await pw.chromium.launch();
    for (const w of [360, 412]) {
      const pg = await br.newPage({ viewport: { width: w, height: 780 } }); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
      await pg.route(/^https?:\/\/(?!localhost)/, r => r.abort());
      await pg.goto(`http://localhost:${srv.address().port}/t`); await pg.waitForTimeout(400);
      const o = await pg.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, tabs: [...document.querySelectorAll('.dn-tabs a')].map(a => a.textContent), top: getComputedStyle(document.querySelector('.dn-tabs')).top }));
      if (o.sw > o.cw) o.nav = await pg.evaluate(() => { const n = document.querySelector('.dn-tabs'), cs = getComputedStyle(n); const a = document.documentElement.scrollWidth; n.style.display = 'none'; const b = document.documentElement.scrollWidth; n.style.display = ''; return [cs.overflowX, n.scrollWidth, a, b]; });
      if (o.sw > o.cw) o.wide = await pg.evaluate(() => [...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > document.documentElement.clientWidth + 0.5).slice(0, 5).map(e => e.tagName + '.' + e.className + ' ' + Math.round(e.getBoundingClientRect().right)));
      check(`${w}px: 가로 넘침 없음`, o.sw <= o.cw, o);
      check(`${w}px: 탭 6개(관리비 숨김)·머리줄 아래 붙음`, o.tabs.join() === '요약,시세·실거래,위치·생활,학군,전세 안전,주변 비교' && parseInt(o.top, 10) > 0, o);
      await pg.click('.dn-tabs a[data-dn="djSafe"]'); await pg.waitForTimeout(700);
      const s = await pg.evaluate(() => ({ y: document.getElementById('djSafe').getBoundingClientRect().top, bar: document.querySelector('.dn-tabs').getBoundingClientRect(), on: (document.querySelector('.dn-tabs a.on') || {}).textContent }));
      check(`${w}px: 탭 누르면 그 칸이 탭 바로 아래로 · 밑줄 이동`, s.y >= s.bar.bottom - 2 && s.y < s.bar.bottom + 80 && s.on === '전세 안전', s);
      check(`${w}px: 칩·카드 넘침 없음`, await pg.evaluate(() => [...document.querySelectorAll('.dn-chip,.dn-acts .btn')].every(e => e.getBoundingClientRect().right <= document.documentElement.clientWidth + 0.5)));
      await pg.evaluate(() => { const k = document.getElementById('kcSec'); k.innerHTML = '<h2>관리비</h2>'; k.hidden = false; }); await pg.waitForTimeout(500);
      check(`${w}px: 늦게 채워진 관리비 칸도 탭에 추가`, (await pg.$$eval('.dn-tabs a', a => a.map(x => x.textContent))).indexOf('관리비') >= 0);
      check(`${w}px: 스크립트 오류 없음`, !errs.length, errs);
      await pg.close();
    }
    await br.close(); srv.close();
  } else console.log('playwright 없음 — 화면 확인 건너뜀');
  console.log(`단지 상세 칩·탭·카드: ${pass} 통과 · ${fail} 실패`);
  process.exit(fail ? 1 : 0);
})();
