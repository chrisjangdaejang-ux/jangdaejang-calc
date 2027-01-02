/* 실제 계약 순위(deal-rank · region_rank · nonres_rank · 예산 검색) 반례 고정 — 실행: node tools/rank-true-test.js (인터넷 안 씀)
   2027-01-02 대표 '제주에서 가장 비싼 아파트' — 13억 계약을 두고 11억 대를 1위로 답함 · #1036 독립 검증의 신규 단지 25억·해제 50억 · 빠진 자료를 통과로 세던 것 */
'use strict';
const zlib = require('zlib'), path = require('path'), A = f => require(path.join(__dirname, '..', 'assets', f)), AT = A('assistant-tools.js'), DR = A('deal-rank.js'), TL = A('trade-list.js'), F = A('asst-facts.js'), M = A('mine-core.js');
global.fetch = async () => ({ ok: false, status: 500, json: async () => null, arrayBuffer: async () => null });
let ok = 0, bad = 0; const t = (n, c, d) => { if (c) ok++; else { bad++; console.log('  실패 ' + n, JSON.stringify(d === undefined ? '' : d).slice(0, 500)); } };
const MS = Array.from({ length: 36 }, (x, i) => { const v = 2026 * 12 + 11 - 35 + i; return `${Math.floor(v / 12)}${String(v % 12 + 1).padStart(2, '0')}`; });
const IX = { dataTo: '202612', months: MS, sido: [{ id: 's15', name: '제주특별자치도', short: '제주' }], sgg: { 50110: { name: '제주시', sido: '제주특별자치도', s: [] }, 50130: { name: '서귀포시', sido: '제주특별자치도', s: [] } } };
/* 원자료 줄: 제주시 연동 대림 139㎡ 는 6개월에 한 건(13억), 한화는 여러 건 */
const J = [[20261024, '연동', '1399-1', '대림이편한세상2차', 139.52, 4, 130000, 0, '2002'], [20260421, '연동', '1399-1', '대림이편한세상2차', 139.52, 11, 135000, 0, '2002'], [20261012, '노형동', '731-2', '한화', 126.09, 9, 119000, 0, '2002'], [20261101, '노형동', '731-2', '한화', 126.09, 3, 108000, 1, '2002'], [20261223, '연동', '1399-1', '대림이편한세상2차', 119.3, 14, 117000, 0, '2002'], [20261202, '애월읍', '3015', '효성', 84.95, 1, 45194, 1, '2024'], [20261202, '애월읍', '3015', '효성', 84.95, 1, 45194, 1, '2024'], [20261202, '애월읍', '3015', '효성', 84.95, 2, 45194, 1, '2024'], [20261005, '이도이동', '5', '원룸', 17.1, 2, 5000, 0, '2015']];
const S = [[20261111, '강정동', '1', '중흥', 84.9, 3, 48800, 0, '2015'], [20261112, '강정동', '1', '중흥', 84.9, 5, 49000, 0, '2015']];
const unit = (g, d, n, b, j, L) => [g, d, n, b, L[0][1], 0, MS.map(() => 0), '0'.repeat(36), j, null, null, L];
const PR = { 50110: { months: MS, hist: { to: '202612' }, units: [unit('50110', '연동', '대림이편한세상2차', '134㎡대', '1399-1', [[20261024, 139.52, 4, 130000, 0, 0], [20260421, 139.52, 11, 135000, 0, 0]]), unit('50110', '애월읍 하귀1리', '효성', '84㎡대', '3015', [[20261202, 84.95, 1, 45194, 1, 0]])] }, 50130: { months: MS, hist: { to: '202612' }, units: [] } };
const env = (D, x) => { Object.keys(TL.TXC).forEach(k => delete TL.TXC[k]); Object.keys(TL.REC).forEach(k => delete TL.REC[k]); x = x || {};
  const files = Object.assign({}, ...Object.entries(D).map(([p, R]) => { const y = {}; R.forEach(r => { const k = String(r[0]).slice(0, 4); y[k] = (y[k] || 0) + 1; }); return { ['tx/' + p]: { y, at: 'r2', from: '20240101', to: R.length ? String(Math.max(...R.map(r => r[0]))) : '' } }; }), x.files);
  return { ix: IX, M, today: x.today || '2027-01-02', loadSido: async () => x.score || [], loadAux: async p => (x.lost && x.lost.test(p) ? null : files[p] || (/^price\//.test(p) ? PR[p.slice(6)] : null) || null), loadNR: async () => null,
    getBin: async p => { const m = /^tx\/(\w+\/\d{5})\/(\d{4})/.exec(p); if (!m || !D[m[1]] || (x.lost && x.lost.test(p))) return null; const r = D[m[1]].filter(z => String(z[0]).slice(0, 4) === m[2]); return zlib.gzipSync(JSON.stringify({ r: x.stale && x.stale.test(p) ? r.concat([[20261220, '연동', '1', '취소된집', 84, 1, 500000, 0, '']]) : r })); } }; };
const run = (tool, args, E) => AT.run({ id: 't', tool, args }, E), BASE = { 'apt/50110': J, 'apt/50130': S };
(async () => {
  let r = await run('region_rank', { region: '제주도', metric: 'hi' }, env(BASE)), v = r.value;
  t('제주 최고: 한 건뿐인 13억 계약이 1위', r.ok && /^1\. 제주시 연동 대림이편한세상2차 · 전용 139\.52㎡ — 13억 원 .*2026\.10\.24 계약 4층, 중개거래/.test(v.rows[0]), r);
  t('제목·표 이름이 실제 최고 계약', /실제 최고 계약/.test(v.head) && /실제 최고 계약/.test(r.tbl.cap) && r.tbl.head.indexOf('실제 계약금액') > 0 && r.tbl.sort_basis === '실제 계약금액 높은 순', r.tbl);
  t('대표 시세 순위는 다른 이름·다른 표', r.tbl2 && /대표 시세 순위/.test(r.tbl2.cap) && /대표 시세/.test(v.rep.head) && !/실제 최고 계약/.test(r.tbl2.cap), r.tbl2);
  t('대표 시세는 가운데값(13억·13억 5,000만 → 13억 2,500만)', r.tbl2.rows[0][2] === '13억 2,500만 원' && /^2건/.test(r.tbl2.rows[0][3]), r.tbl2.rows);
  t('최근 1년으로 넓힌 더 비싼 계약을 밝힘', (v.notes || []).some(x => /최근 1년.*13억 5,000만 원.*2026\.04\.21/.test(x)), v.notes);
  t('계약 건수와 단지 수는 다른 칸', v.deals === 10 && v.total === 10 && /계약 건수/.test(v.total_is) && v.danji === 5 && /단지 수/.test(v.danji_is) && /계약 10건 · 단지 5곳/.test(r.tbl.cap), { d: v.deals, n: v.danji, cap: r.tbl.cap });
  const fR = r; r = await run('region_rank', { region: '제주', metric: 'hi', price_max: 46000 }, env(BASE)); t('같은 날 같은 조건 계약은 한 줄, 건수는 모두 셈', r.value.rows.filter(x => /효성/.test(x)).length === 1 && /같은 날 같은 조건 3건/.test(r.value.rows[0]) && r.value.deals === 4, r.value);
  t('표 줄 수 = 식별 칸 수 · 단지 상세 주소 · 읍·면은 리까지', r.places.length === r.tbl.rows.length && /^mine\/\?d=50110/.test(r.tbl.hrefs[0]) && r.places[0].d === '애월읍 하귀1리', r.places); r = fR;
  const f = F.factsOf('region_rank', r); t('사실표: 실제 계약·대표 시세·건수·단지 수가 다른 이름', f.some(x => /1위 .*거래가\(실제 계약 한 건\)/.test(x.t) && x.v === '13억 원') && f.some(x => /^대표 시세 1위/.test(x.t)) && f.some(x => /계약 건수/.test(x.t) && x.v === '10건') && f.some(x => /단지 수/.test(x.t) && x.v === '5곳'), f);
  r = await run('region_rank', { region: '제주', metric: 'lo' }, env(BASE)); t('최저: 작은 집 한 건까지', /원룸.*5,000만 원/.test(r.value.rows[0]), r.value && r.value.rows);
  r = await run('region_rank', { region: '제주', metric: 'pp' }, env(BASE)); t('3.3㎡당: 면적으로 나눈 값 순', /3\.3㎡당 가장 비싼 실제 계약/.test(r.value.head) && /대림이편한세상2차 · 전용 119\.3㎡/.test(r.value.rows[0]), r.value && r.value.rows);
  r = await run('region_rank', { region: '제주', metric: 'vol' }, env(BASE)); t('거래량: 단지별 건수', /효성 — 3건/.test(r.value.rows[0]) || /대림이편한세상2차 — 3건/.test(r.value.rows[0]), r.value && r.value.rows);
  r = await run('region_rank', { region: '제주', metric: 'hi', price_max: 50000 }, env(BASE)); t('금액 조건은 말했을 때만 제목에', /5억 원 이하/.test(r.value.head) && /4억 9,000만/.test(r.value.rows[0]), r.value);
  /* 새 달: 처음 나온 단지 25억 · 해제 50억 */
  const jan = [[20270102, '노형동', '77', '새단지', 84.9, 5, 250000, 0, '2026']];
  r = await run('region_rank', { region: '제주', metric: 'hi' }, env({ 'apt/50110': J.concat(jan), 'apt/50130': S }, { today: '2027-01-03' })); t('새 달 처음 나온 단지 25억이 1위(연도별 원자료)', r.ok && /새단지.*25억 원.*2027\.01\.02/.test(r.value.rows[0]) && /~2027\.01\.02/.test(r.value.head), r.value);
  const rec = { files: { 'price_recent/50110': { to: '202612', last: 20270102, u: { '노형동|77|새단지': [[20270102, 84.9, 5, 250000, 0, '84㎡대', 0], [20270102, 84.9, 9, 500000, 0, '84㎡대', 1]] } } }, lost: /^tx\/apt/, today: '2027-01-03' };
  r = await run('region_rank', { region: '제주시', metric: 'hi' }, env(BASE, rec)); t('연도별 원자료를 못 받으면 시세 파일 + 이번 달 신고분: 새 단지 25억 1위, 해제 50억 제외', r.ok && /새단지.*25억 원/.test(r.value.rows[0]) && !/50억/.test(JSON.stringify(r)), r.value);
  r = await run('region_rank', { region: '제주시', metric: 'hi' }, env(BASE, { stale: /50110\/2026/ })); t('색인과 판이 다른 연도 파일(취소된 50억이 남음) → 시세 파일의 계약으로', r.ok && /13억 원/.test(r.value.rows[0]) && !/50억|취소된집/.test(JSON.stringify(r)), r.value);
  /* 못 받음 · 원래 0건 · 일부만 */
  r = await run('region_rank', { region: '제주', metric: 'hi' }, env({}, { lost: /./ })); t('모두 못 받음: 거래 없음이라고 하지 않음', !r.ok && r.why === 'nodata' && /받지 못했어요/.test(r.value.head) && !/0건/.test(JSON.stringify(r.value)), r);
  r = await run('region_rank', { region: '제주', metric: 'hi' }, env(BASE, { lost: /50110/ })); t('한 곳만 못 받음: 그 곳 이름과 단정 금지', r.ok && r.value.notes.some(x => /제주시 자료를 받지 못해/.test(x)) && /단정하지 마세요/.test(r.value.use), r.value);
  r = await run('nonres_rank', { kind: 'factory', region: '제주' }, env({ 'indu/50110': [], 'indu/50130': [] })); t('원래 거래 없음: 0건이라고 사실대로', !r.ok && r.why === 'nomatch' && /0건/.test(r.value.head), r);
  r = await run('nonres_rank', { kind: 'factory', region: '제주' }, env({ 'indu/50110': [] }, { lost: /50130/ })); t('0건 + 못 받은 곳: 0건이라고 하지 않음', !r.ok && r.why === 'nodata', r);
  /* 독립 검증 반례(#1069 1/2): 파일 없음 · 여러 종류 중 하나만 없음 · 잘린 옛 파일 · 이번 달 파일 못 받음 · 지분 제외 건수 · 대표 시세 기간 */
  const one = (x, n) => Object.assign([{ date: '20261201', dong: '가동', name: '집', jibun: '1', area: 30, land: 30, amt: 123456, dep: 50000, mon: 0, direct: 0 }].slice(0, n), x), D0 = { today: '2027-01-02', dataTo: '202612', metric: 'hi', months: 3, codes: ['50110', '50130'] }, gu = g => IX.sgg[g].name;
  for (const kind of Object.keys(DR.KIND)) { const j = kind === 'wolse' ? r0 => { r0.forEach(y => { y.mon = 50; }); return r0; } : r0 => r0;
    let R = await DR.collect(Object.assign({ kind, rowsFor: async (k, g) => (g === '50110' ? j(one({}, 1)) : one({ none: true }, 0)) }, D0)), Z = DR.answer(R, '제주', '최근 3개월', gu); t(`${kind}: 한 곳의 파일이 없으면 밝히고 단정하지 않음`, !R.sure && R.st.none.join() === '50130' && Z.value.notes.some(x => /서귀포시.*공개 자료 파일이 없어/.test(x)) && /단정하지 마세요/.test(Z.value.use) && !/모두 셌어요/.test(Z.basis[0]), [R.st, Z.value.notes]);
    R = await DR.collect(Object.assign({ kind, rowsFor: async () => one({ none: true }, 0) }, D0)); t(`${kind}: 모두 파일 없음 ≠ 0건`, !R.sure && R.st.none.length === 2, R.st);
    R = await DR.collect(Object.assign({ kind, rowsFor: async () => one({}, 0) }, D0)); t(`${kind}: 모두 읽은 0건은 정말 0건`, R.sure && R.deals === 0 && R.st.zero.length === 2, R.st); }
  { const R = await DR.collect(Object.assign({ kind: 'jeonse', rowsFor: async k => (k === 'hrent' ? one({ none: true }, 0) : one({}, 1)) }, D0)); t('전세: 네 종류 중 단독만 파일이 없어도 일부라고 밝힘', !R.sure && R.st.part.length === 2, R.st); }
  for (const metric of ['pp', 'pplo']) { const sh = { date: '20261201', dong: '가동', jibun: '1', sub: '판매', area: 30, amt: 20000, direct: 1, share: 1 }, R = await DR.collect(Object.assign({}, D0, { kind: 'shop', metric, codes: ['50110'], rowsFor: async () => [Object.assign({}, sh, { amt: 10000, share: 0 }), sh, Object.assign({}, sh)] })); t(`지분 제외 건수 ${metric}: 같은 조건 2건은 2건`, R.deals === 3 && R.share === 2 && R.shareOut === 2, R.shareOut); }
  { const H = { to: '202612', rr: Array.from({ length: 30 }, (x, i) => ['202612' + String(30 - (i % 28)).padStart(2, '0'), '연동', '단독', 50, 10000 + i, 0, '신규']) }; r = await run('nonres_rank', { kind: 'jeonse', house_type: 'house', region: '제주시' }, env({}, { files: { 'house/50110': H } })); t('연도별 색인을 못 받아 최근 30건 파일로 대신하면 일부라고 밝힘', r.ok && r.value.notes.some(x => /제주시 자료는 일부만/.test(x)) && /단정하지 마세요/.test(r.value.use), r.value || r); }
  { const nov = { months: MS.slice(0, -1), hist: { to: '202611' }, units: [unit('50110', '연동', '십일월집', '84㎡대', '1', [[20261110, 84.9, 3, 50000, 0, 0]])] }; r = await run('region_rank', { region: '제주시', metric: 'hi' }, env(BASE, { files: { 'price/50110': nov }, lost: /gz$|price_recent/ })); t('연도 파일·이번 달 파일을 못 받고 시세 파일이 지난달까지면 일부라고 밝힘', r.ok && r.value.notes.some(x => /일부만/.test(x)), r.value || r); }
  { const old = [20240201, 20240202, 20240203].map(d => [d, '연동', '1', '집', 30, 3, 100000, 0]).concat([20261201, 20261202].map(d => [d, '연동', '1', '집', 30, 3, 10000, 0])); r = await run('nonres_rank', { kind: 'offi', region: '제주시', period: 'm36' }, env({ 'offi/50110': old })); t('3년을 물어도 대표 시세는 표에 적은 최근 1년만', r.ok && /10억/.test(r.value.rows[0]) && r.tbl2.rows[0][2] === '1억 원' && /^2건/.test(r.tbl2.rows[0][3]), r.tbl2 || r); }
  /* 아파트 밖 모든 종류·지분·시·도 전체 */
  const B = { 'bldg/50110': [[20260901, '연동', '1**', '숙박', '', 5000, 1000, null, 900000, 0, 2000], [20260902, '연동', '2**', '업무', '', 3000, 500, null, 950000, 3, 2000], [20260903, '이도동', '3**', '판매', '', 200, 100, null, 50000, 1, 1990]], 'bldg/50130': [[20261203, '서귀동', '4**', '숙박', '', 9000, 2000, null, 990000, 0, 2010]] };
  r = await run('nonres_rank', { kind: 'building', region: '제주', metric: 'hi', period: 'm12' }, env(B)); t('건물: 지분 거래도 빼지 않고 표시해 순위에', r.ok && /99억 원/.test(r.value.rows[0]) && /95억 원.*지분 거래/.test(r.value.rows[1]) && /90억/.test(r.value.rows[2]) && r.value.deals === 4, r.value);
  t('건물: 가린 지번을 줄 이름에 쓰지 않음', !/\d\*\*/.test(r.value.rows.join()) && r.places.length === r.tbl.rows.length && r.places[0].j === '4**', r.value.rows);
  r = await run('nonres_rank', { kind: 'building', region: '제주시', metric: 'hi' }, env(B)); t('1위가 지분 거래면 그렇다고 밝히고 온전한 1위도', r.value.notes.some(x => /일부 지분만/.test(x) && /90억/.test(x)), r.value);
  r = await run('nonres_rank', { kind: 'building', region: '제주', metric: 'lo' }, env(B)); t('아파트 밖도 기본은 최근 3개월 · 기간을 첫 문장에 · 1년 최저는 한 줄로', /최근 3개월 2026\.09\.04~2026\.12\.03/.test(r.value.head) && /첫 문장에 기간\(최근 3개월/.test(r.value.use) && r.value.notes.some(x => /최근 1년.*5억 원/.test(x)), r.value);
  r = await run('nonres_rank', { kind: 'building', region: '제주', metric: 'lo', period: 'm12' }, env(B)); t('최저: 직거래도 빼지 않고 표시', /5억 원.*직거래/.test(r.value.rows[0]) && r.value.notes.some(x => /빼지 않고 표시/.test(x)), r.value);
  const V = { 'villa/50110': [[20260901, '노형동', '5', '', 80, 30, 2, 90000, 0, '다세대'], [20260902, '노형동', '6', '빌', 60, 20, 2, 30000, 1, '연립']], 'villa/50130': [[20261203, '중문동', '9', '비싼빌라', 150, 90, 3, 217000, 1, '연립']] };
  r = await run('nonres_rank', { kind: 'villa', region: '제주', metric: 'hi', period: 'm12' }, env(V)); t('빌라: 시·도 전체를 모두 봄(일부 구만 보지 않음)', r.ok && /중문동 비싼빌라.*21억 7,000만 원/.test(r.value.rows[0]) && r.value.deals === 3 && !/대신/.test(r.value.head), r.value);
  const L = { 'rent/50110': [[20260901, '연동', '1', '가', 84, 3, 50000, 0, 0], [20260905, '연동', '1', '가', 84, 3, 10000, 250, 1]], 'vrent/50110': [[20260901, '한경면', '3', '나', 239, 4, 177200, 0, 0]], 'orent/50110': [], 'hrent/50110': [[20260901, '연동', '단독', 90, 20000, 0, 0]], 'rent/50130': [], 'vrent/50130': [], 'orent/50130': [], 'hrent/50130': [] };
  r = await run('nonres_rank', { kind: 'jeonse', period: 'm12', region: '제주' }, env(L)); t('전세: 집 종류를 모두 보고 종류를 적음', r.ok && /\(빌라\).*전세 17억 7,200만 원/.test(r.value.rows[0]) && r.value.deals === 3, r.value);
  r = await run('nonres_rank', { kind: 'jeonse', period: 'm12', region: '제주', house_type: 'apt' }, env(L)); t('전세: 아파트만', r.ok && /아파트 전세/.test(r.value.head) && /5억 원/.test(r.value.rows[0]) && r.value.deals === 1, r.value);
  r = await run('nonres_rank', { kind: 'wolse', period: 'm12', region: '제주' }, env(L)); t('월세: 보증금과 월세를 함께', r.ok && /보증금 1억 원 \/ 월 250만 원/.test(r.value.rows[0]), r.value);
  r = await run('nonres_rank', { kind: 'offi', region: '제주시' }, env({ 'offi/50110': [[20190501, '연동', '1', '옛집', 30, 3, 20000, 0]] })); t('마지막 거래가 몇 해 전이면 그때를 최근 3개월이라 부르지 않음', !r.ok && /2026\.10\.01~2026\.12\.31/.test(r.value.head) && /0건/.test(r.value.head), r);
  /* 기간 · 동 이름 */
  r = await run('region_rank', { region: '제주', metric: 'hi', period: 'ly' }, env({ 'apt/50110': J, 'apt/50130': S })); t('작년(2026년)', r.ok && /작년 2026\.01\.01~2026\.12\.23/.test(r.value.head) && /13억 5,000만/.test(r.value.rows[0]), r.value);
  r = await run('region_rank', { region: '제주', metric: 'hi', period: '언젠가' }, env(BASE)); t('읽지 못한 기간은 다른 기간으로 바꾸지 않음', !r.ok && /기간/.test(r.value.head), r);
  t('동 이름: 중동 ≠ 중앙동 · 성수동 = 성수동1가 · 애월읍 = 애월읍 하귀1리', !DR.inDong('중앙동', ['중동']) && DR.inDong('성수동1가', ['성수동']) && DR.inDong('애월읍 하귀1리', ['애월읍']) && DR.inDong('애월읍 하귀1리', ['하귀1리']) && !DR.inDong('신사동', ['상도동']));
  /* 추천·예산 검색: 점수 파일에 없는 단지도 후보 */
  const c36 = MS.map((m, i) => (i >= 33 ? '2' : '0')).join(''), s36 = MS.map(() => 1700), bu = (g, n, j) => [g, '연동', n, '84㎡대', 84.9, 0, s36, c36, j, null, null, [[20261201, 84.9, 1, 43600, 0, 0], [20261105, 84.9, 2, 43000, 0, 0]]], score = [bu('50110', '점수단지', '1')];
  const E2 = env({}, { score, files: { 'price/50110': { units: [bu('50110', '점수단지', '1'), bu('50110', '빠지던단지', '2')] }, 'price/50130': { units: [bu('50130', '서귀포단지', '3')] } } });
  r = await run('budget_search', { region: '제주', deal: 'sale', max: 50000, n: 10 }, E2); t('예산 검색: 점수 파일에 없는 단지·시·도 전체', r.ok && ['점수단지', '빠지던단지', '서귀포단지'].every(n => JSON.stringify(r.value.rows).indexOf(n) >= 0) && r.value.total === 3, r.value);
  console.log(`rank-true: ${ok} 통과 · ${bad} 실패`); if (bad) process.exitCode = 1;
})();
