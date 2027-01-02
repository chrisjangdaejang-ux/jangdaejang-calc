/* 전월세 갈아타는 타이밍(switch/timing/) 동네 시세 보증금 구간 되살리기 시험 — node tools/tmove-mkdep-test.js
   12/26 화면 실사용 시험(tools/page-sweep/switch-sweep.js)에서 찾음: 저장할 때 '자동으로 고른 보증금 구간'까지 '사람이 고름'으로 되살려,
   다음에 들어와 월세(보증금 2,000만·월 70만)로 바꿔도 동네 시세가 계속 '전세(월세 없음)'로 묶였음.
   ① 자동 구간으로 저장된 것(dt 없음) → 새 집 조건에 맞춰 다시 고름  ② 사람이 고른 구간(dt:1) → 그대로 둠  ③ 예전 저장(dt 칸 없음)도 ①처럼 */
'use strict';
require('./verdict.js');   // 못 받음·브라우저 없음을 통과로 세지 않음
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.join(__dirname, '..');
let pw = null; try { pw = require('playwright'); } catch (e) {}
if (!pw) { console.log('playwright 없음 — 건너뜀'); process.exit(0); }
const TY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/jangdaejang-data/data/index.json') { r.writeHead(200, { 'content-type': 'application/json' }); return r.end(JSON.stringify({ sido: [{ id: 's00', name: '서울특별시', short: '서울' }], sgg: { 11710: { sido: '서울특별시', name: '송파구' } } })); }
  if (!u.startsWith('/jangdaejang-calc/')) { r.writeHead(404); return r.end(); }
  let f = path.join(ROOT, u.slice(18)); if (u.endsWith('/')) f = path.join(f, 'index.html');
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
});
let fail = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fail++; console.log('실패: ' + msg); } else console.log('  ok  ' + msg); };
const saved = mk => JSON.stringify({ v: { kind: 'wolse', mLeft: '6', c_dep: '1000', c_rent: '60', n_dep: '2000', n_rent: '70' }, e: 'none', home: '', mk, t: '2026-12-26' });
srv.listen(0, '127.0.0.1', async () => {
  const base = `http://127.0.0.1:${srv.address().port}/jangdaejang-calc/switch/timing/`;
  const br = await pw.chromium.launch();
  const run = async (mk) => {
    const ctx = await br.newContext({ viewport: { width: 360, height: 800 }, serviceWorkers: 'block' });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await ctx.addInitScript(s => { try { localStorage.setItem('jdj_tmv', s); } catch (e) {} }, saved(mk));
    const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(base, { waitUntil: 'load' });
    await p.waitForFunction(() => document.querySelector('#cards .cd'), null, { timeout: 15000 });
    await p.waitForTimeout(800);
    const r = await p.evaluate(() => ({ v: document.getElementById('mkDep').value, t: document.getElementById('mkDep').selectedOptions[0].textContent }));
    await ctx.close(); return Object.assign(r, { errs });
  };
  try {
    let r = await run({ k: 'a', a: '40-59', dp: '7', dt: 0, g0: '', d0: '', g1: '', d1: '' });
    ok(r.v !== '7' && /1,500~3,000/.test(r.t), `① 자동으로 고른 '전세' 구간 저장 → 월세 2,000만/70만이면 다시 고름(지금: ${r.t})`);
    r = await run({ k: 'a', a: '40-59', dp: '7', dt: 1, g0: '', d0: '', g1: '', d1: '' });
    ok(r.v === '7', `② 사람이 고른 구간(dt:1)은 그대로(지금: ${r.t})`);
    r = await run({ k: 'a', a: '40-59', dp: '7', g0: '', d0: '', g1: '', d1: '' });
    ok(r.v !== '7', `③ 예전 저장(dt 칸 없음)도 새 집 조건으로 다시 고름(지금: ${r.t})`);
    ok(!r.errs.length, '페이지 오류 없음 ' + (r.errs[0] || ''));
  } catch (e) { fail++; console.log('시험 오류: ' + e.message); }
  await br.close(); srv.close();
  console.log(fail ? `\n실패 ${fail}/${n}` : `\n모두 통과 ${n}`);
  process.exit(fail ? 1 : 0);
});
