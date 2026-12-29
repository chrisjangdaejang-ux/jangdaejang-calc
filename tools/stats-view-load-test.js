/* 통계 화면(/stats/) '바로 보기' — 화면이 실제로 받는 파일만, 화면과 같은 순서로 불러 멈추지 않는지(require 없이).
   12/30: 비서 도구 파일이 이 화면에 없는 도구(부대비용)를 고치려다 멈춰 '계산 도구를 불러오지 못했어요'만 나오던 것(12/26~) — node 시험은 빠진 파일을 require 로 채워 못 잡음.
   실행: node tools/stats-view-load-test.js · 실제 공개 자료까지: LIVE=1 node tools/stats-view-load-test.js [시군구코드] */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), A = path.join(__dirname, '..', 'assets');
let ok = 0, bad = 0; const T = (n, c, x) => { if (c) ok++; else { bad++; console.log('  실패:', n, x === undefined ? '' : String(x).slice(0, 300)); } };
const rd = f => fs.readFileSync(path.join(A, f), 'utf8'), hub = rd('stats-hub.js');
const list = [...hub.slice(hub.indexOf('const TOOL_JS = ['), hub.indexOf('];', hub.indexOf('const TOOL_JS = ['))).matchAll(/'([a-z0-9-]+\.js)\?v=\d+'/g)].map(m => m[1]);
const page = [...fs.readFileSync(path.join(__dirname, '..', 'stats', 'index.html'), 'utf8').matchAll(/assets\/([a-z0-9-]+\.js)\?v=\d+/g)].map(m => m[1]).filter(f => /^(stats-catalog|volume-core)\.js$/.test(f));
const w = { console: { log() {}, warn() {}, error() {}, info() {} }, setTimeout, clearTimeout, URL, URLSearchParams, Intl, TextDecoder, TextEncoder, AbortController, Response, DecompressionStream: global.DecompressionStream, Blob, performance, crypto: globalThis.crypto, location: { pathname: '/jangdaejang-calc/stats/', href: 'https://chrisjangdaejang-ux.github.io/jangdaejang-calc/stats/', search: '', hash: '', origin: 'https://chrisjangdaejang-ux.github.io' }, navigator: { userAgent: '' }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, addEventListener() {}, removeEventListener() {} };
w.window = w; w.self = w; w.document = { readyState: 'complete', getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }), head: { appendChild() {} }, body: { appendChild() {} }, documentElement: { dataset: {} } };
const get = u => new Promise((k, no) => require('child_process').execFile('curl', ['-sfL', '--compressed', new URL(String(u), w.location.href).href], { encoding: 'buffer', maxBuffer: 1 << 28 }, (e, o) => (e ? no(e) : k(o))));   // 시험 환경의 연결 설정을 그대로 쓰도록 curl
w.fetch = u => (process.env.LIVE ? get(u).then(b => new Response(b)) : Promise.reject(Error('net')));
vm.createContext(w);
T('목록을 읽음', list.length > 20 && list.includes('assistant-tools.js') && page.includes('stats-catalog.js'), list.length);
for (const f of page.concat(list)) { let e = null; try { vm.runInContext(rd(f), w, { filename: f }); } catch (x) { e = x; } T('멈춤 없이 불러옴: ' + f, !e, e && e.stack); }
const C = w.JDJ_STATS_CAT, K = w.JDJ_ATOOLS;
T('계산 도구·자료 창구가 만들어짐', !!(K && w.JDJ_STATS_ENV));
(async () => {
  if (K && C) {
    const V = C.ITEMS.filter(i => i.v); T("'바로 보기' 통계가 있음", V.length > 20, V.length);
    for (const it of V) T('화면에 있는 도구: ' + it.t, C.usable(it, K.TOOLS), it.v);
    if (process.env.LIVE) { const g = process.argv[2] || '11680', E = w.JDJ_STATS_ENV.make({ json: async u => { try { return JSON.parse(await get(u)); } catch (e) { return null; } } }); await E.ready();
      const s = E.sggList.find(x => x.code === g), r = { code: g, gn: s.name, sdn: s.sido, sds: s.short, st: '강남' }; let n = 0;
      for (const it of V) { let x = null, e = ''; try { x = await K.run(C.callOf(it.v, r), E); } catch (z) { e = z.message; } const m = C.model(x); if (m) n++; else console.log('  값 없음:', it.t, '|', e || C.whyText(x), '|', JSON.stringify(x && { why: x.why, need: x.need, v: x.value }).slice(0, 200)); }
      console.log(`실제 자료(${s.sido} ${s.name}): ${n}/${V.length} 값 나옴`); }
  }
  console.log(`통계 바로 보기 불러오기: 통과 ${ok}, 실패 ${bad}`); process.exit(bad ? 1 : 0);
})();
