/* 세금 '계산 근거' 표가 큰 글씨에서 깨지지 않기 — 실행: node tools/tax-table-bigfont-1231-test.js </dev/null
   12/31 화면 실사용 시험(결과 화면 큰 글씨 검사 page-sweep/fit.js 첫 실행)에서 찾음:
   휴대폰 360px · 글자 160%(삼성 큰 글씨)에서 재산세·취득세 결과의 '계산 근거 펼쳐 보기' 표가
   항목 이름을 한 글자씩 세로로 쪼개고('공/시/가/격'), 금액('1억 2,100만 원')은 칸 오른쪽에서 잘렸음.
   고침(tax/index.html): 칸 폭이 글자 14개보다 좁으면 항목 위·금액 아래 두 줄. 보통 글씨 360px 는 예전 표 그대로.
   확인: ① 360·390·412px × 글자 130·160% 에서 결과 칸 안 잘림·화면 밖 0 (screen-fit-core MEASURE)
         ② 항목 이름이 한 글자 폭으로 쪼개지지 않음(항목 칸 폭 ≥ 글자 4개)
         ③ 보통 글씨(100%) 360·1280px 에서는 표 모양 그대로(항목·금액 한 줄) */
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.join(__dirname, '..');
let pw = null; try { pw = require('playwright'); } catch (e) {}
if (!pw) { console.log('playwright 없음 — 건너뜀'); process.exit(0); }
const { MEASURE } = require('./screen-fit-core');
const TY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (!u.startsWith('/jangdaejang-calc/')) { r.writeHead(404); return r.end(); }
  let f = path.join(ROOT, u.slice(18)); if (u.endsWith('/')) f = path.join(f, 'index.html');
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
});
const sleep = ms => new Promise(ok => setTimeout(ok, ms));
const SCALE = sc => { const A = [...document.querySelectorAll('body, body *')]; A.forEach(e => { if (e.__f0 === undefined) e.__f0 = parseFloat(getComputedStyle(e).fontSize) || 0; }); A.forEach(e => { if (e.__f0) e.style.setProperty('font-size', e.__f0 * sc + 'px'); }); window.dispatchEvent(new Event('resize')); };
/* 결과 만들기: 재산세(1세대1주택 1억 2,100만) · 취득세(1주택 7억 9천, 85㎡ 초과) */
const CASES = [
  { name: '재산세', res: '#pRes', run: async p => {
    await p.click('[data-go="prop"]'); await sleep(200); await p.fill('#pPrice', '12100'); await p.click('#pWiz .wnext'); await sleep(200);
    await p.click('#pWiz [data-key="one"] [data-v="y"]'); await sleep(250);
    for (let i = 0; i < 3 && await p.evaluate(() => document.getElementById('pOut').hidden); i++) { await p.click('#pWiz .wnext'); await sleep(250); }
  } },
  { name: '취득세', res: '#aRes', run: async p => {
    await p.click('[data-go="acq"]'); await sleep(200); await p.fill('#aPrice', '79000'); await p.click('#aN [data-v="1"]').catch(() => {}); await sleep(120);
    const big = await p.$('#aBig [data-v="y"], [data-key="big"] [data-v="y"]'); if (big) await big.click().catch(() => {});
    await p.click('#aRun'); await sleep(300);
  } }
];
let fail = 0, ok = 0;
const bad = m => { console.log('  ✗ ' + m); fail++; };
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}/jangdaejang-calc/tax/`;
  const br = await pw.chromium.launch();
  for (const w of [360, 390, 412, 1280]) {
    const mob = w < 900;
    const ctx = await br.newContext({ viewport: { width: w, height: 800 }, isMobile: mob, hasTouch: mob, deviceScaleFactor: 1, locale: 'ko-KR', serviceWorkers: 'block' });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    for (const c of CASES) for (const sc of mob ? [1, 1.3, 1.6] : [1]) {
      const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
      await p.goto(base, { waitUntil: 'load' }); await sleep(300);
      await c.run(p);
      const n = await p.evaluate(s => { const r = document.querySelector(s); if (!r) return 0; r.querySelectorAll('details').forEach(d => { d.open = true; }); return r.querySelectorAll('table.calc').length; }, c.res);
      const tag = `[${c.name} ${w}px 글자 ${Math.round(sc * 100)}%]`;
      if (!n) { bad(tag + ' 계산 근거 표가 안 나옴'); await p.close(); continue; }
      if (sc !== 1) { await p.evaluate(SCALE, sc); await sleep(300); }
      const W = await p.evaluate(() => document.documentElement.clientWidth);
      const m = await p.evaluate(MEASURE, W);
      const inRes = m.fails.filter(f => /table|td|calc|how|Res/.test(f.el) && !/④/.test(f.t));
      if (inRes.length) bad(tag + ' ' + inRes.slice(0, 3).map(f => f.t + ' ' + f.el + ' "' + f.txt + '"').join(' / '));
      else ok++;
      const st = await p.evaluate(s => [...document.querySelectorAll(s + ' table.calc tr')].filter(r => r.cells.length === 2 && r.offsetParent).map(r => {
        const a = r.cells[0], b = r.cells[1], fs = parseFloat(getComputedStyle(a).fontSize) || 15;
        return { t: a.innerText.trim().slice(0, 16), disp: getComputedStyle(a).display, aw: a.getBoundingClientRect().width, fs, same: Math.abs(a.getBoundingClientRect().top - b.getBoundingClientRect().top) < 4 };
      }), c.res);
      const thin = st.filter(x => x.t.length >= 4 && x.aw < x.fs * 4);
      if (thin.length) bad(tag + ' 항목 이름 칸이 글자 4개보다 좁음(한 글자씩 쪼개짐): ' + thin.slice(0, 2).map(x => x.t + ' ' + Math.round(x.aw) + 'px').join(', '));
      else ok++;
      if (sc === 1 && (w === 360 || w === 1280)) { if (st.some(x => x.disp !== 'table-cell' || !x.same)) bad(tag + ' 보통 글씨인데 표 모양이 바뀜'); else ok++; }
      if (errs.length) bad(tag + ' 페이지 오류 ' + errs[0].slice(0, 80));
      await p.close();
    }
    await ctx.close();
  }
  await br.close(); srv.close();
  console.log(`세금 계산 근거 표 큰 글씨: 통과 ${ok} · 실패 ${fail}`);
  process.exit(fail ? 1 : 0);
})();
