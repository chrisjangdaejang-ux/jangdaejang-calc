/* 읍·면·리 이름 견주기(trade-list dongHit·dongPlan 한 곳) — 실행: node tools/ri-scope-test.js (인터넷 안 씀)
   2027-01-02: 연도별 원자료 12종이 '애월읍'까지만 적혀, '애월읍 하귀1리'를 물으면 0건이라고 하거나 말없이 제주시 전체를 답하던 것 */
'use strict';
const zlib = require('zlib'), path = require('path'), A = f => require(path.join(__dirname, '..', 'assets', f)), TL = A('trade-list.js'), T = A('assistant-tools.js'), V = A('volume-core.js'), HY = A('house-yield.js'), M = A('mine-core.js');
global.fetch = async () => ({ ok: false, status: 500, json: async () => null, arrayBuffer: async () => null });
let ok = 0, bad = 0; const t = (n, c, d) => { if (c) ok++; else { bad++; console.log('  실패 ' + n, JSON.stringify(d === undefined ? '' : d).slice(0, 600)); } };
const S = P => [[...P.hit].sort(), P.wide, P.part], eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
t('이름 견주기', [['애월읍 하귀1리', '애월읍 하귀1리', 1], ['애월읍', '애월읍 하귀1리', 2], ['애월읍 하귀2리', '애월읍 하귀1리', 0], ['한림읍', '애월읍 하귀1리', 0], ['애월읍 하귀1리', '애월읍', 1], ['애월읍 하귀1리', '하귀1리', 1], ['성수동1가', '성수동', 1], ['성수동1가', '성수동2가', 0], ['중앙동', '중동', 0], ['애월읍', '하귀1리', 0], ['동면 신기리', '동면', 1], ['답십리동', '답십리', 1], ['청량리동', '청량리', 1], ['수유동', '하귀리', 0]].every(x => TL.dongHit(x[0], x[1]) === x[2]));
t('예전 자료: 읍 전체로 넓히고 밝힘', eq(S(TL.dongPlan(['애월읍', '한림읍', '연동'], '애월읍 하귀1리')), [['애월읍'], ['애월읍'], []]) && /애월읍까지만 적혀 있어 하귀1리만 따로 셀 수 없어요/.test(TL.dongSay(TL.dongPlan(['애월읍'], '애월읍 하귀1리'), '애월읍 하귀1리')));
t('새 자료: 그 리만', eq(S(TL.dongPlan(['애월읍 하귀1리', '애월읍 하귀2리'], '애월읍 하귀1리')), [['애월읍 하귀1리'], [], []]));
t('새 자료: 그 리 거래가 정말 없으면 넓히지 않음(0건이 사실)', eq(S(TL.dongPlan(['애월읍 하귀2리'], '애월읍 하귀1리')), [[], [], []]));
t('새 자료: 리가 비어 있는 줄은 그 리라고도 아니라고도 하지 않음', eq(S(TL.dongPlan(['애월읍 하귀1리', '애월읍 (리 미기재)'], '애월읍 하귀1리')), [['애월읍 하귀1리'], [], ['애월읍']]) && eq(S(TL.dongPlan(['애월읍 하귀2리', '애월읍 (리 미기재)'], '애월읍 하귀1리')), [[], [], ['애월읍']]));
t('두 모양이 섞임: 그 리가 적힌 줄만 + 모르는 줄이 있다고 밝힘 · 하나도 없으면 읍 전체', eq(S(TL.dongPlan(['애월읍', '애월읍 하귀1리'], '애월읍 하귀1리')), [['애월읍 하귀1리'], [], ['애월읍']]) && eq(S(TL.dongPlan(['애월읍', '애월읍 하귀2리'], '애월읍 하귀1리')), [['애월읍', '애월읍 하귀2리'], ['애월읍'], []]));
t('면이 다른 같은 이름 리는 섞지 않음', eq(S(TL.dongPlan(['동면 신기리', '북면 신기리'], '동면 신기리')), [['동면 신기리'], [], []]));
/* 실제 읽기: f 에 ri 가 있으면 새 파일, 없으면 예전 파일. 공장·창고의 맨 뒤 'c'·'g' 를 리로 읽지 않음, '리'로 끝나지 않는 이름도 그대로 */
const F0 = { land: 'date,dong,jibun,jimok,zone,area,amt,flag', indu: 'date,dong,jibun,use,zone,area,land,floor,amt,flag,built,bt', house: 'date,dong,type,jibun,area,land,built,amt,d', villa: 'date,dong,jibun,name,area,land,floor,amt,d,type', hrent: 'date,dong,type,area,dep,mon,renew', vrent: 'date,dong,jibun,name,area,floor,dep,mon,renew' };
const ROW = { land: (d, r) => [d, '애월읍', '1*', '대', '', 300, 10000, 0, r], indu: (d, r) => [d, '애월읍', '1*', '공장', '', 100, 200, 1, 50000, 0, 2000, 'g', r], house: (d, r) => [d, '애월읍', '단독', '1*', 100, 200, 2000, 30000, 0, r], villa: (d, r) => [d, '애월읍', '9-1', '가', 60, 20, 3, 20000, 0, '연립', r], hrent: (d, r) => [d, '애월읍', '단독', 60, 1000, 50, 0, r], vrent: (d, r) => [d, '애월읍', '9-1', '가', 60, 3, 1000, 50, 0, r] };
const IX = { dataTo: '202612', months: ['202612'], sido: [{ id: 's15', name: '제주특별자치도', short: '제주' }], sgg: { 50110: { name: '제주시', sido: '제주특별자치도', s: [] }, 50130: { name: '서귀포시', sido: '제주특별자치도', s: [] } } };
const env = (k, Y) => { Object.keys(TL.TXC).forEach(x => delete TL.TXC[x]); return { ix: IX, M, today: '2027-01-02', loadSido: async () => [], loadNR: async () => null, loadAux: async p => (p === 'tx/' + k + '/50110' ? { y: Object.fromEntries(Object.entries(Y).map(([y, v]) => [y, v.r.length])), at: 'r2', from: '20250101', to: '20261220' } : p === 'tx/index' ? { kinds: { [k]: { last: '20261220' } } } : null),
  getBin: async p => { const m = /^tx\/(\w+)\/50110\/(\d{4})/.exec(p); return m && m[1] === k && Y[m[2]] ? zlib.gzipSync(JSON.stringify(Y[m[2]])) : null; } }; };
const old = (k, D) => ({ f: F0[k].split(','), r: D.map(d => ROW[k](d, 'x').slice(0, -1)) }), neu = (k, D) => ({ f: F0[k].split(',').concat('ri'), r: D.map(x => ROW[k](x[0], x[1])) });
const run = (tool, a, E) => T.run({ id: 't', tool, args: a }, E), TK = { land: ['land'], indu: ['factory'], house: ['house'], villa: ['villa'], hrent: ['house', 'rent'], vrent: ['villa', 'rent'] };
(async () => {
  for (const k of Object.keys(F0)) { const D = [20261220, 20261215, 20261210, 20261205, 20261201, 20261120], O = { 2026: old(k, D) }, N = { 2026: neu(k, [[D[0], '하귀1리'], [D[1], '하귀1리'], [D[2], '하귀2리'], [D[3], '협재'], [D[4], ''], [D[5], '하귀2리']]) };
    const q = async (Y, dong) => { const rows = await TL.loadTx(k, '50110', { getJ: env(k, Y).loadAux, getBin: env(k, Y).getBin, tx: k }); const f = TL.filter(rows, { dong }); return [f.length, f.wide || 0, f.part || 0]; };
    t(`${k}: 예전 파일은 읍 전체 6건 + 밝힘`, eq(await q(O, '애월읍 하귀1리'), [6, ['애월읍'], 0]), await q(O, '애월읍 하귀1리'));
    t(`${k}: 새 파일은 그 리 2건, 리 미기재 1건은 따로`, eq(await q(N, '애월읍 하귀1리'), [2, 0, ['애월읍']]) && eq(await q(N, '애월읍 협재'), [1, 0, ['애월읍']]) && eq(await q(N, '애월읍'), [6, 0, 0]), [await q(N, '애월읍 하귀1리'), await q(N, '애월읍')]);
    t(`${k}: 해마다 판이 섞여도`, eq(await q({ 2025: old(k, [20251220]), 2026: N[2026] }, '애월읍 하귀1리'), [2, 0, ['애월읍']]) && eq(await q({ 2025: old(k, [20251220]), 2026: N[2026] }, '애월읍 상귀리'), [7, ['애월읍'], 0]), await q({ 2025: old(k, [20251220]), 2026: N[2026] }, '애월읍 상귀리'));
    const base = { kind: TK[k][0], region: '제주시' }, at = async (Y, dong, x) => run('area_trades', Object.assign({}, base, TK[k][1] ? { deal: 'rent' } : {}, { dong }, x), env(k, Y)), rk = async (Y, dong) => run('nonres_rank', Object.assign({}, TK[k][1] ? { kind: 'wolse', house_type: TK[k][0] } : { kind: TK[k][0] }, { region: '제주시', dong }), env(k, Y));
    for (const [nm, f] of [['시세', at], ['순위', rk]]) { for (const w of ['애월읍 하귀1리', '하귀1리', '애월읍하귀1리']) { const r = await f(O, w), h = (r.value || {}).head || ''; t(`${k} ${nm} '${w}' 예전 파일: 애월읍 전체임을 밝히고 리 이름을 제목으로 쓰지 않음`, r.ok && /애월읍까지만 적혀 있어 하귀1리만/.test(h) && !/제주시 애월읍 하귀1리|거래가 없어|제주시 전체/.test(h), r); }
      const r = await f(N, '하귀1리'), h = (r.value || {}).head || ''; t(`${k} ${nm} 새 파일: 그 리의 값`, r.ok && /제주시 애월읍 하귀1리/.test(h) && !/까지만 적혀/.test(h), r); }
    const c = await at(O, '애월읍 하귀1리', { from: '2026-12-01', to: '2026-12-31' }); t(`${k} 기간을 정한 시세도 밝힘`, c.ok && /까지만 적혀/.test(JSON.stringify(c.value.scope_note)), c); }
  /* 이름 풀기: 법정 이름이 나뉜 리 · 지역 글 끝의 리 · 같은 이름이 여러 읍·면 · 리가 아닌 이름 */
  { const E = env('land', { 2026: neu('land', [[20261220, '하귀1리'], [20261215, '하귀2리'], [20261210, '상귀리']]) }); let r = await run('area_trades', { kind: 'land', region: '제주시', dong: '하귀리' }, E); t("'하귀리' → 하귀1리·하귀2리", r.ok && /하귀1리·하귀2리라서 함께/.test(JSON.stringify(r)) && !/까지만 적혀/.test(r.value.head), r);
    r = await run('area_trades', { kind: 'land', region: '제주시 애월읍 하귀1리' }, E); t('지역 글 끝에 붙은 읍·리', r.ok && /제주시 애월읍 하귀1리/.test(r.value.head), r);
    const F = await TL.riFind(['50110', '50130'], '신흥리'); t('같은 이름이 여러 곳이면 여러 곳', F.length === 2 && F[0].emd === '조천읍' && F[1].emd === '남원읍', F); r = await run('nonres_rank', { kind: 'land', region: '제주', dong: '신흥리' }, E); t('여러 곳이면 되물음', !r.ok && r.why === 'need' && /조천읍/.test(r.ask.t) && /남원읍/.test(r.ask.t), r);
    t('리 이름이 아니면 그대로', eq(await TL.riFind(['11230'], '청량리'), [])); }
  /* 거래량: 새 칸 er 가 있으면 리, 없으면 읍·면 + 밝힘, er 에 없는 리는 0건 */
  { const n25 = v => new Array(25).fill(v), FL = er => ({ to: '202612', n: '제주시', s: { n: n25(100), h: n25(1) }, e: { 애월읍: { n: n25(10), h: n25(0) } }, ...(er ? { er } : {}) }), LI = { to: '202612', v: 'x', sido: [{ n: '제주특별자치도', g: [{ c: '50110', n: '제주시' }] }] }, q = async (er, dong) => { V.setFetch(async p => (/index/.test(String(p)) ? LI : FL(er))); return V.query({ kind: 'land', code: '50110', dong, months: 3 }); };
    if (V.setFetch) { let r = await q(null, '애월읍 하귀1리'); t('거래량 예전 파일: 애월읍 + 밝힘', r.ok && r.value.dongSum.dong === '애월읍' && r.value.dongSum.now === 30 && /애월읍 전체/.test(r.value.scope_note), r.value || r); const er = { '애월읍 하귀1리': { n: n25(2), h: n25(0) } }; r = await q(er, '애월읍 하귀1리'); t('거래량 새 파일: 그 리', r.ok && r.value.dongSum.dong === '애월읍 하귀1리' && r.value.dongSum.now === 6 && !r.value.scope_note, r.value || r); r = await q(er, '애월읍 상귀리'); t('거래량 새 파일에 없는 리는 0건(넓히지 않음)', r.ok && r.value.dongSum.now === 0 && !r.value.scope_note, r.value || r); } }
  console.log(`ri-scope: ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
})();
