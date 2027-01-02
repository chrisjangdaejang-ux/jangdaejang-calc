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
const ED = 'abcdef012345', NK = R.keySum([].concat(...Object.keys(r).map(k => Object.keys(r[k]).map(b => k + '|' + b)))), ixr = { nk: { [G]: NK, 99987: NK, 99977: NK, 99957: NK }, v: '2027-01-02', to: '202612', fp: { [G]: ED, 99987: ED, 99977: ED, 99957: ED } };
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
  for (const [nm, g, sd, file] of [['404', '99997', 's98', null], ['판 다름', '99987', 's88', { ed: { 99987: 'old' } }], ['판 표시 없음', '99977', 's78', {}]]) {
    const B = fresh(g), f = raw(g, file ? { ['price/rep/' + sd + '.json']: Object.assign({ pr: { [g]: repFile.pr[G] }, r: { [g]: wrong } }, file) } : null), lb = await R.attach(B, [g], () => sd, f);
    t(nm + ' → 원래 파일에서 같은 값', [lb.lost, B.map(u => pick(u.rep))], [[], A.map(u => pick(u.rep))]);
    t(nm + ' → 지도 파일을 읽지 않음', f.calls.filter(p => /^pmap/.test(p)), []);
  }
  /* 지도: 판 표시 없는 예전 지도 파일은 칸을 바꿔 씀, 표시가 맞으면 그대로(큰 파일을 더 받지 않음) */
  { const g = '99967', f = raw(g), d = await R.freshMap(badMap(g), g, f);
    t('지도 칸 = 내 집', d.d.map(x => pick(C.periodPick(x[6] && x[6]['84㎡대'], d.pr))), list.map(u => pick(P.bandRep(u, list))));
    const good = Object.assign(badMap('99957'), { ed: ED }); good.d.forEach((x, i) => { const q = r[R.unitKey(list[i])]; x.length = 6; if (q) x[6] = q; }); const f2 = raw('99957'), gd = await R.freshMap(good, '99957', f2); t('지문이 맞고 온전하면 그대로(원래 파일을 안 받음)', [gd.d === good.d, gd.rep, f2.calls.filter(p => !/index/.test(p))], [true, 1, []]);
    let thrown = false; await R.freshMap(badMap('99947'), '99947', () => Promise.reject(new Error('net'))).catch(() => { thrown = true; }); t('원래 파일을 못 받으면 틀린 칸을 쓰지 않음', thrown, true); }
  /* ChatGPT #1075 반례: 지문은 맞는데 단지·평형이 빠짐 · 3개월 > 1년 · 없는 날짜 · 금액 없는 칸 → 모두 원래 파일에서 다시 셈(0 이나 예전 월별 값으로 보이지 않음) */
  { let gi = 99900; const bad = { '단지 빠짐': c => { delete c.r[R.unitKey(U.many)]; }, '평형 빠짐': c => { c.r[R.unitKey(U.many)] = {}; }, '모두 빠짐': c => { c.r = {}; }, '3개월 > 1년': c => { c.r[R.unitKey(U.many)] = { '84㎡대': [5, 1, 9999, 999999, 1, 1000] }; }, '없는 날짜': c => { c.pr = [20261399, pr.f3, pr.f12].map(String); }, '기간 시작이 안 맞음': c => { c.pr = [pr.to, '20260101', pr.f12]; }, '금액 없음': c => { c.r[R.unitKey(U.many)] = { '84㎡대': [5, 6, 1, null, 1, null] }; }, '다른 단지로 바뀜': c => { const k = R.unitKey(U.many); c.r['가나동|1|엉뚱한아파트'] = c.r[k]; delete c.r[k]; }, '다른 평형으로 바뀜': c => { const k = R.unitKey(U.many); c.r[k] = { '59㎡대': c.r[k]['84㎡대'] }; }, '금액이 글자 Infinity': c => { c.r[R.unitKey(U.many)] = { '84㎡대': [5, 6, 1, 'Infinity', 1, 'Infinity'] }; }, '색인에 평형 수가 없음': c => { c.nk = undefined; } };
    for (const nm in bad) { const g = String(gi--), c = { pr: [pr.to, pr.f3, pr.f12], r: JSON.parse(JSON.stringify(r)), nk: NK }; bad[nm](c); const ix2 = { v: 'x', to: '202612', fp: { [g]: ED }, nk: { [g]: c.nk } };
      const f = raw(g, { 'price/rep/s66.json': { ed: { [g]: ED }, nc: { [g]: 0 }, pr: { [g]: c.pr }, r: { [g]: c.r } } }); R._reset(); const get = p => p === 'price_recent/index.json' ? Promise.resolve(ix2) : f(p);
      const B = fresh(g), lb = await R.attach(B, [g], () => 's66', get); t('리포트 · ' + nm, [lb.lost, B.map(u => pick(u.rep))], [[], A.map(u => pick(u.rep))]);
      const m = Object.assign(badMap(g), { ed: ED, nc: 0, pr: { to: c.pr[0], f3: c.pr[1], f12: c.pr[2] } }); m.d.forEach((x, i) => { const q = c.r[R.unitKey(list[i])]; x.length = 6; if (q) x[6] = q; }); const d = await R.freshMap(m, g, get);
      t('지도 · ' + nm, d.d.map(x => pick(C.periodPick(x[6] && x[6]['84㎡대'], d.pr))), A.map(u => pick(u.rep))); } }
  /* 1년 안 거래가 없으면 지도도 월별 추정으로 채우지 않음 */
  { const s = { units: [], list: [], byKey: new Map() }, doc = { g: G, rep: 1, pr, d: [['가나동', '옛아파트', '5', 127, 37.5, [['84㎡대', 84.9, 4, [0, 0, 9999], 1, 2, 1, 9000, [[20250101, 84.9, 40000]]]]]] }; C.mergeGu(s, doc, 's99', 36); const b = C.bandInfo(s.list[0].bands[0], Array.from({ length: 36 }, (_, i) => String(202401 + i % 12 + Math.floor(i / 12) * 100))); t('지도: 온전한 묶음에 칸이 없으면 값 없음(예전: 월별 9,999만/평으로 25.7억)', [b.price, b.src !== 'est'], [0, true]); }
  /* 전에 붙은 값 지우기 · 첫 색인이 빈 내용이면 다음에 다시 받음 */
  { R._reset(); const g = '99800', Z = fresh(g); Z.forEach(u => { u.rep = { med: 111111 }; }); const l = await R.attach(Z, [g], () => 's55', () => Promise.reject(new Error('net'))); t('못 받으면 전에 붙어 있던 값도 지움', [l.lost, Z.some(u => REC.hasPrice(u) || REC.unitPrice(u) > 0)], [[g], false]);
    R._reset(); let n = 0; const g5 = '99801', g6 = '99802', get = p => p === 'price_recent/index.json' ? Promise.resolve(n++ ? { v: 'x', to: '202612', fp: { [g6]: ED }, nk: { [g6]: NK } } : {}) : p === 'price/rep/s44.json' ? Promise.resolve({ ed: { [g6]: ED }, pr: { [g6]: [pr.to, pr.f3, pr.f12] }, r: { [g6]: r } }) : raw(g5)(p);
    await R.attach(fresh(g5), [g5], () => 's44', get); const Q6 = fresh(g6), l6 = await R.attach(Q6, [g6], () => 's44', get); t('빈 색인을 기억하지 않음', [l6.lost, pick(Q6[0].rep), n], [[], pick(A[0].rep), 2]); }
  { const RT = typeof window !== 'undefined' && window ? window : globalThis, T0 = RT.JDJ_TLIST; RT.JDJ_TLIST = { periodEnd: () => ({ to: '20200101' }) }; const a = R.periodEnd('20261201', '20261230'); RT.JDJ_TLIST = T0; t('기간 끝 날: 거래 목록의 함수가 있으면 그것을 부름', a, '20200101');
    const T = RT.JDJ_TLIST; if (T && T.periodEnd) { const own = (L, E) => { RT.JDJ_TLIST = null; const v = R.periodEnd(L, E); RT.JDJ_TLIST = T; return v; }, P = [['20261201', '20261230'], ['20260901', '20261230'], ['20260930', '20261230'], ['', '20261230'], ['20261230', '']]; t('두 식이 같음', P.map(p => own(...p)), P.map(p => T.periodEnd(...p).to)); } }
  /* ChatGPT #1075 4832ad87 반례 */
  { const mk = (g, d) => [g, '가동', g, '84㎡대', 84, 9, [], '', '1', 1, null, d], U = [mk('G1', [[20261231, 84, 1, 100, 0, 0]]), mk('H1', [1, 2, 3, 4, 5, 6].map(i => [20261009 + i, 84, 1, 200 + i, 0, 0]))], M2 = ['202612'];
    R.endOf('G1', U); t('한 배열에 두 지역: 마지막 계약일을 지역마다 따로', [R.endOf('G1', U), R.endOf('H1', U)], ['20261231', '20261015']);
    const bad = mk('J1', [[20261201, 84, 1, 1000, 0, 0], [20260231, 84, 1, 9, 0, 0], [20261202, 0, 1, 9, 0, 0], [20261203, 84, 1, 'NaN', 0, 0], [20269999, 84, 1, 9, 0, 0]]); const r = R.repOf(bad, [bad], M2); t('없는 날짜·면적 0·숫자 아닌 금액은 세지 않음', [r.n, r.med, r.to], [1, 1000, '20261201']);
    const pu = mk('K1', [[20261201, 84, 1, 1000, 0, 0]]); await R.withRec('K1', Promise.resolve({ units: [pu] }), () => Promise.reject(Object.assign(new Error('x'), { status: 500 }))); t('이번 달 신고분을 못 받으면 값 옆에 밝힘', /이번 달 신고분은 받지 못해/.test(R.repText(R.repOf(pu, [pu], M2))), true);
    await R.withRec('K1', Promise.resolve({ units: [pu] }), () => Promise.reject(Object.assign(new Error('x'), { status: 404 }))); t('404(이번 달 파일 없음)는 정상', /받지 못해/.test(R.repText(R.repOf(pu, [pu], M2))), false);
    await R.withRec('K1', Promise.resolve({ units: [pu] }), () => Promise.resolve({ to: '202612', u: { a: [] } })); await R.withRec('K1', Promise.resolve({ units: [pu] }), () => Promise.resolve({ to: '202612', last: 20261230, u: {} })); t('고쳐진 신고분을 다시 받음', R.RECS.K1.last, 20261230); delete R.RECS.K1; }
  /* 지도: 첫 색인이 지문 없음·nk 없음·지문 다름이고 원래 파일도 실패 → 던짐. 다음에 색인이 정상이면(원래 파일은 계속 실패) 색인부터 다시 받아 회복(ChatGPT #1075 63a36e92 반례 3개) */
  for (const [nm, first] of [['지문이 빈 색인', { v: 'x', fp: {} }], ['nk 없는 색인', g => ({ v: 'x', fp: { [g]: ED } })], ['지문이 다른 색인', g => ({ v: 'x', fp: { [g]: 'zzz' }, nk: { [g]: NK } })]]) {
    R._reset(); const g = '99957'; let n = 0, thrown = false; const good = () => { const m = Object.assign(badMap(g), { ed: ED }); m.d.forEach((x, i) => { const q = r[R.unitKey(list[i])]; x.length = 6; if (q) x[6] = q; }); return m; };
    const get = p => p === 'price_recent/index.json' ? Promise.resolve(n++ ? { v: 'y', fp: { [g]: ED }, nk: { [g]: NK } } : typeof first === 'function' ? first(g) : first) : Promise.reject(new Error('net'));
    await R.freshMap(good(), g, get).catch(() => { thrown = true; }); const m = good(), d = await R.freshMap(m, g, get).catch(() => null);
    t('지도 실패 뒤 회복: ' + nm, [thrown, n, !!d && d.d === m.d], [true, 2, true]); }
  { R._reset(); const g = '99803'; let up = false; const get = p => !up ? (p === 'price_recent/index.json' ? Promise.resolve({ v: 'x', to: '202612' }) : e404()) : p === 'price_recent/index.json' ? Promise.resolve({ v: 'x', to: '202612', fp: { [g]: ED }, nk: { [g]: NK } }) : p === 'price/rep/s33.json' ? Promise.resolve({ ed: { [g]: ED }, pr: { [g]: [pr.to, pr.f3, pr.f12] }, r: { [g]: r } }) : e404();
    const Q = fresh(g), a1 = await R.attach(Q, [g], () => 's33', get); up = true; const a2 = await R.attach(Q, [g], () => 's33', get); t('지문 없음·404 로 못 받았다가 회복되면 다시 받음', [a1.lost, a2.lost, pick(Q[0].rep)], [[g], [], pick(A[0].rep)]); }
  t('열쇠 지문 = 엔진과 같은 값', R.keySum(['가동|1|ㄱ|84㎡대', 'a']), [2, 3463627008]);
  /* 끝 날을 전국 끝으로 옮긴 구: 글자로 적는 기간과 같은 창으로 셈(지역의 오래된 끝 날로 세지 않음) */
  for (const [nm, days, want] of [['2년 전 5건', ['20240116', '20240117', '20240118', '20240119', '20240120'], null], ['지난해 끝 5건', ['20251226', '20251227', '20251228', '20251229', '20251230'], null], ['넉 달 전 5건', ['20260820', '20260820', '20260820', '20260820', '20260820'], [12, 5, 120000]], ['최근 5건', ['20261120', '20261120', '20261120', '20261120', '20261120'], [3, 5, 120000]]]) {
    const u = ['99700', '가동', 'ㄱ', '84㎡대', 84.9, 5, S36(0), '', '1', null, null, days.map(d => D(+d, 120000)).reverse()], rec = { to: '202612', E: '20261231', last: null, u: {} }, c = R.cellsOf({ months: ['202612'], units: [u] }, rec), v = R.fromBand((c.r['가동|1|ㄱ'] || {})['84㎡대'], c.pr); P.RECX['99700'] = rec; P.PTO['99700'] = '202612'; const m = P.bandRep(u, [u]);
    t('끝 날 규칙 · ' + nm, [v && [v.m, v.n, v.med], m && [m.m, m.n, m.med], v ? v.to : ''], [want, want, want ? (nm === '최근 5건' ? '20261120' : '20261231') : '']); }
  t('면적 0 인 줄은 거래로 세지 않음(엔진과 같게)', R.dealWin([[20261201, 0, 1, 300000], [20261201, 84, 1, 100000]], '20261230', 3).n, 1);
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
    t('내 집 → 세금·정책 칸에 넘기는 집값도 대표값', (m.match(/price: \(rr \? rr\.med : 0\) \|\| \(?last/g) || []).length, 4); t('내 집이 넘기는 집값에 월별 추정을 쓰지 않음', /rr\.med : 0\) \|\| sm\.price/.test(m), false); t('단지 비교 최근 시세 = 대표값', /P\.bandRep\(u, sg\.units\)/.test(k) && /price: rr \? \{ v: rr\.med/.test(k), true); }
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
  /* ---------- 갭·전세가율·수익률 한 함수(gapOf) ---------- */
  { const S = (n, d, a, v) => Array.from({ length: n }, () => [d, a, 3, v]), Q = (n, d, a, dep, mon, rn) => Array.from({ length: n }, () => ({ date: String(d), area: a, dep, mon, renew: rn || '신규' })), to = 20261230;
    const sale = [].concat(S(5, 20261201, 84, 100000), S(1, 20260201, 84, 50000), S(3, 20261201, 59, 999), S(4, 20270101, 84, 1), S(4, 20250101, 84, 1)), rent = [].concat(Q(5, 20261201, 84, 60000, 0), Q(9, 20261201, 84, 1, 0, '갱신'), Q(2, 20261201, 84, 20000, 200), Q(1, 20260301, 84, 10000, 300), Q(4, 20261201, 59, 7, 0));
    const r = R.gapOf({ sale, rent, to, band: [75, 95], same: true });
    t('갭: 둘 다 3개월 5건 → 3개월 · 다른 면적대·갱신·끝 날 뒤·1년 밖은 안 섞임 · 쓴 면적을 함께', [r.gap.ok, r.gap.m, r.gap.v, r.gap.r, r.gap.ns, r.gap.nj, r.gap.few, r.gap.sa, r.gap.ja], [true, 3, 40000, 0.6, 5, 5, false, 84, 84]);
    t('수익률: 월세가 적으면 매매도 같은 1년으로', [r.yld.ok, r.yld.m, r.yld.ns, r.yld.nw, r.yld.sale, r.yld.dep, r.yld.mon, +r.yld.v.toFixed(4), r.yld.few], [true, 12, 6, 3, 100000, 20000, 200, 0.03, true]);
    const w = o => { const z = R.gapOf(Object.assign({ sale, rent, to, band: [75, 95], same: true }, o)); return [z.gap.ok, z.gap.v, z.gap.why !== '', z.yld.ok, z.yld.v, z.yld.why !== '']; }, no = [false, null, true, false, null, true];
    t('같은 건물이 아니면·자료를 못 받으면·끝 날을 모르면 숫자 없이 까닭', [w({ same: false }), w({ rent: null }), w({ sale: null }), w({ to: '' }), w({ sale: [] }), w({ rent: [] })], [no, no, no, no, no, no]);
    t('같은 면적대라도 크기가 다르면(22㎡ 매매·44㎡ 전세) 안 견줌', (z => [z.gap.ok, z.gap.v, /크기가 달라/.test(z.gap.why), z.gap.sa, z.gap.ja])(R.gapOf({ sale: S(5, 20261201, 22, 10000), rent: Q(5, 20261201, 44, 15000, 0), to, same: true })), [false, null, true, 22, 44]);
    t('갱신 전세만 있으면 그렇게 적음 · 구분이 안 적힌 계약은 신규로 세지 않음', [R.gapOf({ sale: S(5, 20261201, 84, 100), rent: Q(3, 20261201, 84, 50, 0, '갱신'), to, same: true }).gap.why, R.gapOf({ sale: [[20261201, 84, 1, 100]], rent: [[20261201, 84, 1, 50, 0, 2]], to, same: true }).gap.nj], ['최근 1년에 이 면적의 신규 전세 계약이 없어요(갱신 전세 3건은 빼요)', 0]);
    t('보증금이 매매가보다 크면 수익률을 내지 않음', (z => [z.ok, z.v, /보증금이/.test(z.why)])(R.gapOf({ sale: S(5, 20261201, 84, 1000), rent: Q(5, 20261201, 84, 2000, 10), to, same: true }).yld), [false, null, true]);
    t('전세가 매매보다 높으면 음수 갭 그대로', (z => [z.ok, z.v, z.r])(R.gapOf({ sale: S(5, 20261201, 84, 1000), rent: Q(5, 20261201, 84, 1200, 0), to, same: true }).gap), [true, -200, 1.2]); }
  /* ---------- 금액의 구분(실거래 · 마지막 실거래 · 추정) ---------- */
  { const K = globalThis.JDJ_MAPK, old = { hm: '202610', to: '202612' }, o1 = K.offiItem(['가동', '1', '가텔', 2010, 30, 127, 37.5, [0, 300, 300, 300], 9, [], [20261215, 5000, 30]], old, G), o2 = K.offiItem(['가동', '1', '가텔', 2010, 30, 127, 37.5, [0, 300, 300, 300], 9, [], null], old, G);
    t('예전 오피스텔 파일: 면적당 값 × 대표 면적은 대표값으로 안 씀 → 마지막 실거래, 그것도 없으면 추정임을 밝힌 참고', [o1, o2].map(i => { const v = K.valueOf(i, 's'); return [v.main, v.src]; }), [['', 'last'], ['', 'est']]);
    t('대표값은 deal, 지도 아파트도 구분', [A[0].rep.src, C.bandInfo(Object.assign(U.many.slice(), { q3: A[0].rep }), []).src, C.bandInfo(U.many.slice(), ['202612']).src], ['deal', 'deal', '']);
    t('구분 글자', Object.keys(R.SRC_TXT), ['deal', 'last', 'est']); }
  console.log(`rep-same: ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
})();
