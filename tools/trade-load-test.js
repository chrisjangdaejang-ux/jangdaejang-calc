/* 거래 자료 읽기 약속(#1040, 2027-01-02) · 실행: node tools/trade-load-test.js
   '0건'은 필요한 자료를 모두 읽었을 때만 나와야 함 — 모든 종류 × 색인 상태 × 연도 파일 상태 × 옛 공개 파일 상태를 전부 조합해 자동으로 돌림.
   받는 길도 둘(getJ 로 받기 · 화면의 fetch)이며, 정답은 이 파일이 '무엇을 읽었는지'로 따로 계산(제품 함수를 쓰지 않음) */
'use strict';
const zlib = require('zlib'), T = require('../assets/trade-list.js'), K = T.KINDS;
let ok = 0, bad = 0; const check = (n, c, x) => { if (c) ok++; else { bad++; if (bad < 25) console.log('✗ ' + n, x === undefined ? '' : JSON.stringify(x).slice(0, 500)); } };
const TO = '20261220', D26 = 20261210, D25 = 20251225;
const TXR = { villa: d => [d, '가동', '1-1', '가빌라', 50, 30, 2, 20000, 0, '다세대'], house: d => [d, '가동', '단독', '1**', 100, 200, '2000', 50000, 0], land: d => [d, '가동', '1**', '대', '자연녹지지역', 100, 30000, 0], comm: d => [d, '가동', '1-1', '판매', '일반상업', 20, null, 1, 30000, 0, 2010], bldg: d => [d, '가동', '1**', '판매', '일반상업', 300, 150, null, 300000, 0, 2010], indu: d => [d, '가동', '1**', '공장', '공업', 300, 150, null, 300000, 0, 2010], hrent: d => [d, '가동', '단독', 50, 5000, 0, 1] };
/* 옛 공개 파일의 빈 모양 — 실제 파일과 같은 바깥 칸에 거래만 없음 */
const EMPTY = { units: [], rt: [], rr: [], ta: {}, b: [], tr: { c: [], g: [] }, t: [], c: [], v: 'x', to: '202612' };
const IDXS = ['ok', 'empty', 'null', 'throw', '503', '404', 'broken'], YEARS = ['ok', 'y25', 'all', 'broken'], OLD = ['empty', 'short', 'broken', 'null', 'throw', '503', '404'];   // short = 지난달까지만 덮는 빈 파일 · broken = {} 처럼 거래 칸이 없는 내용
const err = s => Object.assign(new Error('x'), s ? { status: s } : {});
const give = (st, doc) => { if (st === 'null') return null; if (st === 'throw') throw err(); if (st === '503') throw err(503); if (st === '404') throw err(404); return doc; };
let seq = 20000;
async function one(kind, ix, yr, o1, o2, viaFetch) {
  const k = K[kind], g = String(++seq), dated = !!(k.tx || k.silv), txk = k.tx;
  const index = k.silv ? { ok: { years: [{ y: 2025, n: 1 }, { y: 2026, n: 1 }], c: [{ id: 1, dong: '가동', nm: '단지', first: String(D25), last: String(D26) }] }, empty: { years: [], c: [] }, broken: { a: 1 } } : { ok: { y: { 2025: 1, 2026: 1 }, from: String(D25), to: String(D26) }, empty: { y: {} }, broken: { a: 1 } };
  const yst = y => yr === 'all' || (yr === 'y25' && y === '2025') ? 'null' : yr === 'broken' ? 'broken' : 'ok';
  const json = p => { if (p === 'tx/' + txk + '/' + g || p === 'silv/' + g + '/index') return give(ix, index[ix]);
    const m = /^silv\/\d+\/(\d{4})$/.exec(p); if (m) { const s = yst(m[1]); return s === 'ok' ? { rows: [[1, m[1] === '2026' ? D26 : D25, 84, 5, 80000, 'b', 0, 0]] } : s === 'broken' ? { z: 1 } : null; }
    const old = s => s === 'broken' ? { a: 1 } : s === 'short' ? Object.assign({}, EMPTY, { to: '202611' }) : EMPTY;
    if (p === k.file(g)) return give(o1, old(o1)); if (k.file2 && p === k.file2(g)) return give(o2, old(o2)); return null; };
  const bin = p => { const y = /\/(\d{4})\.json\.gz$/.exec(p)[1], s = yst(y); return s === 'null' ? null : zlib.gzipSync(JSON.stringify(s === 'broken' ? { z: 1 } : { r: [TXR[txk](y === '2026' ? D26 : D25)] })); };
  let R = []; const save = global.fetch;
  if (viaFetch) { global.fetch = async u => { const p = String(u).replace(/^.*?\/data\//, '').replace(/^.*?workers\.dev\//, '').replace(/\?.*$/, ''); if (/\.gz$/.test(p)) { const b = bin(p); if (!b) throw err(); return { ok: true, status: 200, arrayBuffer: async () => b }; }
      try { const j = json(p.replace(/\.json$/, '')); if (!j) return { ok: false, status: 500 }; return { ok: true, status: 200, json: async () => j }; } catch (e) { if (e.status) return { ok: false, status: e.status }; throw e; } };
    try { R = await T.loadRows(kind, g, {}); } catch (e) { check(kind + ' 던지지 않음', false); } finally { global.fetch = save; } }
  else R = await T.loadRows(kind, g, { getJ: async p => json(p), getBin: async p => bin(p) }).catch(() => { check(kind + ' 던지지 않음', false); return []; });
  const S = T.statsTable(kind, T.filter(R, { dong: '가동' }), { to: TO }), cell = (S.rows.find(r => /최근 1년/.test(r[0])) || [])[1] || '', m1 = (S.rows.find(r => /최근 1개월/.test(r[0])) || [])[1] || '';
  /* 정답: 무엇을 읽었나 */
  const ixRead = dated && (ix === 'ok' || ix === 'empty'), yearsRead = ix === 'empty' ? [] : ix === 'ok' ? (yr === 'ok' ? ['2025', '2026'] : yr === 'y25' ? ['2026'] : []) : null, allYears = ixRead && (ix === 'empty' || yr === 'ok');
  const oldRead = !k.txOnly && (o1 === 'empty' || (o1 === 'short' && (!dated || ix === '404'))) && (!k.file2 || ['empty', 'short', '404'].includes(o2));   // 더 새 자료가 있어야 하는데 못 받았으면 지난달까지의 파일로 0건이라고 못 함
  const real = ixRead && ix === 'ok' ? yearsRead.length : 0;              // 실제로 읽은 거래 수
  const zeroOk = (ixRead && ix === 'empty') || (oldRead && !(ixRead && ix === 'ok'));   // 진짜 빈 자료를 읽은 경우만
  const tag = `${kind} 색인=${ix} 연도=${yr} 옛=${o1}${k.file2 ? '/' + o2 : ''} ${viaFetch ? 'fetch' : 'getJ'}`, zero = /^0건/.test(cell) || /^0건/.test(m1);
  check(tag + ': 0건은 모두 읽었을 때만', zero ? zeroOk || (allYears && /^2건/.test(cell)) : true, [cell, m1, R.miss, R.none]);
  check(tag + ': 기간 전체를 읽었으면 그대로, 아니면 확인 못 함·자료 없음', zeroOk ? /^0건/.test(cell) : allYears ? cell.startsWith('2건') : /^(확인 못 함|공개 자료 없음)/.test(cell), [cell, R.miss, R.none]);
  check(tag + ': 목록에는 읽은 거래만', R.length === real, [R.length, real]);
  check(tag + ': 빈 결과에는 까닭이 함께 감', R.length || zeroOk ? true : !!((R.miss && R.miss.length) || R.none || R.upto), [R.miss, R.none, R.upto]);
  const noFile = (!dated || ix === '404') && (k.txOnly || o1 === '404'); check(tag + ': 파일이 정말 없을 때만 자료 없음', !!R.none === !!noFile, [R.none, noFile]);
  return 1;
}
(async () => {
  let n = 0;
  for (const kind of Object.keys(K)) { const k = K[kind], dated = !!(k.tx || k.silv); for (const f of [false, true]) for (const ix of dated ? IDXS : ['-']) for (const yr of ix === 'ok' ? YEARS : ['ok']) for (const o1 of k.txOnly ? ['404'] : OLD) for (const o2 of k.file2 ? OLD : ['404']) { await one(kind, ix, yr, o1, o2, f); n++; } }
  /* 여러 종류를 이어 붙이는 곳(상세 지도·지도·상가 시세가 함께 쓰는 loadAll): 하나라도 못 받으면 붙이지 않음, 파일이 없는 종류는 빈 것 */
  const all = (st) => T.loadAll(['comm', 'bldg', 'indu'], String(++seq), { from: '20261201', getJ: async p => { const k = p.split('/')[1]; if (st[k] === '404') throw err(404); return st[k] === 'lost' ? null : { y: { 2026: 1 }, to: '20261210' }; }, getBin: async p => st[p.split('/')[1]] === 'year' ? null : zlib.gzipSync(JSON.stringify({ r: [TXR[p.split('/')[1]](D26)] })) });
  if (!T.loadAll) { check('loadAll 있음', false); console.log(`이 판에는 loadAll 이 없음 · 조합 ${n}가지 · ${ok} 통과 · ${bad} 실패`); process.exit(1); }
  const a = await all({}); check('이어 붙이기: 모두 받으면 세 종류', a && a.comm.length === 1 && a.bldg.length === 1 && a.indu.length === 1);
  for (const k of ['comm', 'bldg', 'indu']) { for (const s of ['lost', 'year']) check(`이어 붙이기: ${k} ${s} → 붙이지 않음`, (await all({ [k]: s })) === null); const z = await all({ [k]: '404' }); check(`이어 붙이기: ${k} 파일 없음 → 나머지만`, z && z[k].length === 0); }
  { const BC = require('../assets/bldmap-core.js'), doc = { to: '202611', d: [], u: [], z: [], c: [], b: [] }; check('bmap 이어 붙이기가 같은 약속', (await BC.withRecent(doc, String(++seq), T, { getJ: async () => null })) === doc); }
  /* 옛 공개 파일이 정상이면 그 거래로 센다 — 연도 파일을 못 받았어도, 옛 파일이 덮는 해는 그대로·덮지 못하는 해는 확인 못 함 */
  const old = (r, to) => ({ to: to === undefined ? '202612' : to, rt: r.map(d => [String(d), '가동', '단독', '1**', 100, 150, '1990', 50000, '중개거래']) }), yr1 = R => T.statsTable('house', R, { to: TO }).rows.map(r => r[1]);
  { const g = (o, ix) => T.loadRows('house', String(++seq), { getJ: async p => p.startsWith('house/') ? o : ix || null, getBin: async () => null }), I = { y: { 2025: 1, 2026: 1 }, to: '20261210' };
    const w1 = await g(old([20261210, 20260601])), w2 = await g(old([20261210, 20241201]), I), w3 = await g(old([20261210]), I);
    check('옛 파일 정상(색인 못 받음): 건수 그대로', w1.length === 2 && !w1.miss && /^2건/.test(yr1(w1)[3]), yr1(w1)); check('옛 파일이 두 해를 덮으면 못 받은 연도 표시 없음', w2.length === 2 && !w2.miss, w2.miss); check('옛 파일이 덮지 못하는 해는 확인 못 함', /확인 못 함/.test(yr1(w3)[3]), [w3.miss, yr1(w3)]);
    /* ChatGPT 반례: 2024~2026 연도 파일을 모두 못 받고, 옛 파일에는 2024.11.01·2026.11.01 거래만 */
    for (const to of ['202611', '']) { const w = await g(old([20261101, 20241101], to), { y: { 2024: 9, 2025: 9, 2026: 9 }, to: '20261220' }); check('옛 파일이 11월까지면 12월이 낀 기간은 확인 못 함(파일 끝 달 ' + (to || '안 적힘') + ')', w.length === 2 && yr1(w).every(x => /^확인 못 함/.test(x)) && !T.statsTable('house', w, { to: TO }).yoy, yr1(w)); }
    for (const k of Object.keys(K)) { const R = await T.loadRows(k, String(++seq), { getJ: async () => ({}) }); check('{} 같은 내용은 0건이 아님: ' + k, T.statsTable(k, R, { to: TO }).rows.every(r => !/^0건/.test(r[1])), R.miss); }
    { const R = await T.loadRows('villa', String(++seq), { getJ: async p => p.startsWith('villa/h/') ? { ta: {}, to: '202612' } : p.startsWith('villa/') ? { z: 1 } : null }); check('빌라 둘째 파일 모양이 깨짐 → 못 받음', R.miss && R.miss[0] === T.ALL_LOST); } }
  /* ChatGPT 가 돌린 그대로 */
  for (const kind of ['presale', 'land', 'indu', 'villa', 'house', 'comm', 'bldg']) { const R = await T.loadRows(kind, String(++seq), { getJ: async () => null, getBin: async () => null }); check(`재현 ${kind}: 모두 못 받으면 확인 못 함`, T.statsTable(kind, R, { to: TO }).rows.every(r => /확인 못 함/.test(r[1])) && /받지 못했어요/.test(T.missSay(T.missYears(R, '20260101', TO)))); }
  console.log(`trade-load(읽은 상태 약속): 조합 ${n}가지 · ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('오류', e); process.exit(1); });
