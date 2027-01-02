/* 같은 단지·같은 평형의 대표값이 화면마다 같은지 — node tools/rep-same-test.js
   내 집(price-sheet bandRep: 개별 거래에서 셈) = 지도(map-core periodPick) = 예산 리포트(rec-core) = 갈아타기(switch-core) = 길잡이(guide-budget·guide-redev 자료 붙이기)
   반례: 직거래만 있는 단지 · 같은 지번의 다른 단지 · 3개월 5건 미만 · 1년에도 없음 · 못 받은 구 · 시·도 파일이 아직 없음(404) */
'use strict';
const fs = require('fs'), path = require('path');
const R = require('../assets/rep-core.js'); globalThis.JDJ_REP = R;
globalThis.JDJ_TLIST = require('../assets/trade-list.js'); globalThis.JDJ_MINE = require('../assets/mine-core.js'); globalThis.JDJ_MAPK = require('../assets/map-kinds.js');
const C = require('../assets/map-core.js'), P = require('../assets/price-sheet.js'), REC = require('../assets/rec-core.js');
let ok = 0, bad = 0;
const t = (m, a, b) => { const x = JSON.stringify(a), y = JSON.stringify(b); if (x === y) ok++; else { bad++; console.log('실패', m, '\n  나온 값', x, '\n  기대', y); } };
const G = '99998', TO = 20261229, D = (d, amt, ar) => [d, ar || 84.9, 5, amt];
/* 개별 거래(내 집이 읽는 모양) */
const deals = {
  many: [D(20261229, 100000), D(20261210, 110000), D(20261115, 120000), D(20261020, 130000), D(20261001, 140000), D(20260301, 50000)],   // 3개월 5건
  few: [D(20261101, 90000), D(20260501, 70000), D(20260201, 80000)],                                                                      // 1건 → 1년
  direct: [D(20261205, 60000)],                                                                                                            // 직거래뿐: 점수 파일의 최근 3개월 값은 0
  twinA: [D(20261201, 200000)], twinB: [D(20261202, 300000)],                                                                              // 같은 지번 다른 단지
  old: [D(20250101, 40000)]                                                                                                                // 1년 안 거래 없음
};
const S36 = v => Array.from({ length: 36 }, (_, i) => i >= 33 ? v : 0);
const mk = (k, name, jb, v) => [G, '가나동', name, '84㎡대', 84.9, 6, S36(v), '', jb, null, null, deals[k]];
const U = { many: mk('many', '많은아파트', '1', 4000), few: mk('few', '적은아파트', '2', 3000), direct: mk('direct', '직거래아파트', '3', 0), twinA: mk('twinA', '쌍둥이1차', '4', 9000), twinB: mk('twinB', '쌍둥이2차', '4', 9000), old: mk('old', '옛아파트', '5', 0) };
const list = Object.values(U), pr = { to: String(TO), f3: R.periodFrom(TO, 3), f12: R.periodFrom(TO, 12) };
/* 엔진이 미리 세는 칸(period_stats.apt_rep 과 같은 정의) */
const cell = ds => { const a = R.dealWin(ds, TO, 3), b = R.dealWin(ds, TO, 12); return b.n ? [a.n, b.n, a.ppy, a.med, b.ppy, b.med] : null; };
const r = {}; for (const k in U) { const c = cell(deals[k]); if (c) r[R.unitKey(U[k])] = { '84㎡대': c }; }
const repFile = { v: 'x', pr: { [G]: [pr.to, pr.f3, pr.f12] }, r: { [G]: r } };
const pmap = g => ({ g, pr, d: Object.keys(r).map(k => { const [dong, jb, apt] = k.split('|'); return [dong, apt, jb, 127, 37, [], r[k]]; }) });
const e404 = () => Promise.reject(Object.assign(new Error('404'), { status: 404 }));
const pick = x => x && [x.m, x.n, x.med, x.ppy, x.from, x.to];
P.RECX[G] = { u: {} }; P.PTO[G] = '202612';
const want = { many: [3, 5, 120000], few: [12, 3, 80000], direct: [12, 1, 60000], twinA: [12, 1, 200000], twinB: [12, 1, 300000], old: null };
(async () => {
  const fresh = g => list.map(u => { const v = u.slice(0, 11); v[0] = g || G; return v; });   // 리포트·갈아타기가 읽는 점수 파일 모양(개별 거래 없음)
  const A = fresh(), la = await R.attach(A, [G], () => 's99', p => p === 'price/rep/s99.json' ? Promise.resolve(repFile) : e404());
  t('시·도 파일로 다 받음', la.lost, []);
  Object.keys(U).forEach((k, i) => {
    const mine = P.bandRep(U[k], list), c = cell(deals[k]), map = C.periodPick(c, pr), rep = A[i].rep;
    t(k + ' 내 집 값', mine && [mine.m, mine.n, mine.med], want[k]);
    t(k + ' 지도 = 내 집', pick(map), pick(mine)); t(k + ' 리포트 = 내 집', pick(rep), pick(mine));
    t(k + ' 조건 검색 시세(rec-core unitPrice)', REC.unitPrice(A[i]), want[k] ? want[k][2] : 0);
    t(k + ' 시세를 말할 수 있는 단지', REC.hasPrice(A[i]), !!want[k]);
  });
  /* 시·도 파일이 아직 없을 때(엔진 반영 전) — 지도 파일로 같은 값 */
  const g2 = '99997', B = fresh(g2), lb = await R.attach(B, [g2], () => 's98', p => p === 'pmap/' + g2 + '.json' ? Promise.resolve(pmap(g2)) : e404());
  t('404 → 지도 파일', [lb.lost, B.map(u => pick(u.rep))], [[], A.map(u => pick(u.rep))]);
  /* 못 받은 구 — 예전 값(점수 파일 4,000만/평 등)으로 메우지 않고 못 받았다고 알림 · 다시 부르면 받음 */
  const g3 = '99996', X = fresh(g3); let down = true;
  const get3 = p => down ? Promise.reject(new Error('net')) : p === 'pmap/' + g3 + '.json' ? Promise.resolve(pmap(g3)) : e404();
  const l1 = await R.attach(X, [g3], () => 's97', get3);
  t('못 받은 구', [l1.lost, X.every(u => u.rep === null && u.repLost === true), X.some(u => REC.unitPrice(u) > 0), X.some(u => REC.hasPrice(u))], [[g3], true, false, false]);
  down = false; const l2 = await R.attach(X, [g3], () => 's97', get3);
  t('다시 받으면 같은 값', [l2.lost, X.map(u => pick(u.rep)), X.some(u => u.repLost)], [[], A.map(u => pick(u.rep)), false]);
  /* 기간 칸이 깨진 지도 파일은 못 받은 것 */
  const g4 = '99995', Y = fresh(g4), l4 = await R.attach(Y, [g4], () => '', () => Promise.resolve({ g: g4, d: [] }));
  t('기간 없는 지도 파일 = 못 받음', l4.lost, [g4]);
  /* 글: 기간·건수·까닭 */
  t('근거 글', [R.repText(A[0].rep), R.repText(A[2].rep), R.repText(null)], ['최근 3개월(2026.09.30~12.29 계약) 5건 가운데값', '최근 1년(2025.12.30~2026.12.29 계약) 1건 가운데값 — 최근 3개월 거래가 1건뿐이라 1년 값 · 거래가 적어 참고용', '']);
  /* 화면 연결: 값을 쓰는 화면이 rep-core 를 먼저 읽고 attach 를 부르는지 */
  const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  for (const f of ['buy/report/index.html', 'switch/index.html']) { const x = rd(f), i = x.indexOf('assets/rep-core.js'), j = x.indexOf('assets/rec-core.js'); t(f + ' rep-core 먼저', i > 0 && j > i, true); t(f + ' attach 부름', /JDJ_REP\.attach\(/.test(x) || /REP\(?\)?\.attach\(/.test(x), true); }
  t('길잡이 attach', /R\.attach\(X\.units/.test(rd('assets/guide-budget.js')), true);
  t('갈아타기: 옛 기준(점수 파일 3개월 값)으로 단지를 빼지 않음', /REC\.lastNZ\(series\)|recentCnt\(cnt\) < 1/.test(rd('switch/switch-core.js')), false);
  console.log(`rep-same: ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
})();
