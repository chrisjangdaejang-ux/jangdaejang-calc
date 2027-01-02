/* 같은 단지·같은 평형의 대표값이 화면마다 같은지 — node tools/rep-same-test.js
   내 집(price-sheet bandRep: 개별 거래에서 셈) = 지도(map-core periodPick) = 예산 리포트(rec-core) = 갈아타기(switch-core) = 길잡이(guide-budget·guide-redev 자료 붙이기)
   반례: 직거래만 있는 단지 · 같은 지번의 다른 단지 · 3개월 5건 미만 · 1년에도 없음 · 못 받은 구 · 시·도 파일이 아직 없음·판이 다름(예전 지도 파일로 넘어가지 않음) */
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
const ED = '2027-01-02/202612', ixr = { v: '2027-01-02', to: '202612' };
const repFile = { v: 'x', ed: { [G]: ED }, pr: { [G]: [pr.to, pr.f3, pr.f12] }, r: { [G]: r } };
/* 원래 파일(내 집이 읽는 것) 모양 — 이번 달 신고분: 1건은 더해지고, 해제·지난달 겹침·다른 평형은 안 더해짐 */
const price = g => ({ months: ['202611', '202612'], units: list.map(u => { const v = u.slice(); v[0] = g; return v; }) });
/* 예전 엔진이 만든 틀린 지도 파일(판 표시 없음 · 같은 지번 섞임 · 이름이 안 맞아 빠짐) */
const badMap = g => ({ v: '2027-01-01', g, pr, d: list.map(u => [u[1], u[2], u[8], 127, 37, []].concat(u[8] === '4' ? [{ '84㎡대': [2, 2, 1, 250000, 1, 250000] }] : [])) });
const e404 = () => Promise.reject(Object.assign(new Error('404'), { status: 404 }));
const pick = x => x && [x.m, x.n, x.med, x.ppy, x.from, x.to];
P.RECX[G] = { u: {} }; P.PTO[G] = '202612';
const want = { many: [3, 5, 120000], few: [12, 3, 80000], direct: [12, 1, 60000], twinA: [12, 1, 200000], twinB: [12, 1, 300000], old: null };
(async () => {
  const fresh = g => list.map(u => { const v = u.slice(0, 11); v[0] = g || G; return v; });   // 리포트·갈아타기가 읽는 점수 파일 모양(개별 거래 없음)
  const A = fresh(), la = await R.attach(A, [G], () => 's99', p => p === 'price_recent/index.json' ? Promise.resolve(ixr) : p === 'price/rep/s99.json' ? Promise.resolve(repFile) : e404());
  t('시·도 파일로 다 받음', la.lost, []);
  Object.keys(U).forEach((k, i) => {
    const mine = P.bandRep(U[k], list), c = cell(deals[k]), map = C.periodPick(c, pr), rep = A[i].rep;
    t(k + ' 내 집 값', mine && [mine.m, mine.n, mine.med], want[k]);
    t(k + ' 지도 = 내 집', pick(map), pick(mine)); t(k + ' 리포트 = 내 집', pick(rep), pick(mine));
    t(k + ' 조건 검색 시세(rec-core unitPrice)', REC.unitPrice(A[i]), want[k] ? want[k][2] : 0);
    t(k + ' 시세를 말할 수 있는 단지', REC.hasPrice(A[i]), !!want[k]);
  });
  /* 시·도 파일이 아직 없거나(404) 판이 다르거나 판 표시가 없으면 → 틀린 지도 파일이 아니라 원래 파일에서 내 집과 같은 계산 */
  const raw = (g, extra) => { const calls = [], f = p => { calls.push(p); const o = Object.assign({ 'price_recent/index.json': ixr, ['price/' + g + '.json']: price(g), ['pmap/' + g + '.json']: badMap(g) }, extra || {}); return o[p] ? Promise.resolve(o[p]) : e404(); }; f.calls = calls; return f; };
  const wrong = JSON.parse(JSON.stringify(r)); wrong[R.unitKey(U.twinA)]['84㎡대'][5] = 1;
  for (const [nm, g, sd, file] of [['404', '99997', 's98', null], ['판 다름', '99987', 's88', { ed: { 99987: '2027-01-01/202612' } }], ['판 표시 없음', '99977', 's78', {}]]) {
    const B = fresh(g), f = raw(g, file ? { ['price/rep/' + sd + '.json']: Object.assign({ pr: { [g]: repFile.pr[G] }, r: { [g]: wrong } }, file) } : null), lb = await R.attach(B, [g], () => sd, f);
    t(nm + ' → 원래 파일에서 같은 값', [lb.lost, B.map(u => pick(u.rep))], [[], A.map(u => pick(u.rep))]);
    t(nm + ' → 지도 파일을 읽지 않음', f.calls.filter(p => /^pmap/.test(p)), []);
  }
  /* 지도: 판 표시 없는 예전 지도 파일은 칸을 바꿔 씀, 표시가 맞으면 그대로(큰 파일을 더 받지 않음) */
  { const g = '99967', f = raw(g), d = await R.freshMap(badMap(g), g, f);
    t('지도 칸 = 내 집', d.d.map(x => pick(C.periodPick(x[6] && x[6]['84㎡대'], d.pr))), list.map(u => pick(P.bandRep(u, list))));
    const good = Object.assign(badMap('99957'), { ed: ED }), f2 = raw('99957'); t('판이 맞으면 그대로', [await R.freshMap(good, '99957', f2) === good, f2.calls], [true, []]);
    let thrown = false; await R.freshMap(badMap('99947'), '99947', () => Promise.reject(new Error('net'))).catch(() => { thrown = true; }); t('원래 파일을 못 받으면 틀린 칸을 쓰지 않음', thrown, true); }
  /* 이번 달 신고분: 내 집(withRecent)과 같은 묶음 */
  { const g = '99937', pd = price(g), k = R.unitKey(U.many), rec = { to: '202612', last: '20270102', u: { [k]: [[20270102, 84.9, 3, 999000, 0, '84㎡대', 0], [20270101, 84.9, 3, 1, 0, '84㎡대', 1], [20261231, 84.9, 3, 1, 0, '84㎡대', 0], [20270102, 59, 3, 1, 0, '59㎡대', 0]] } };
    P.RECX[g] = rec; P.PTO[g] = '202612'; const c = R.cellsOf(pd, rec);
    t('이번 달 신고분 포함 = 내 집', pd.units.map(u => pick(R.fromBand((c.r[R.unitKey(u)] || {})[u[3]], c.pr))), pd.units.map(u => pick(P.bandRep(u, pd.units)))); t('새 계약 1건만 더해짐', c.r[k]['84㎡대'][1], 7); }
  /* 못 받은 구 — 예전 값으로 메우지 않고 알림 · 다시 부르면 받음 · 이번 달 파일의 통신 실패도 '없음'이 아님 */
  const g3 = '99996', X = fresh(g3); let down = true;
  const get3 = p => down && p === 'price_recent/' + g3 + '.json' ? Promise.reject(new Error('net')) : raw(g3)(p);
  const l1 = await R.attach(X, [g3], () => 's97', get3);
  t('못 받은 구', [l1.lost, X.every(u => u.rep === null && u.repLost === true), X.some(u => REC.unitPrice(u) > 0), X.some(u => REC.hasPrice(u))], [[g3], true, false, false]);
  down = false; const l2 = await R.attach(X, [g3], () => 's97', get3);
  t('다시 받으면 같은 값', [l2.lost, X.map(u => pick(u.rep)), X.some(u => u.repLost)], [[], A.map(u => pick(u.rep)), false]);
  /* 글: 기간·건수·까닭 */
  t('근거 글', [R.repText(A[0].rep), R.repText(A[2].rep), R.repText(null)], ['최근 3개월(2026.09.30~12.29 계약) 5건 가운데값', '최근 1년(2025.12.30~2026.12.29 계약) 1건 가운데값 — 최근 3개월 거래가 1건뿐이라 1년 값 · 거래가 적어 참고용', '']);
  /* 화면 연결: 값을 쓰는 화면이 rep-core 를 먼저 읽고 attach 를 부르는지 */
  const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  for (const f of ['buy/report/index.html', 'switch/index.html']) { const x = rd(f), i = x.indexOf('assets/rep-core.js'), j = x.indexOf('assets/rec-core.js'); t(f + ' rep-core 먼저', i > 0 && j > i, true); t(f + ' attach 부름', /JDJ_REP\.attach\(/.test(x) || /REP\(?\)?\.attach\(/.test(x), true); }
  t('길잡이 attach', /R\.attach\(X\.units/.test(rd('assets/guide-budget.js')), true);
  t('갈아타기: 옛 기준(점수 파일 3개월 값)으로 단지를 빼지 않음', /REC\.lastNZ\(series\)|recentCnt\(cnt\) < 1/.test(rd('switch/switch-core.js')), false);
  { const m = rd('mine/index.html'), k = rd('ask/index.html');   // 운영 점검(1/2)에서 잡힌 것: 헬리오시티 84㎡ 내 집 28억 6,000만인데 세금 칸·단지 비교는 28억 6,100만
    t('내 집 → 세금·정책 칸에 넘기는 집값도 대표값', (m.match(/price: \(rr \? rr\.med : 0\) \|\| sm\.price/g) || []).length, 4); t('단지 비교 최근 시세 = 대표값', /P\.bandRep\(u, sg\.units\)/.test(k) && /price: rr \? \{ v: rr\.med/.test(k), true); }
  /* ---------- 오피스텔·빌라·단독: 매매·전세·월세 모두 같은 규칙(엔진 칸 → map-kinds) ---------- */
  { const K = globalThis.JDJ_MAPK, PR = { to: '20261230', f3: '20261001', f12: '20251231' };
    const TL = globalThis.JDJ_TLIST; if (TL.periodEnd) t('끝 날 규칙 = trade-list periodEnd', ['20261212', '20190403', '20261001', '20260930'].map(d => TL.periodEnd(d, '20261230').to), ['20261212', '20190403', '20261001', '20260930'].map(d => R.periodEnd(d, '20261230')));
    t('끝 날: 석 달 안이면 그 구의 마지막 날, 오래됐으면 전국 끝', ['20261212', '20190403', '20261001', '20260930', ''].map(d => R.periodEnd(d, '20261230')), ['20261212', '20261230', '20261001', '20261230', '20261230']);
    const o = (c, extra) => K.offiItem(['가동', '1', '가텔', 2010, 30, 127, 37.5, [0, 300, 300, 300], 9, [], [20200101, 5000, 30], c], Object.assign({ hm: '202610', to: '202612', spr: PR }, extra || {}), G);
    t('오피스텔 매매: 3개월 5건 → 3개월 · 적으면 1년 · 없으면 대표값 없이 마지막 매매만 참고', [o([5, 9, 21000, 20000]), o([2, 9, 21000, 20000]), o(null)].map(i => { const v = K.valueOf(i, 's'); return [v.v, v.main !== '', v.old !== '', i.sale && i.sale.rep.m]; }), [[21000, true, false, 3], [20000, true, false, 12], [0, false, true, null]]);
    const cell = { j: { n: [1, 30000, 7, 28000], a: [3, 1, 9, 1] }, w: { n: [6, 1000, 55, 20, 900, 50], a: [8, 1, 1, 30, 1, 1] } };
    const v = K.villaDong(['정관읍 모전리', 129, 35, null, 3, [9, 99999, '202612'], [9, 1, 999, '202612'], { j: [20261201, 40000, 50] }, null, cell], { to: '202612', rpr: PR, dn: [['정관읍 모전리']] }, G);
    t('빌라 전세·월세: 신규 계약, 전세는 1년(7건)·월세는 3개월(6건) — 예전 건물별 값은 안 씀', [K.valueOf(v, 'j').v, v.jn.m, K.valueOf(v, 'w').v, v.wn.m], [28000, 12, 55, 3]);
    const v0 = K.villaDong(['가동', 129, 35, null, 3, [9, 99999, '202612'], null, { j: [20200101, 40000, 50] }, null, null], { to: '202612', rpr: PR }, G); t('1년에 신규 전세가 없으면 대표값 없음(마지막 거래만 날짜와 함께)', [K.valueOf(v0, 'j').main, K.valueOf(v0, 'j').old !== ''], ['', true]);
    const doc = { to: '202612', rm: '202601', m0: '202601', rto: '202612', pr: PR, rpr: PR, dn: [['정관읍'], ['정관읍 모전리'], ['가동']] };
    const h = K.houseDong(['정관읍', 129, 35, { p36: 11111, n36: 9 }, [['30㎡ 미만', 5, 5, [0, 77777], [0, 1], [0, 1], 25, cell]], null, [[2, 40000, 0], null], cell], doc, G);
    t('단독: 매매 1년 2건도 값(참고 표시) · 전월세는 동 전체 신규 계약 · 면적대도 같은 규칙 · 읍 전체임을 앎', [K.valueOf(h, 's').v, K.houseSale(h).few, K.valueOf(h, 'j').v, K.valueOf(h, 'w').v, h.rent[0].j.v, h.town], [40000, true, 28000, 55, 28000, true]);
    const h0 = K.houseDong(['가동', 129, 35, { p36: 11111, n36: 9 }, [], { s: [20240101, 33333, 90, 80] }, [null, null], null], doc, G); t('단독 매매: 1년에 없으면 3년 값을 대표로 쓰지 않음', [K.valueOf(h0, 's').main, K.valueOf(h0, 's').old !== '', h0.town], ['', true, false]); }
  console.log(`rep-same: ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
})();
