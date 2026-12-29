/* 바닥글 링크 — 글자를 누르면 반드시 그 링크가 눌리는지(12/29: 넓힌 누름 칸끼리 겹쳐 전화번호를 눌렀는데 카카오톡·메일이 열리던 문제). 실행: PLAYWRIGHT_PATH=… node tools/foot-tap-test.js
   글자 줄마다 9곳을 짚어 봄 + 체크칸이 찌그러지지 않았는지(전월세 '신혼부부'가 9픽셀이던 문제) */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), R = path.join(__dirname, '..');
let pw; try { pw = require(process.env.PLAYWRIGHT_PATH || 'playwright'); } catch (e) { console.log('playwright 없음 — 건너뜀'); process.exit(0); }
const T = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const S = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(R, p); if (!f.startsWith(R) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
const probe = () => {
  document.querySelectorAll('details').forEach(d => { if (d.querySelector('.bizinfo') || d.closest('footer,.foot')) d.open = true; });   // 홈은 사업자 정보가 접혀 있음
  const o = []; let n = 0;
  for (const e of document.querySelectorAll('body>footer a,body>.foot a,.bizinfo a')) {
    if (!e.checkVisibility()) continue; e.scrollIntoView({ block: 'center', behavior: 'instant' });
    const g = document.createRange(); g.selectNodeContents(e);
    for (const r of g.getClientRects()) { if (r.width < 2) continue; for (const x of [.1, .5, .9]) for (const y of [.2, .5, .8]) { n++; const h = document.elementFromPoint(r.x + r.width * x, r.y + r.height * y); if (!h || h.closest('a') !== e) o.push(e.textContent.trim().slice(0, 14) + ' ← ' + (h ? (h.closest('a') || h).textContent.trim().slice(0, 14) : '화면 밖')); } }
  }
  document.querySelectorAll('input[type=checkbox],input[type=radio]').forEach(c => { if (!c.checkVisibility({ checkOpacity: true })) return; const r = c.getBoundingClientRect(); n++; if (r.width < 12 || r.height < 12) o.push('체크칸 찌그러짐 #' + c.id + ' ' + Math.round(r.width) + '×' + Math.round(r.height)); });
  return { n, bad: [...new Set(o)] };
};
S.listen(0, async () => {
  const b = await pw.chromium.launch(); let n = 0, bad = 0, caught = 0; const q = [];
  for (const w of [320, 360, 412, 1280]) for (const pg of ['', 'check/', 'chungyak/', 'mine/', 'jeonse/', 'loan/', 'about/']) q.push([pg, w]);
  for (const w of [320, 360, 390, 412]) q.push(['check/', w, 1]);   // 고장 넣기: 글자를 위로 올린 것을 되돌리면 잡아야 함(글꼴이 달라도 겹치도록 누름 칸을 더 키움)
  const work = async () => { while (q.length) {
    const [pg, w, mut] = q.shift(), c = await b.newContext({ viewport: { width: w, height: 800 }, serviceWorkers: 'block' }), p = await c.newPage();
    await p.route(/^https:/, r => r.fulfill({ status: 404, body: '' })); await p.goto(`http://127.0.0.1:${S.address().port}/${pg}`); await p.waitForSelector('.bizinfo', { state: 'attached', timeout: 20000 }); await p.waitForTimeout(700);
    if (mut) await p.evaluate(() => document.querySelectorAll('.tapt').forEach(t => { t.style.cssText = 'white-space:nowrap'; }) || document.head.insertAdjacentHTML('beforeend', '<style>.bizinfo a::after{height:120px!important}</style>'));
    const v = await p.evaluate(probe); await c.close();
    if (mut) { if (v.bad.length) caught++; continue; }
    n += v.n; if (v.bad.length || v.n < 20) { bad++; console.log('  실패 [' + (pg || '홈') + ' ' + w + '] ' + (v.bad.join(' | ') || '잰 곳 ' + v.n)); }
  } };
  await Promise.all([work(), work(), work(), work()]);
  if (!caught) { bad++; console.log('  실패: 일부러 넣은 고장을 네 폭 모두에서 잡지 못함'); }
  console.log(`foot-tap: ${n}곳 확인 · ${bad} 실패 · 넣은 고장 ${caught}폭에서 잡음`); await b.close(); process.exit(bad ? 1 : 0);
});
