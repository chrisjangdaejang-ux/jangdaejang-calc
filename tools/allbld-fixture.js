/* 전국 건물 시험용 가짜 표본(실제 건물·실제 지번 아님 — 번지 9000번대는 지어낸 것) + 시험 서버. tools/allbld-test.js · tools/allbld-e2e-test.js 가 함께 씀 */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib'), C = require('../assets/allbld-core.js');
const ROOT = path.join(__dirname, '..'), AT = { lat: 37.5243, lng: 127.0487 }, BJ = '1168010400';       // 강남구 청담동 자리
const KEEP = ['id', 'pnu', 'k', 'nm', 'use', 'str', 'yr', 'plat', 'ba', 'tot', 'bcr', 'far', 'h', 'fu', 'fd', 'p', 'm', 'q', 'st', 'lt'];      // m 을 일부러 가운데에 — 칸 자리를 숫자로 고정하지 않았는지 함께 봄
const TX = Math.floor(C.wx(AT.lng)), TY = Math.floor(C.wy(AT.lat)), U = Math.floor((C.wx(AT.lng) - TX) * 4096), V = Math.floor((C.wy(AT.lat) - TY) * 4096);
const sq = (x, y, w, h) => [x, y, x, y + h, x + w, y + h, x + w, y];
/** 표본 칸: 가운데(U, V)에 이름 붙은 건물 몇 동 + 둘레에 채우는 건물 n동 */
function sample(n) {
  const r = [], s = [], add = (o, x, y, p) => { const L = C.toLL(TX, TY, x, y), st = o.st || (o.lot[0] === '산' ? '2' : '1'), pnu = o.pnu === undefined ? C.rowKey(BJ, st, o.lot) : o.pnu;
    r.push([o.id, pnu, o.k, o.nm || '', o.use || '', '', o.yr || null, o.plat || null, o.ba || null, o.tot || null, null, null, null, o.fu || null, o.fd || null, p, o.m || null, o.q || 0, st, C.sure(st) ? '' : o.lot]);
    s.push([o.id, pnu.slice(0, 10) || BJ, o.lot, o.nm || '', +L.lng.toFixed(6), +L.lat.toFixed(6), o.k, o.dong || '', st]); };
  for (const [i, dx] of [[1, -120], [2, -80], [3, -40]]) add({ id: 'A' + i, lot: '9001', k: 'apt', nm: `가짜아파트 10${i}동`, use: '아파트', yr: 2004, fu: 15, fd: 2, tot: 9876.5, ba: 700, plat: 21000 }, U + dx + 13, V - 90, sq(U + dx, V - 120, 26, 60));
  add({ id: 'V1', lot: '9002-3', k: 'villa', nm: '가짜빌라', use: '다세대주택', yr: 1998, fu: 4, fd: 1, tot: 620.4, ba: 160, plat: 264 }, U + 50, V - 90, sq(U + 36, V - 104, 28, 28));
  add({ id: 'N1', lot: '9003', k: 'none', yr: 1987, fu: 2, tot: 140.2, plat: 120 }, U + 13, V + 13, sq(U, V, 26, 26));                                                                   // 용도 빈칸·거래 없음
  add({ id: 'B1', lot: '9004-1', k: 'bld', nm: '아주아주아주아주긴이름의가짜근린생활시설복합빌딩 별관동', use: '제2종근린생활시설', yr: 2019, fu: 7, fd: 3, tot: 3210, ba: 410.25, plat: 655.1 }, U + 56, V + 20, [U + 50, V, U + 50, V + 40, U + 90, V + 40, U + 90, V, U + 78, V, U + 78, V + 26, U + 62, V + 26, U + 62, V]);   // ㄷ자
  add({ id: 'Q1', lot: '9005', k: 'none', q: 1 }, U - 50, V + 20, sq(U - 51, V + 19, 2, 2));                                                                                               // 모양이 깨져 자리만
  add({ id: 'O1', lot: '산9-1', k: 'house', use: '단독주택', pnu: '2811010100200090001', yr: 1975, fu: 1, tot: 66, dong: '서울특별시 강남구 청담동' }, U - 90, V + 20, sq(U - 100, V + 10, 20, 20));      // 없어진 법정동코드(색인에 원본 법정동명) — 이어받은 구에 같은 이름 동이 있음
  add({ id: 'O2', lot: '9011', k: 'none', pnu: '2811010300190110000', yr: 1966, dong: '인천광역시 중구 옛마을동' }, U - 120, V + 90, sq(U - 130, V + 80, 20, 20));                                  // 이름표에도 없는 동
  add({ id: 'M1', lot: '9006', k: 'fac', nm: '가짜떨어진공장', use: '공장', yr: 2001, fu: 2, tot: 900, m: [sq(U + 40, V + 70, 24, 24)] }, U + 12, V + 82, sq(U, V + 70, 24, 24));                       // 떨어진 두 동이 한 건물
  add({ id: 'H1', lot: '9007', k: 'bld', nm: '가짜안마당건물', use: '업무시설', yr: 2010, fu: 5, tot: 4000, m: [sq(U - 64, V + 66, 28, 28)] }, U - 74, V + 80, sq(U - 80, V + 50, 60, 60));                 // 가운데가 뚫린 건물
  /* 번지 글자가 같은 네 땅: 일반 9020-2 · 산9020-2 · 특수지 9020-2 · 확인 안 된 9020-2 */
  for (const [i, lot, st] of [['S1', '9020-2', '1'], ['S2', '산9020-2', '2'], ['S5', '9020-2', '5'], ['SX', '9020-2', 'x']]) { const j = +({ S1: 0, S2: 1, S5: 2, SX: 3 })[i]; add({ id: i, lot, st, k: 'house', use: '단독주택', yr: 1990 + j, fu: 1, tot: 70 }, U + 60 + j * 22, V + 115, sq(U + 52 + j * 22, V + 107, 16, 16)); }
  const side = Math.ceil(Math.sqrt(n || 0)), g = 4096 / Math.max(1, side);
  for (let i = 0; i < (n || 0); i++) { const x = Math.floor((i % side) * g), y = Math.floor(Math.floor(i / side) * g), w = Math.max(6, Math.floor(g * .62)); if (Math.abs(x - U) < 150 && Math.abs(y - V) < 150) continue;
    add({ id: 'F' + i, lot: `${9100 + (i % 800)}-${1 + Math.floor(i / 800)}`, k: i % 9 ? 'none' : 'house', use: i % 9 ? '' : '단독주택', yr: 1970 + i % 50, fu: 1 + i % 5, tot: 80 + i % 300, plat: 100 + i % 90 }, x + w / 2, y + w / 2, [x, y, x, y + w, x + w - 2, y + w, x + w - 2, y + w - 2, x + w, y + w - 2, x + w, y + 2, x + w - 1, y]); }
  return { tile: { k: KEEP, r }, s, u: [['U1', BJ, '9009', '가짜위치미확인주택', 'house', '위치가 그 시·군·구 경계 밖', '1']] };
}
const MON = Array.from({ length: 36 }, (_, i) => String((2023 + Math.floor((11 + i) / 12)) * 100 + (11 + i) % 12 + 1));
const DATA = {
  'index.json': { updated: '2026-12-30', months: MON, dataTo: '202611', sido: [{ id: 's00', name: '서울특별시', short: '서울', units: 1, xy: 's00_xy.json', price: 'price/s00.json', punits: 1, r: {} }], sgg: { 11680: { sido: '서울특별시', name: '강남구', s: MON.map(() => 8000), c: MON.map(() => 9) }, 11380: { sido: '서울특별시', name: '은평구', s: MON.map(() => 4000), c: MON.map(() => 9) } } },
  's00.json': { units: [] }, 's00_xy.json': { xy: {} }, 'price/s00.json': { units: [] },
  'price/11680.json': { months: MON, units: [['11680', '청담동', '가짜아파트', '84㎡대', 84.9, 2, [], '', '9001', 0, 0, [[20261116, 84.9, 5, 195000, 0, 0], [20261107, 84.9, 3, 199500, 0, 0]]]] },
  'rent/index.json': { sgg: { 11680: { k: { a: 0, v: 0, o: 0, d: 0 } } } }, 'comm/index.json': { sgg: { 11380: {} } }, 'offi/index.json': { sgg: { 11680: { n: 2 } } },
  'offi/11680.json': { units: [{ d: '청담동', j: '9004-1', n: '가짜오피스텔', t: [] }] },
  'pmap/index.json': { v: '1', g: { 11680: [127.01, 37.46, 127.12, 37.54, 1] } },
  'pmap/11680.json': { v: '1', g: '11680', d: [['청담동', '가짜아파트', '9001', +C.toLL(TX, TY, U - 67, V - 90).lng.toFixed(5), +C.toLL(TX, TY, U - 67, V - 90).lat.toFixed(5), [['84㎡대', 84.9, 30, [13000, 13100, 13200], 1, 35, 2, 13200, [[20261116, 84.9, 195000], [20261107, 84.9, 199500]]]], {}]] },
  'villa/11680.json': { b: [{ n: '가짜빌라', d: '청담동', j: '9002-3', y: 1998, t: '다세대', p: 52500, a: 67.5, l: 33.3, dt: '20261109', tr: [['20261109', 52500, 67.5, 33.3, '2', 1]] }] }
};
const gz = o => zlib.gzipSync(JSON.stringify(o));
/** 실제 만드는 도구로 전국 이름 묶음 → {경로: 내용} */
/** 한 이름이 여러 시·군·구에 있는 전국 묶음(가짜) */
const many = n => { const g = Object.keys(require('../assets/bjd-code.json').g).slice(0, n); return { '/bld/n/index.json': Buffer.from(JSON.stringify({ v: 1, b: 1, split: [], names: 2 })), '/bld/n/0.json.gz': gz({ 가짜: [['가짜전국빌딩'].concat(...g.map((x, i) => [x, 1 + i % 3])), ['가짜전국상가', g[0], 1]] }) }; };
let NMS = null; const EUN = [['E1', '1138010900', '9003', '은평가짜주택', 126.913, 37.5975, 'house', '', '1'], ['E2', '1138010900', '9004', '가짜빌라', 126.914, 37.5975, 'villa', '', '1']];
function names() { if (NMS) return NMS; const os = require('os'), d = fs.mkdtempSync(path.join(os.tmpdir(), 'ab-')), S = sample(0); fs.mkdirSync(d + '/s'); fs.mkdirSync(d + '/u'); fs.writeFileSync(d + '/s/11680.json.gz', gz(S.s)); fs.writeFileSync(d + '/s/11380.json.gz', gz(EUN)); fs.writeFileSync(d + '/u/11680.json.gz', gz(S.u));
  require('./allbld-names-build.js').build(d, d + '/n'); NMS = {}; for (const f of fs.readdirSync(d + '/n')) NMS['/bld/n/' + f] = fs.readFileSync(d + '/n/' + f); fs.rmSync(d, { recursive: true, force: true }); return NMS; }
/** 시험 서버. o = {on, cache(서버와 같은 보관 시간), every(어느 칸을 물어도 건물 한 동짜리 칸을 줌), n(채우는 건물 수), fail(경로) → 상태 코드|0, delay(ms), root} → {url, hits:[받은 경로], close} */
function serve(o) {
  o = o || {}; const S = sample(o.n || 0), X = Object.assign({}, DATA, o.data), hits = [], raw = []; if (o.mut) o.mut(S); const B = { [`t/14/${TX}/${TY}`]: gz(S.tile), 's/11680': gz(o.cut ? S.s.slice(0, 3) : S.s), 'u/11680': gz(S.u), count: gz({ sgg: { 11680: { ok: S.s.length, u: S.u.length }, 11380: { ok: 2, u: 0 } } }), 's/11380': gz(EUN) }, NB = o.many ? many(o.many) : o.names === false ? {} : names();
  const TY_ = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const srv = http.createServer((q, r) => {
    const u0 = decodeURIComponent(q.url.split('?')[0]), w = /^\/bld\/([ab])(\d)\/([^/]+)\/(.*)$/.exec(u0), u = w ? '/bld/' + w[4] : u0, P = Object.assign({ v: 't1', g: 'a', n: 2 }, o.pt && o.pt());
    /* 실제 배포와 같은 모양: 자리·묶음마다 따로 선 주소. live = 그 묶음에 지금 올라가 있는 판들. 다른 묶음에 있어야 할 파일을 물으면 없음 */
    if (w) { raw.push(u0); const live = (o.live ? o.live(w[1] + w[2]) : ['t1']) || []; if (!live.includes(w[3]) || w[4] !== 'ok.json' && C.part(w[4], P.n) !== +w[2]) { r.writeHead(404); return r.end(); } if (w[4] === 'ok.json') { r.writeHead(200, { 'content-type': 'application/json' }); return r.end(JSON.stringify({ v: w[3], i: +w[2], n: P.n })); } } else if (/^\/bld\//.test(u0) && u0 !== '/bld/current.json') { r.writeHead(404); return r.end(); } hits.push(u); const end = (c, t, b) => setTimeout(() => { r.writeHead(c, Object.assign({ 'content-type': t }, o.cache && /^\/bld\//.test(u) ? { 'cache-control': u === '/bld/current.json' ? 'no-store' : c === 200 ? 'public, max-age=31536000, immutable' : 'public, max-age=300' } : {})); r.end(b); }, /^\/bld\//.test(u) ? o.delay || 0 : 0), bad = o.fail && o.fail(u, hits);
    if (bad) return end(bad, 'text/plain', '');
    if (u === '/bld/current.json') return end(200, 'application/json', JSON.stringify(P)); if (NB[u]) return end(200, 'application/octet-stream', NB[u]); let m = /^\/bld\/(.*)\.json\.gz$/.exec(u); if (u === '/bld/count.json') return end(200, 'application/json', zlib.gunzipSync(B.count)); if (m && o.every && !B[m[1]]) { const k = /^t\/14\/(\d+)\/(\d+)$/.exec(m[1]); if (k) return end(200, 'application/gzip', gz({ k: KEEP, r: [[`T${k[1]}_${k[2]}`, '', 'none', '', '', '', null, null, null, null, null, null, null, null, null, sq(2000, 2000, 60, 60), null, 0, 'x', '']] })); if (/^[su]\/\d{5}$/.test(m[1])) return end(200, 'application/gzip', gz([])); } if (m) return B[m[1]] ? end(200, 'application/gzip', B[m[1]]) : end(404, 'text/plain', '');
    m = /^\/jangdaejang-data\/data\/(.*)$/.exec(u); if (m) return X[m[1]] ? end(200, 'application/json', JSON.stringify(X[m[1]])) : end(404, 'text/plain', '');
    if (!u.startsWith('/jangdaejang-calc/')) return end(404, 'text/plain', '');
    const root = o.root || ROOT; let f = path.join(root, u.slice(18)); if (u.endsWith('/')) f = path.join(f, 'index.html'); if (!f.startsWith(root) || !fs.existsSync(f) || !fs.statSync(f).isFile()) return end(404, 'text/plain', '');
    let b = fs.readFileSync(f); if (/assets\/config\.js$/.test(f)) { b = String(b).replace(/KAKAO_JS_KEY: '[^']*'/, "KAKAO_JS_KEY: ''"); b = b.replace(/ALLBLD_DATA: '[^']*'/, "ALLBLD_DATA: '/bld/'").replace(/ALLBLD_PARTS: '[^']*'/, "ALLBLD_PARTS: '/bld/{g}{i}/'"); if (o.on) b = b.replace('ALLBLD_ENABLED: false', 'ALLBLD_ENABLED: true'); }
    end(200, TY_[path.extname(f)] || 'application/octet-stream', b);
  });
  return new Promise(ok => srv.listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${srv.address().port}/jangdaejang-calc/map/`, hits, raw, close: () => { srv.closeAllConnections && srv.closeAllConnections(); srv.close(); } })));
}
/* 상가·건물·땅 지도(?k=bld·land)용 작은 표본 */
const BM = {}; BM['bmap/index.json'] = { to: '202611', lto: '202611', src: { trade: '가짜', land: '가짜' }, sgg: { 11680: { n: '강남구', sd: '서울특별시', c: [2, 3, 3], g: [1, 2, 2], l: [4, 9, 12], b: [127.01, 37.46, 127.12, 37.54] } } };
BM['bmap/11680.json'] = { to: '202611', d: ['청담동'], u: ['업무시설'], z: ['제2종일반주거'], e: [], dc: { 청담동: [AT.lng, AT.lat] }, c: [[0, 20261103, 0, 0, 30, 1, 50000, 0], [0, 20261104, 0, 0, 31, 2, 51000, 0], [0, 20261105, 0, 0, 32, 3, 52000, 0]], b: [[0, 20261001, 0, 0, 300, 150, 500000, 0]], l: { to: '202611', pv: 2, e: { 청담동: [4, 9, 12, 1, 2, 3, { 대: [9, 1e7, 2e7, 3e7] }] } } };
module.exports = { BM, names, AT, BJ, TX, TY, U, V, KEEP, sample, serve, DATA };
