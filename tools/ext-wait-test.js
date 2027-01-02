/* 바깥 서버(글꼴·방문 집계·지도·공유)가 답이 없을 때도 화면이 멈추지 않는지 — 실제 브라우저로 확인
   node tools/ext-wait-test.js          주요 화면(자동 시험용)      --all  모든 종류의 화면     --part=1/3  나눠 돌리기     --only=map/,ask/
   '답이 안 옴' = 연결은 됐는데 끝나지 않음(막힌 것보다 나쁨). 운영 서버는 부르지 않음(바깥 주소는 모두 붙잡음) */
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process'), ROOT = path.join(__dirname, '..');
let pw = null; try { pw = require('playwright'); } catch (e) { try { pw = require(process.env.PLAYWRIGHT_PATH || '/opt/npm-tools/node_modules/playwright'); } catch (e2) {} }
if (!pw || !fs.existsSync(pw.chromium.executablePath())) { console.log('브라우저 없음 — 건너뜀'); process.exit(0); }
const arg = k => (process.argv.find(a => a.startsWith('--' + k + '=')) || '').split('=').slice(1).join('='), ALL = process.argv.includes('--all');
/* 지도 회사 주소가 답이 없을 때의 지도 표시는 assets/map-engine.js 를 고치는 다른 PR 에서 봄 — 여기서는 시작하는지와 누를 것만 */
const MAPW = /const WAIT = /.test(fs.readFileSync(path.join(ROOT, 'assets/map-engine.js'), 'utf8')) ? /^$^/ : /^map\//;   // 그 PR 이 합쳐지면 지도 표시까지 저절로 봄
const KEY = ['', 'map/', 'assistant/', 'check/', 'mine/', 'jeonse/'];
/* 모든 종류: 바깥 글꼴 줄이 있는 화면 전부 + 같은 틀로 만든 화면(구역·지역 등)은 폴더마다 하나 */
function pages() { const L = cp.execFileSync('git', ['-C', ROOT, 'ls-files', '-z', '*.html'], { maxBuffer: 1 << 28 }).toString().split('\0').filter(Boolean), out = [], tpl = new Map();
  L.forEach(f => { if (/^tools\//.test(f)) return; const s = fs.readFileSync(path.join(ROOT, f), 'utf8'), u = f.replace(/index\.html$/, ''); if (/fonts\.googleapis\.com\/css2/.test(s)) out.push(u); else { const k = f.split('/').slice(0, 2).join('/') + (/aplus\.css/.test(s) ? 'a' : 'b'); if (f.split('/').length > 2 && !tpl.has(k)) { tpl.set(k, 1); out.push(u); } } }); return out; }
(async () => {
  let P = arg('only') ? arg('only').split(',') : ALL ? pages() : KEY; const [i, n] = (arg('part') || '1/1').split('/').map(Number); P = P.filter((x, k) => k % n === i - 1);
  const S = require('./e2e/server'), srv = await S.start(0), base = `http://127.0.0.1:${srv.address().port}/jangdaejang-calc/`, b = await pw.chromium.launch(), bad = [], rows = [];
  const see = async (u, mode) => { const c = await b.newContext({ viewport: { width: 412, height: 915 }, serviceWorkers: 'block' }), host = new Map(); await c.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => { const h = new URL(r.request().url()).host; host.set(h, (host.get(h) || 0) + 1); return mode === '막힘' ? r.abort() : undefined; });
    const p = await c.newPage(); let dcl = 0; const t = Date.now(); p.on('domcontentloaded', () => { dcl = dcl || Date.now() - t; }); p.goto(base + encodeURI(u), { waitUntil: 'commit', timeout: 20000 }).catch(() => {});
    for (let k = 0; k < 50 && !dcl; k++) await new Promise(z => setTimeout(z, 200)); await new Promise(z => setTimeout(z, /map|villa\/zone/.test(u) ? 9500 : 3500));
    const v = await Promise.race([p.evaluate(() => { const vis = e => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2; }; return { txt: document.body ? document.body.innerText.replace(/\s+/g, '').length : 0, btn: [...document.querySelectorAll('button,a[href],select,input')].filter(vis).length, pin: document.querySelectorAll('.jm-b').length }; }).catch(() => null), new Promise(z => setTimeout(() => z(null), 6000))]);
    await c.close().catch(() => {}); return Object.assign({ dcl, hosts: [...host.keys()] }, v || { txt: 0, btn: 0, pin: 0 }); };
  const Q = P.slice(); await Promise.all(Array.from({ length: +(process.env.PAR || 4) }, async () => { while (Q.length) { const u = Q.shift(), a = await see(u, '막힘'), h = await see(u, '답 없음'), why = []; if (!a.dcl) why.push('막힌 때도 안 열림'); if (!h.dcl) why.push('프로그램이 시작되지 않음'); else { if (h.btn < a.btn * 0.8) why.push(`누를 것 ${a.btn}→${h.btn}`); if (!MAPW.test(u) && h.txt < a.txt * 0.8) why.push(`글자 ${a.txt}→${h.txt}`); if (!MAPW.test(u) && a.pin > 3 && h.pin < a.pin * 0.5) why.push(`지도 표시 ${a.pin}→${h.pin}`); }
    rows.push(u); if (why.length) bad.push([u || '(홈)', why.join(' · '), h.hosts.join(' ')]); } }));
  await b.close(); srv.close(); bad.sort().forEach(x => console.log('  실패: ' + x.join(' | '))); const C = {}; bad.forEach(x => { const k = x[1].replace(/\d+/g, 'N'); C[k] = (C[k] || 0) + 1; });
  console.log(`바깥 서버가 답이 없을 때: 화면 ${rows.length}개 · 멈추거나 비는 곳 ${bad.length}` + (bad.length ? ' ' + JSON.stringify(C) : '')); process.exit(bad.length || rows.length !== P.length ? 1 : 0);
})().catch(e => { console.log('실패: ' + e.stack); process.exit(1); });
