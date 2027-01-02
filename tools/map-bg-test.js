/* 배경지도 미리 보기(?bg=v, 브이월드) — 실행: node tools/map-bg-test.js </dev/null   (화면까지: REAL=1 — 실제 공개 자료 + 가짜 타일)
   ① 표시가 없으면 지금 그대로: 키를 묻지 않음 ② 주소로 켜고 끄기, 탭 안에서 유지 ③ 키를 저장소 파일·주소·기기 저장소에 남기지 않음 ④ 키·그림을 못 받으면 이유를 말하고 지금 지도로
   ⑤ REAL=1: 켰을 때도 핀·선·단추가 같고 확대·이동·두 손가락 확대·내 위치가 됨.  브이월드 실제 그림은 이 시험이 보지 않음(가짜 타일) */
'use strict';
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..'), E = require('../assets/map-engine.js');
let pass = 0, fail = 0; const check = (n, ok, i) => { if (ok) pass++; else { fail++; console.log('  실패: ' + n + (i !== undefined ? ' ' + JSON.stringify(i).slice(0, 500) : '')); } };
const mem = () => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; }, m }; };
const src = fs.readFileSync(path.join(ROOT, 'assets/map-engine.js'), 'utf8'), cfg = fs.readFileSync(path.join(ROOT, 'assets/config.js'), 'utf8');
{ const s = mem(); check('표시 없으면 꺼짐', E.bgWant('', s) === '' && E.bgWant('?k=bld', s) === ''); check('?bg=v 로 켜고 주소가 바뀌어도 그 탭에서 유지', E.bgWant('?k=bld&bg=v', s) === 'v' && E.bgWant('?z=12', s) === 'v');
  check('?bg=off 로 끔', E.bgWant('?bg=off', s) === '' && E.bgWant('', s) === ''); check('다른 글자·막힌 저장소', E.bgWant('?bg=vv', mem()) === '' && E.bgWant('?bg=v', null) === 'v' && E.bgWant('', null) === ''); }
check('기본 지도 고르기 그대로(카카오)', E.plan({ KAKAO_JS_KEY: 'k', MAP_ENGINE: '', VWORLD_KEY: '' }).kind === 'kakao' && /\n  MAP_ENGINE: '',/.test(cfg) && /\n  VWORLD_KEY: '',/.test(cfg));
check('지도 키를 기기에 저장하지 않음', !/(setItem)\([^)]*key/i.test(src) && (src.match(/setItem\(/g) || []).length === 1);
if (process.env.REAL !== '1') { console.log(`map-bg: ${pass} 통과 · ${fail} 실패 (화면은 REAL=1)`); process.exit(fail ? 1 : 0); }
const PW = (() => { for (const n of ['playwright', process.env.PLAYWRIGHT_PATH, '/opt/npm-tools/node_modules/playwright']) { try { if (n) return require(n); } catch (e) {} } })();
const KEY = 'AAAAAAAA-BBBB-CCCC-DDDD-000000000000', PNG = (() => { const z = require('zlib'), crc = b => { let c, r = -1; for (const x of b) { c = (r ^ x) & 255; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xEDB88320 : c >>> 1; r = (r >>> 8) ^ c; } return (r ^ -1) >>> 0; }, ch = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), c = Buffer.alloc(4); l.writeUInt32BE(d.length); c.writeUInt32BE(crc(b)); return Buffer.concat([l, b, c]); }; const h = Buffer.alloc(13); h.writeUInt32BE(256, 0); h.writeUInt32BE(256, 4); h[8] = 8; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch('IHDR', h), ch('IDAT', z.deflateSync(Buffer.alloc(257 * 256, 220))), ch('IEND', Buffer.alloc(0))]); })();
(async () => {
  const S = require('./e2e/server.js'), srv = await S.start(8821), b = await PW.chromium.launch(), base = 'http://127.0.0.1:8821/jangdaejang-calc/';
  const open = async (u, w, mode) => {
    const c = await b.newContext({ viewport: { width: w, height: 844 }, isMobile: w < 760, hasTouch: w < 760, serviceWorkers: 'block', geolocation: { latitude: 37.5247, longitude: 127.0473 }, permissions: ['geolocation'] }), p = await c.newPage(); p.errs = []; p.vw = []; p.keyq = 0; p.on('pageerror', e => p.errs.push(e.message));
    await c.route(x => x.hostname !== '127.0.0.1', r => { const x = r.request().url(); if (/action=vwKey/.test(x)) { p.keyq++; return mode === 'nokey' ? r.abort() : r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, key: KEY }) }); } if (/api\.vworld\.kr/.test(x)) { p.vw.push(x); return mode === 'notile' ? r.abort() : r.fulfill({ status: 200, contentType: 'image/png', body: PNG }); } return r.abort(); });
    await p.goto(base + u); await p.waitForFunction(() => document.querySelectorAll('#map .jm-b').length > 0, null, { timeout: 40000 }).catch(() => p.errs.push('핀 없음')); let l = ''; for (let i = 0; i < 20; i++) { await p.waitForTimeout(400); const t = await p.evaluate(() => document.getElementById('map').innerText); if (t === l) break; l = t; } return p;
  };
  const snap = p => p.evaluate(() => ({ eng: document.documentElement.dataset.mapEngine, pins: [...document.querySelectorAll('#map .jm-b')].map(e => e.innerText.replace(/\s+/g, ' ').trim()).sort(), btn: [...document.querySelectorAll('.mside button,#krow button,#mode button')].map(e => e.id || e.innerText.trim()), note: (document.getElementById('jmBg') || {}).innerText || '', url: location.href, ls: JSON.stringify(Object.assign({}, localStorage)) + JSON.stringify(Object.assign({}, sessionStorage)) }));
  let n = 0;
  for (const w of [390, 1280]) for (const u of ['map/', 'map/?lat=37.5247&lng=127.0473&z=16', 'map/?kd=v&lat=33.4996&lng=126.5312&z=14', 'map/?k=bld&us=h']) {
    const J = u.includes('?') ? '&' : '?', a = await open(u, w, 'ok'), A = await snap(a); check(`${w}px ${u}: 표시가 없으면 브이월드·키 요청 0`, !a.keyq && !a.vw.length && !A.note, [a.keyq, a.vw.length]); await a.context().close();
    const p = await open(u + J + 'bg=v', w, 'ok'), B = await snap(p); n++;
    check(`${w}px ${u}: 브이월드로 그림`, B.eng === 'leaflet:vworld' && p.vw.length > 3 && /브이월드/.test(B.note), [B.eng, p.vw.length, B.note]); check(`${w}px ${u}: 핀 ${A.pins.length}개 값·단추 같음`, A.pins.length > 0 && JSON.stringify([A.pins, A.btn]) === JSON.stringify([B.pins, B.btn]), [A.pins.length, B.pins.length]);
    check(`${w}px ${u}: 키가 주소·기기 저장소에 없음 · 오류 0`, !B.url.includes(KEY) && !B.ls.includes(KEY) && !p.errs.length, p.errs);
    const z0 = p.vw.length; await p.click('#zin'); await p.waitForTimeout(900); check(`${w}px ${u}: 확대하면 새 타일`, p.vw.length > z0); await p.click('#me').catch(() => {}); await p.waitForTimeout(900); check(`${w}px ${u}: 내 위치`, !p.errs.length, p.errs);
    if (w < 760) { const d = await p.context().newCDPSession(p), T = (t, g) => d.send('Input.dispatchTouchEvent', { type: t, touchPoints: g.map(([x, y], i) => ({ x, y, id: i })) }); const zz = () => p.evaluate(() => { const t = [...document.querySelectorAll('.leaflet-tile')].map(i => +(/Base\/(\d+)\//.exec(i.src) || [])[1]).filter(Boolean); return Math.max(...t); }), a0 = await zz(); await T('touchStart', [[170, 430], [220, 430]]); for (let k = 1; k <= 6; k++) await T('touchMove', [[170 - k * 22, 430], [220 + k * 22, 430]]); await T('touchEnd', []); await p.waitForTimeout(900); const a1 = await zz(); check(`${w}px ${u}: 두 손가락 확대`, a1 > a0 || a0 === 19, [a0, a1]); }
    await p.context().close();
  }
  for (const m of ['nokey', 'notile']) { const p = await open('map/?bg=v', 390, m), B = await snap(p); check(`${m}: 이유를 말하고 지금 지도로(빈 지도 아님)`, B.pins.length > 0 && /지금 지도로 보여 드려요/.test(B.note) && B.eng !== 'leaflet:vworld', [B.eng, B.note]); await p.context().close(); }
  await b.close(); srv.close(); console.log(`map-bg: ${pass} 통과 · ${fail} 실패 — 지도 화면 ${n}가지(가짜 타일)`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
