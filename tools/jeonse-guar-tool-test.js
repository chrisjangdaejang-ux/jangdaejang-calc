/* jeonse_loan 도구(assets/asst-tool-jeonse.js) = 전세 화면 보증기관 비교(assets/jeonse-guar.js) 같은 숫자 · 화면 412·1440 표 금액 = 도구 금액 */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), ROOT = path.join(__dirname, '..');
const J = require(path.join(ROOT, 'assets/jeonse-guar.js')), X = require(path.join(ROOT, 'assets/asst-tool-jeonse.js'));
let pass = 0, fail = 0; const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, got === undefined ? '' : JSON.stringify(got).slice(0, 300)); } };
const E = { today: '2026-12-26', ADJ: { isAdjusted: () => true } };
const CASES = [{ deposit: 50000, code: '11680' }, { deposit: 60000, code: '11680', houses: 1, income: 5000, rate: 4.5 }, { deposit: 40000, code: '26350', income: 4000, age: 30 }, { deposit: 80000, code: '11680' }, { deposit: 30000, code: '11680', houses: 2 }];
for (const a of CASES) {
  const t = X.run(a, E), r = J.compare({ deposit: a.deposit, region: /^(11|28|41)/.test(a.code) ? 'metro' : 'local', reg: true, houses: a.houses || 0, income: a.income, age: a.age, rate: a.rate, date: E.today });
  check('도구 = 공용 함수 ' + JSON.stringify(a), t.ok && t.value.rows.every((x, i) => r.rows[i].pending ? x.pending && x.limit === undefined && x.cap === (r.rows[i].capOnly ? r.rows[i].limit : null) : x.limit === r.rows[i].limit && x.ok === r.rows[i].ok && x.guar === r.rows[i].guar), [t.value && t.value.rows.map(x => x.limit), r.rows.map(x => x.limit)]);
}
check('보증금 없으면 되물음', X.run({ code: '11680' }, E).why === 'need');
check('지역 없으면 되물음', X.run({ deposit: 30000 }, E).why === 'need');
check('계산표(무주택): HF·SGI는 대출 가능액 없이 공식 기준 확인 중 + 누리집, SGI 5억·3억 같은 미확인 숫자 없음', (v => v.calcView.rows.filter(x => x.value === '공식 기준 확인 중' && /https:/.test(x.note)).length === 2 && !/(5억|3억)/.test(JSON.stringify(v.calcView.rows[2])))(X.run({ deposit: 50000, code: '11680' }, E).value));
check('계산표(1주택 수도권): 세 기관 모두 2억 · HF·SGI는 상한 표시', (v => v.calcView.rows[0].value === '2억 원' && v.calcView.rows.slice(1).every(x => x.value === '상한 2억 원'))(X.run({ deposit: 50000, code: '11680', houses: 1 }, E).value));
check('도구 설명 600자 안', X.DEFS.jeonse_loan.d.length <= 600);
let pw = null; try { pw = require('playwright'); } catch (e) {}
if (!pw) { console.log(`jeonse-guar-tool: ${pass}개 통과, ${fail}개 실패 — ⚠ 화면 시험 건너뜀(playwright 없음, 통과 아님)`); process.exit(fail || process.env.JDJ_REQUIRE_BROWSER === '1' ? 1 : 0); }
const TY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); if (!u.startsWith('/jangdaejang-calc/')) { r.writeHead(404); return r.end(); }
  let f = path.join(ROOT, u.slice(18)); if (u.endsWith('/')) f = path.join(f, 'index.html'); if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
srv.listen(0, '127.0.0.1', async () => {
  const br = await pw.chromium.launch();
  try {
    for (const W of [412, 1440]) {
      const ctx = await br.newContext({ viewport: { width: W, height: 900 }, locale: 'ko-KR', serviceWorkers: 'block' }); await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
      const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
      await p.goto(`http://127.0.0.1:${srv.address().port}/jangdaejang-calc/jeonse/`, { waitUntil: 'load' }); await p.waitForTimeout(500);
      await p.fill('#jgDep', '60000'); await p.selectOption('#jgReg', 'metroreg'); await p.selectOption('#jgHouses', '1'); await p.fill('#jgInc', '5000'); await p.fill('#jgRate', '4.5'); await p.fill('#jgDate', '2026-12-26'); await p.dispatchEvent('#jgRate', 'input'); await p.waitForTimeout(200);
      const cells = await p.$$eval('#jgOut tbody tr td:nth-child(2) b', bs => bs.map(b => b.textContent.replace(/[\u2060\u00a0]/g, m => m === '\u00a0' ? ' ' : '')));
      const shownTxt = await p.innerText('#jgSec');
      check(`${W}px 화면에 미확인 숫자(SGI 5억·1주택 3억) 없음 · HF 4억은 보증금액 상한으로만`, !/(최대 5억|1주택 3억|3억 원 —)/.test(shownTxt) && /보증해 주는 금액의 상한이지 대출금 상한이 아니에요/.test(shownTxt));
      const t = X.run({ deposit: 60000, code: '11680', houses: 1, income: 5000, rate: 4.5 }, E), want = t.value.rows.map(r => r.pending ? (r.ok === false ? '어려워요' : r.cap ? '상한 ' + J.man(r.cap) : '공식 기준 확인 중') : r.ok ? J.man(r.limit) : '어려워요');
      check(`${W}px 화면 표 한도 = 도구(${want.join(', ')})`, JSON.stringify(cells) === JSON.stringify(want), cells);
      check(`${W}px 가로 넘침 없음`, (await p.evaluate(() => document.documentElement.scrollWidth)) <= W);
      check(`${W}px 스크립트 오류 없음`, !errs.length, errs);
      await ctx.close();
    }
  } catch (e) { fail++; console.log('  실패: 예외', e.message); }
  await br.close(); srv.close(); console.log(`jeonse-guar-tool: ${pass}개 통과, ${fail}개 실패`); process.exit(fail ? 1 : 0);
});
