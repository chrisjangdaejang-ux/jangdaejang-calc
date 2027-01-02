/* 대출 한도 PC 화면(입력 | 결과 두 칸) — 핵심 숫자 줄이 한 줄 세 칸(assets/result.css)이면 결과 칸 466px 안에서 한 칸 150px 라
   '연소득 +1억 2,200만 원'(금액은 줄바꿈 안 되는 칸)이 칸 밖으로 나가 화면이 옆으로 6px 밀림 — 12/24 화면 실사용 시험(tools/page-sweep/loan-sweep.js L38)
   서울 15억 · 연소득 2,900만 · 다른 대출 480만 · 5.5% → 1280px 에서 가로 넘침 없어야 함.  실행: node tools/loan-keys-fit-test.js */
require('./verdict.js');   // 못 받음·브라우저 없음을 통과로 세지 않음
const fs = require('fs'), path = require('path'), http = require('http'), assert = require('assert');
const ROOT = path.join(__dirname, '..');
const page = fs.readFileSync(path.join(ROOT, 'loan', 'index.html'), 'utf8');
assert(/@media\(min-width:881px\)\{body:not\(\.rtop\) \.rf-keys\.rf-keys\{grid-auto-flow:row;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)\}/.test(page), 'loan/: PC 두 칸일 때 핵심 숫자 줄은 두 칸이어야 함');
let pw = null; try { pw = require('playwright'); } catch (e) {}
if (!pw) { console.log('loan-keys-fit: 규칙 검사 통과 (playwright 없어 화면 검사 건너뜀)'); process.exit(0); }
const TY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (!u.startsWith('/jangdaejang-calc/')) { r.writeHead(404); return r.end(); }
  let f = path.join(ROOT, u.slice(18)); if (u.endsWith('/')) f = path.join(f, 'index.html');
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
});
srv.listen(0, '127.0.0.1', async () => {
  const b = await pw.chromium.launch(); let bad = 0;
  try {
    for (const W of [1024, 1280, 1440]) {
      const c = await b.newContext({ viewport: { width: W, height: 900 }, serviceWorkers: 'block' });
      await c.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
      const p = await c.newPage();
      await p.goto(`http://127.0.0.1:${srv.address().port}/jangdaejang-calc/loan/`, { waitUntil: 'load' });
      await p.waitForFunction(() => document.querySelectorAll('#sido option').length > 2, null, { timeout: 8000 });
      await p.selectOption('#sido', '11000');   // 지역 자료 없이(지역 묶음) 서울
      for (const [k, v] of [['price', '150000'], ['income', '2900'], ['debt', '480'], ['rate', '5.5']]) { await p.fill('#' + k, v); await p.dispatchEvent('#' + k, 'input'); }
      await p.waitForTimeout(300);
      const r = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, v: [...document.querySelectorAll('.rf-keys .v')].map(e => e.scrollWidth - e.clientWidth), big: (document.querySelector('#res .big') || {}).textContent }));
      if (!r.big || r.sw > r.cw + 1 || r.v.some(x => x > 1)) { bad++; console.log('✗', W, JSON.stringify(r)); }
      await c.close();
    }
  } catch (e) { bad++; console.log('시험 오류', e.message); }
  await b.close(); srv.close();
  if (bad) { console.log('loan-keys-fit: 실패 ' + bad); process.exit(1); }
  console.log('loan-keys-fit: 1024·1280·1440px 대출 결과 핵심 숫자 줄 가로 넘침 없음 — 통과');
  process.exit(0);
});
