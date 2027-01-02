/* 지도 회사 주소가 답이 없거나 늦을 때(끊김·답 없음·3초·10초) 지도 표시·까닭·검색이 나오는지 — 실제 브라우저. node tools/map-wait-test.js (MW_SHOTS=폴더 면 사진) */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), ROOT = path.join(__dirname, '..'), FIX = path.join(__dirname, 'fixtures', 'map-sheet'), E = fs.readFileSync(path.join(ROOT, 'assets/map-engine.js'), 'utf8');
let ok = 0, bad = 0; const t = (n, c, x) => { c ? ok++ : bad++; console.log((c ? '통과: ' : '실패: ') + n + (c ? '' : ' ' + JSON.stringify(x))); };
t('기다리는 시간이 정해져 있음(10초보다 짧음)', /const WAIT = (\d+);/.test(E) && +/const WAIT = (\d+);/.exec(E)[1] < 10000 && /within\(kakaoSdk\(\), WAIT\)/.test(E));
let pw = null; try { pw = require('playwright'); } catch (e) { try { pw = require(process.env.PLAYWRIGHT_PATH || '/opt/npm-tools/node_modules/playwright'); } catch (e2) {} }
if (!pw || !fs.existsSync(pw.chromium.executablePath())) { console.log('브라우저 없음 — 화면 확인 건너뜀'); process.exit(bad ? 1 : 0); }
const TY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' }, sleep = ms => new Promise(z => setTimeout(z, ms));
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); let f = null; if (u.startsWith('/jangdaejang-calc/')) { f = path.join(ROOT, u.slice(18)); if (u.endsWith('/')) f = path.join(f, 'index.html'); } else if (u.startsWith('/jangdaejang-data/data/')) f = path.join(FIX, u.slice(23)); if (!f || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
/* 늦게라도 답이 오는 지도 회사 흉내: 부르는 모든 이름에 빈 답(어느 지도로 그렸는지만 봄) */
const FAKE = `(function(){var P=function(){return new Proxy(function(){},{get:function(t,k){if(k==='load')return function(f){setTimeout(f,0)};if(k===Symbol.toPrimitive)return function(){return 1};if(k==='then')return undefined;if(k==='prototype')return t.prototype;if(k==='getLat')return function(){return 37.56};if(k==='getLng')return function(){return 127.01};if(k==='getLevel')return function(){return 3};return P()},apply:function(){return P()},construct:function(){return P()}})};window.kakao={maps:P()}})();`;
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
(async () => {
  await new Promise(k => srv.listen(0, '127.0.0.1', k)); const b = await pw.chromium.launch();
  for (const [w, h] of [[412, 915], [1366, 900]]) for (const [m, late, tile] of [['끊김', -1, 1], ['답 없음', null, 1], ['3초 늦음', 3000, 1], ['10초 늦음', 10000, 1], ['답 없음 · 배경 그림도 없음', null, 0]]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' }), p = await c.newPage(), er = []; p.on('pageerror', e => er.push(e.message));
    await c.route(/^https?:\/\/(?!127\.0\.0\.1)/, async r => { const u = r.request().url(); if (/dapi\.kakao\.com/.test(u)) { if (late === -1) return r.abort(); if (late == null) return; await sleep(late); return r.fulfill({ status: 200, contentType: 'text/javascript', body: FAKE }).catch(() => {}); } if (/tile\.openstreetmap|api\.vworld/.test(u)) return tile ? r.fulfill({ status: 200, contentType: 'image/png', body: PNG }) : undefined; return r.abort(); });
    const T0 = Date.now(), tag = `${w} ${m}`, say = () => p.evaluate(() => (document.querySelector('.jm-note') || {}).textContent || '').catch(() => '');
    await p.goto(`http://127.0.0.1:${srv.address().port}/jangdaejang-calc/map/?lat=37.56045&lng=127.01673&z=17`, { waitUntil: 'commit' });
    if (late !== -1 && late !== 3000) { const w1 = await p.waitForFunction(() => /지도를 받고 있어요/.test((document.querySelector('.jm-note') || {}).textContent || ''), null, { timeout: 9000, polling: 100 }).then(() => 1).catch(() => 0); t(`${tag}: 기다리는 동안 까닭을 밝힘`, w1, await say()); }
    if (late === 3000) { await p.waitForFunction(() => document.documentElement.dataset.mapEngine, null, { timeout: 9000 }).catch(() => {}); t(`${tag}: 원래 지도로 그리고 알림 없음`, await p.evaluate(() => document.documentElement.dataset.mapEngine) === 'kakao' && !(await say()), [await p.evaluate(() => document.documentElement.dataset.mapEngine || ''), await say()]); await c.close(); continue; }
    const pin = await p.waitForSelector('.jm-b', { timeout: 11000 }).then(() => Date.now() - T0).catch(() => 0), n1 = await say(); t(`${tag}: 가격 표시가 나옴(${(pin / 1000).toFixed(1)}초)`, pin > 0 && pin < 10500, pin); t(`${tag}: 기본 지도로 바꾼 까닭을 밝힘`, /답하지 않아 기본 지도/.test(n1), n1);
    if (process.env.MW_SHOTS) await p.screenshot({ path: path.join(process.env.MW_SHOTS, `${w}-${m.replace(/\W+/g, '') || m}.png`.replace(/ /g, '_')) });
    await p.fill('#q', '청구e편한세상'); const hit = await p.waitForFunction(() => /청구e편한세상/.test((document.getElementById('sres') || {}).innerText || ''), null, { timeout: 8000 }).then(() => 1).catch(() => 0); t(`${tag}: 검색이 됨`, hit, await p.evaluate(() => document.getElementById('sres').innerText.slice(0, 120)));
    await sleep(late === 10000 ? 5500 : tile ? 5000 : 6500); const pins = await p.locator('.jm-b').count(), n2 = await say(); t(`${tag}: 잠시 뒤에도 표시가 그대로 · 알림은 ${tile ? '사라짐' : '배경 그림 까닭'}`, pins > 0 && (tile ? !n2 : /배경 그림을 아직 받지 못/.test(n2)), [pins, n2]);
    if (process.env.MW_SHOTS && !tile) await p.screenshot({ path: path.join(process.env.MW_SHOTS, `${w}-notile.png`) });
    t(`${tag}: 화면 오류 없음`, !er.length, er.slice(0, 2)); await c.close(); }
  await b.close(); srv.close(); console.log(`지도 회사 답 기다리기: ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('실패: ' + e.stack); process.exit(1); });
