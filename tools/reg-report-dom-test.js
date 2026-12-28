/* 등기부 결과 화면(assets/reg-report.js) — 실제 화면(크로미움)에서 확인: node tools/reg-report-dom-test.js [--shots=/tmp/rr-shots]
   가짜 데이터만(서울특별시 가상구 시험동 123 가상아파트 · 지어낸 시세). 바깥 주소로 나가는 요청은 모두 막고 가짜 자료로 답해요.
   보는 것
   - 첫 업로드 경합(12/28 ChatGPT QA 반례 3): 보고서 파일을 늦게 주어도 rrReady 를 기다린 뒤 읽으면 표제부(주소·84.97㎡)가 붙음
   - 순서 칸 합침: 예전 '내 보증금 순서 — 참고 계산'(section.sim) 없음 · 돈 그래프 '직접 바꿔 보기'에서 낙찰가율을 바꾸면 예상 경매가가 바뀜
   - ⑨ 재구성 문서: 말소 줄 빨간 줄(line-through) · [지워진 기록 숨기기] 누르면 말소 줄이 사라짐
   - 390px 가로 스크롤 없음(표는 카드형) · 1280px 표 모양 */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.join(__dirname, '..');
let ok = 0, bad = 0; const check = (n, c, d) => { if (c) ok++; else { bad++; console.log('  실패: ' + n, d !== undefined ? JSON.stringify(d).slice(0, 500) : ''); } };
const shots = (process.argv.find(a => a.startsWith('--shots=')) || '').slice(8);
const VAR = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/reg-variants/fixtures/apt-basic.pdf.json'), 'utf8')).a.text;
const CAN = fs.readFileSync(path.join(ROOT, 'tools/fixtures/reg-failsafe/cancelled.txt'), 'utf8').replace(/가상특별시/g, '서울특별시');
const tr = [[20261120, 84.97, 10, 98000, 0, 0], [20261110, 84.97, 5, 97000, 0, 0], [20261020, 84.97, 7, 96000, 0, 0], [20261001, 84.97, 3, 95000, 0, 0], [20260915, 84.97, 12, 99000, 0, 0]];
const DATA = { 'index.json': { dataTo: '202611', sgg: { '99999': { sido: '서울특별시', name: '가상구' } } },
  'struct/99999.json': { at: '2026-12-28', u: { '시험동|123|가상아파트': [{ a: 84.97, purp: '아파트', at: '2026-12-28' }], '시험동|4|가상아파트': [{ a: 59.9, purp: '아파트', at: '2026-12-28' }] } },
  'price/99999.json': { units: [['99999', '시험동', '가상아파트', '84㎡대', 84.97, 500, [], '', '123', 1, [], tr]] } };
const HTML = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{margin:0;font-family:sans-serif;background:#F7F8FA}main{max-width:760px;margin:0 auto;padding:12px}</style>
<link rel="stylesheet" href="assets/diag.css"><script>window.JDJ_BASE = { DATA: '/fake-data/' }; window.JDJ_PRICE = {}; window.JDJ_TLIST = {};</script>
<script src="assets/guard-core.js"></script><script src="assets/diag.js"></script><script src="assets/reg-upload.js"></script></head>
<body><main><div id="box"></div></main></body></html>`;
function serve() {
  return new Promise(res => {
    const s = http.createServer((q, r) => {
      const u = decodeURIComponent(q.url.split('?')[0]);
      if (u === '/' || u === '/h.html') { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return r.end(HTML); }
      if (u.startsWith('/fake-data/data/')) { const k = u.slice('/fake-data/data/'.length); if (DATA[k]) { r.writeHead(200, { 'content-type': 'application/json' }); return r.end(JSON.stringify(DATA[k])); } r.writeHead(404); return r.end(); }
      const f = path.join(ROOT, u); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
      /* 보고서 파일은 일부러 늦게(첫 업로드 경합 재현) */
      const send = () => { r.writeHead(200, { 'content-type': /\.css$/.test(f) ? 'text/css' : 'application/javascript; charset=utf-8' }); r.end(fs.readFileSync(f)); };
      if (/reg-report\.js$/.test(f)) setTimeout(send, 700); else send();
    });
    s.listen(0, '127.0.0.1', () => res(s));
  });
}
(async () => {
  let pw = null; try { pw = require(process.env.PLAYWRIGHT_PATH || 'playwright'); } catch (e) {}
  if (!pw) { console.log('playwright 없음 — 건너뜀'); console.log(`reg-report-dom: ${ok} 통과 · ${bad} 실패`); return; }
  const srv = await serve(), base = `http://127.0.0.1:${srv.address().port}/`;
  const br = await pw.chromium.launch();
  try {
    for (const W of [390, 1280]) {
      const pg = await br.newPage({ viewport: { width: W, height: 900 } });
      const errs = []; pg.on('pageerror', e => errs.push(String(e)));
      await pg.route(u => !String(u).startsWith(base), r => r.abort());
      await pg.goto(base + 'h.html');
      /* 경합: 보고서 파일이 아직 안 온 상태에서 바로 읽으면 표제부 없음 → rrReady 를 기다리면 있음 */
      const race = await pg.evaluate(async T => { const G = window.JDJ_GUARD; const early = !!G.parseText(T).title; await window.JDJ_REGUP.rrReady(''); const r = G.parseText(T); return { early, late: r.title ? { addr: r.title.addr, area: r.title.area } : null }; }, VAR);
      if (W === 390) check('경합 재현: 보고서 파일이 늦으면 기다리기 전에는 표제부 없음', race.early === false, race);
      check(`${W}px 경합 수정: rrReady 뒤 표제부 주소·84.97㎡`, race.late && race.late.area === 84.97 && /가상아파트/.test(race.late.addr), race);
      await pg.evaluate(T => { const G = window.JDJ_GUARD; const reg = G.parseText(T); window.__sum = window.JDJ_REGUP.render(document.getElementById('box'), reg, { base: '', dep: () => 30000 }); }, VAR);
      await pg.waitForSelector('[data-rr-root] .rr-hd', { timeout: 8000 });
      await pg.waitForFunction(() => /실거래 5건/.test((document.querySelector('[data-rr-mhow]') || {}).textContent || ''), null, { timeout: 8000 }).catch(() => {});
      const s1 = await pg.evaluate(() => ({ sim: !!document.querySelector('section.sim'), simP: !!document.getElementById('simP'), edit: !!document.querySelector('[data-rr-edit] [data-rr="ratio"]'),
        how: (document.querySelector('[data-rr-mhow]') || {}).textContent || '', out: (document.querySelector('[data-rr-mout]') || {}).textContent || '' }));
      check(`${W}px 합침: 예전 '내 보증금 순서' 칸 없음`, !s1.sim && !s1.simP, s1);
      check(`${W}px 합침: 직접 바꿔 보기에 낙찰가율 칸`, s1.edit);
      check(`${W}px 시세: 가짜 실거래 5건 가운데값 9억 7천 · 낙찰가율 80%(가정)`, /실거래 5건/.test(s1.how) && /9억 7,000만 원/.test(s1.how) && /낙찰가율 80%\(가정\)/.test(s1.out), [s1.how.slice(0, 200), s1.out.slice(0, 200)]);
      /* 낙찰가율 70 → 예상 경매가 9.7억 × 70% = 6억 7,900만 */
      await pg.evaluate(() => { const d = document.querySelector('[data-rr-edit]'); d.open = true; });
      await pg.fill('[data-rr="ratio"]', '70');
      const s2 = await pg.evaluate(() => ({ out: document.querySelector('[data-rr-mout]').textContent, val: document.querySelector('[data-rr="ratio"]').value }));
      check(`${W}px 직접 바꿔 보기: 낙찰가율 70% → 예상 경매가 6억 7,900만 · 입력값 유지`, /6억 7,900만 원/.test(s2.out) && /직접 넣은 값/.test(s2.out) && s2.val === '70', s2);
      const wide = await pg.evaluate(() => ({ doc: document.documentElement.scrollWidth, vw: window.innerWidth }));
      check(`${W}px 가로 스크롤 없음(결과 화면)`, wide.doc <= wide.vw + 1, wide);
      if (shots) { fs.mkdirSync(shots, { recursive: true }); await pg.evaluate(() => { document.querySelector('[data-rr-doc]').open = true; }); await pg.screenshot({ path: path.join(shots, `report-${W}.png`), fullPage: true }); }
      /* ⑨ 말소 줄이 많은 문서로 다시 */
      await pg.evaluate(T => { const G = window.JDJ_GUARD; const reg = G.parseText(T); window.JDJ_REGUP.render(document.getElementById('box'), reg, { base: '', dep: () => 20000 }); }, CAN);
      await pg.waitForSelector('[data-rr-root] [data-rr-doc]', { timeout: 8000 });
      await pg.evaluate(() => { document.querySelector('[data-rr-doc]').open = true; });
      const d1 = await pg.evaluate(() => { const off = [...document.querySelectorAll('.rr-dt tr.off')]; const sp = off[0] && off[0].querySelector('td>span'); const cs = sp ? getComputedStyle(sp) : null;
        const t = document.querySelector('.rr-dt'), td = t && t.querySelector('tbody td'); return { n: off.length, line: cs ? cs.textDecorationLine : '', color: cs ? cs.color : '', thead: t ? getComputedStyle(t.querySelector('thead')).display : '', tdDisp: td ? getComputedStyle(td).display : '',
          top: (document.querySelector('.rr-doc-top') || {}).textContent || '', docW: document.documentElement.scrollWidth, vw: window.innerWidth,
          over: [...document.querySelectorAll('.rr-dt')].some(x => x.scrollWidth > x.clientWidth + 1) }; });
      check(`${W}px ⑨ 말소 줄 5개 빨간 줄긋기`, d1.n === 5 && /line-through/.test(d1.line) && /180, 35, 24/.test(d1.color), d1);
      check(`${W}px ⑨ 맨 위 "원본과 꼭 맞춰 보세요"`, /원본과 꼭 맞춰 보세요/.test(d1.top));
      if (W === 390) check('390px ⑨ 카드형(머리줄 숨김·칸 제목 붙음) · 가로 스크롤 없음', d1.thead === 'none' && d1.tdDisp === 'grid' && d1.docW <= d1.vw + 1 && !d1.over, d1);
      else check('1280px ⑨ 원본 표 모양(머리줄 보임) · 넘침 없음', d1.thead !== 'none' && !d1.over && d1.docW <= d1.vw + 1, d1);
      if (shots) await pg.locator('[data-rr-doc]').screenshot({ path: path.join(shots, `doc-${W}.png`) });
      await pg.click('[data-rr-off]');
      const d2 = await pg.evaluate(() => ({ vis: [...document.querySelectorAll('.rr-dt tr.off, .rr-dt tr.rec')].filter(x => getComputedStyle(x).display !== 'none').length, live: [...document.querySelectorAll('.rr-dt tbody tr')].filter(x => getComputedStyle(x).display !== 'none').length, btn: document.querySelector('[data-rr-off]').textContent }));
      check(`${W}px ⑨ [지워진 기록 숨기기] → 말소·말소 기록 줄 숨김, 살아 있는 줄만`, d2.vis === 0 && d2.live >= 2 && /보이기/.test(d2.btn), d2);
      if (shots) await pg.locator('[data-rr-doc]').screenshot({ path: path.join(shots, `doc-hidden-${W}.png`) });
      check(`${W}px 화면 오류 없음`, !errs.length, errs);
      await pg.close();
    }
  } finally { await br.close(); srv.close(); }
  console.log(`reg-report-dom: ${ok} 통과 · ${bad} 실패`);
  process.exit(bad ? 1 : 0);
})();
