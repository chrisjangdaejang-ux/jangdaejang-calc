/* '맨 아래로' 화살표가 대화 글을 가리지 않는지(대표 12/29 11:43 ④) — 실제 크로미움에서 단추 자리와 겹치는 글자가 0인지 잼. 실행: PLAYWRIGHT_PATH=… node tools/toend-cover-test.js */
'use strict';
require('./verdict.js');   // 못 받음·브라우저 없음을 통과로 세지 않음
const http = require('http'), fs = require('fs'), path = require('path'), R = path.join(__dirname, '..');
let pw; try { pw = require(process.env.PLAYWRIGHT_PATH || 'playwright'); } catch (e) { console.log('playwright 없음 — 건너뜀'); process.exit(0); }
const T = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const S = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(R, p); if (!f.startsWith(R) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
S.listen(0, async () => {
  let ok = 0, bad = 0; const b = await pw.chromium.launch();
  for (const w of [360, 412, 1280]) for (const row of [true, false]) {
    const c = await b.newContext({ viewport: { width: w, height: 800 }, serviceWorkers: 'block' }), p = await c.newPage();
    await p.route(/^https:/, r => r.fulfill({ status: 404, body: '' }));
    await p.goto(`http://127.0.0.1:${S.address().port}/assistant/`); await p.waitForSelector('#chat .gch-log', { timeout: 30000 }); await p.waitForTimeout(2500);
    const v = await p.evaluate(async row => {
      const log = document.querySelector('#chat .gch-log'); for (let i = 0; i < 40; i++) { const d = document.createElement('div'); d.className = 'gb bot'; d.textContent = '전세 시세는 최근 계약을 기준으로 말씀드려요. '.repeat(6); log.appendChild(d); }
      const st = document.createElement('style'); st.textContent = row ? '' : '#chat .gch-in .tb-qb{display:none!important}'; document.head.appendChild(st);
      window.scrollTo(0, Math.max(0, document.documentElement.scrollHeight / 2)); dispatchEvent(new Event('scroll')); dispatchEvent(new Event('resize')); await new Promise(r => setTimeout(r, 900));
      const e = document.getElementById('toEnd'), z = e.getBoundingClientRect(), bar = document.querySelector('#chat .gch-in').getBoundingClientRect(); if (e.hidden) return { hidden: true };
      let cover = 0; document.querySelectorAll('#chat .gch-log .gb').forEach(g => { const rg = document.createRange(); rg.selectNodeContents(g); for (const x of rg.getClientRects()) if (x.left < z.right && x.right > z.left && x.top < z.bottom && x.bottom > z.top && z.top < bar.top) cover++; });
      const inp = document.getElementById('gcIn').getBoundingClientRect(), hit = document.elementFromPoint((z.left + z.right) / 2, (z.top + z.bottom) / 2);
      return { cover, inBar: z.top >= bar.top - 1 && z.bottom <= bar.bottom + 1, input: z.bottom <= inp.top + 1 || z.left >= inp.right || z.right <= inp.left, click: !!hit && (hit === e || e.contains(hit)), z: [z.top, z.bottom], bar: [bar.top, bar.bottom] };
    }, row);
    const good = v.cover === 0 && v.inBar && v.input && v.click; if (good) ok++; else { bad++; console.log('  실패', w, row ? '버튼 줄 있음' : '버튼 줄 없음', JSON.stringify(v)); }
    if (process.env.SHOT && w === 412) await p.screenshot({ path: process.env.SHOT + (row ? '1' : '0') + '.png' }); await c.close();
  }
  console.log(`toend-cover: ${ok} 통과 · ${bad} 실패`); await b.close(); process.exit(bad ? 1 : 0);
});
