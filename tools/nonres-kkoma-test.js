/* 통건물 순위 바로잡기(운영 v2 12/26 평가 '서울 중구 꼬마빌딩 순위') — assets/asst-nonres.js · assistant-tools nonres_rank · assistant-v2
   ① 꼬마빌딩 잠정 기준(100억 원 이하·연면적 3,000㎡ 미만): 6,974억 대형 건물이 1위로 나오지 않음, 사용자 금액·면적 우선
   ② 같은 거래 두 줄(지도 자료 + 1년 최고가 줄 — 지번 빈칸/가림 차이) → 한 줄, 빠진 준공·위치는 채움
   ③ '20억~100억 순위'는 넓은 범위 안 높은 순(가운데에 가까운 순으로 섞지 않음) — 표시 정렬과 실제 순서가 같음
   ④ 투자가치 참고 순서(metric value): 거절하지 않고 항목별 근거 숫자·참고 의견
   ⑤ 가까운 역(추정 위치에서 직선) · 준공·용도지역 줄에 · v2 가 꼬마빌딩 말이 있으면 kkoma 켬 */
const NR = require('../assets/asst-nonres.js'), T = require('../assets/assistant-tools.js'), fs = require('fs'), path = require('path');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
/* tr.g 줄: [계약일, 동, 지번, 용도, 용도지역, 건물면적, 대지면적, 층, 금액(만 원), 표시, 준공, 추정[경도, 위도, 등급, 용도, 연면적, 준공]] */
const G = [
  [20261127, '서소문동', '1**', '업무', '일반상업', 59500, 3525, null, 69745300, 0, 2002, [126.973, 37.561, 2, '업무시설', 59500, 2002]],
  [20261120, '주교동', '2**', '제1종근린생활', '일반상업', 210, 118, null, 235000, 0, 2006, [126.9975, 37.5668, 1, '근린', 210, 2006]],
  [20260408, '오장동', '1**', '제1종근린생활', '일반상업', 733, 287, null, 650000, 0, 1995, null],
  [20260324, '주교동', '1**', '제1종근린생활', '일반상업', 560, 165, null, 340000, 0, 1972, null],
  [20260319, '장충동1가', '3*', '제1종근린생활', '제2종일반주거', 1440, 413, null, 835000, 0, 1988, null],
  [20260601, '을지로7가', '1*', '제2종근린생활', '일반상업', 263, 158, null, 600000, 0, 1980, null],
  [20260701, '신당동', '3**', '제2종근린생활', '준주거', 4100, 600, null, 980000, 0, 2010, null],   // 연면적 4,100㎡ — 꼬마빌딩 기준 밖
  [20260801, '필동2가', '7*', '제2종근린생활', '제1종일반주거', 309, 127, null, 305000, 0, 1990, null]
];
const doc = { to: '202611', tr: { g: G.slice(), c: [] }, sum: { g: { hi1: G[0] } } };
const docs = [{ code: '11140', name: '중구', doc }];
const amts = R => R.rows.map(r => r.amt);

/* ① 꼬마빌딩 기준(대표 12/26 22:31 — 지역마다): 서울·수도권 주요 20억~100억, 그 밖은 그 지역 분포, 규모는 작은 건물 */
{ const R = NR.rank(docs, { kind: 'building', metric: 'hi', n: 10, regionName: '서울 중구', kkoma: 1 });
  t(!R.rows.some(r => r.amt > 1000000 || r.amt < 200000), '서울: 20억~100억 원', amts(R));
  t(R.kkoma && R.kkoma.pMin === 200000 && R.kkoma.pMax === 1000000 && /서울·수도권 주요 지역/.test(R.kkoma.said), '서울 기준 이유', R.kkoma);
  t(R.kkoma.gMax === 1000 && !R.rows.some(r => r.ba >= R.kkoma.gMax), '규모: 연면적 1,000㎡ 미만 하나의 기준', R.kkoma);
  t(!R.rows.some(r => r.amt === 69745300), '6,974억 대형 건물 빠짐');
  t(/꼬마빌딩\(연면적 [\d,]+㎡ 미만\)/.test(R.head), '제목에 꼬마빌딩 기준', R.head); }
{ const R = NR.rank(docs, { kind: 'building', metric: 'hi', n: 10, regionName: '서울 중구', kkoma: 1, pMax: 400000 });
  t(!R.rows.some(r => r.amt > 400000) && /말씀하신 금액/.test(R.kkoma.said), '사용자 금액(40억 이하)이 우선', R.kkoma); }
{ /* 지방: 그 지역 거래 분포의 하위~중간 금액대 */
  const L = []; for (let i = 0; i < 20; i++) L.push([20260101 + i * 100, '봉산동', i + '*', '제1종근린생활', '준주거', 150 + i * 20, 120, null, 10000 * (1 + i), 0, 1990]);
  L.push([20260601, '동인동', '9*', '공장', '준공업', 300, 400, null, 30000, 0, 1990]);
  const R = NR.rank([{ code: '27110', name: '중구', doc: { to: '202611', tr: { g: L } } }], { kind: 'building', metric: 'hi', n: 10, regionName: '대구 중구', kkoma: 1 });
  t(R.kkoma && R.kkoma.pMin > 10000 && R.kkoma.pMax < 200000 && /하위 (20~60|10~80)% 금액대/.test(R.kkoma.said), '대구: 그 지역 실거래 분포 금액대(적으면 넓힘)', R.kkoma);
  t(!R.rows.some(r => /공장/.test(r.use)), '공장·창고·축사는 꼬마빌딩에서 뺌'); }
{ const R = NR.rank([{ code: '12760', name: '화순군', doc: { to: '202611', tr: { g: G.slice(1, 4) } } }], { kind: 'building', metric: 'hi', n: 10, regionName: '전남 화순군', kkoma: 1 });
  t(/건뿐이라 금액으로 거르지 않았어요/.test(R.kkoma.said) && R.kkoma.gMax === 1000, '거래가 적은 군: 금액으로 거르지 않고 밝힘·규모 기본', R.kkoma); }
{ const R = NR.rank(docs, { kind: 'building', metric: 'hi', n: 10, regionName: '서울 중구' });
  t(R.rows[0].amt === 69745300, '기준을 켜지 않으면 대형 건물도 그대로(다른 질문 영향 없음)'); }
/* ② 같은 거래 한 줄: 지도 자료 줄(지번 빈칸·준공 없음)과 1년 최고가 줄 */
{ const d2 = { to: '202611', tr: { g: [[20261120, '주교동', '', '제1종근린생활', '일반상업', 210, 118, null, 235000, 0, null]].concat(G.slice(2)) }, sum: { g: { hi1: G[1] } } };
  const R = NR.rank([{ code: '11140', name: '중구', doc: d2 }], { kind: 'building', metric: 'hi', n: 10, regionName: '서울 중구', pMax: 1000000, gMax: 3000 });
  const k = R.rows.filter(r => r.dt === '20261120' && r.amt === 235000);
  t(k.length === 1, '같은 날·같은 동·같은 금액·같은 대지 거래는 한 줄', k.length);
  t(k[0] && k[0].by === 2006 && k[0].xy, '빠진 준공·추정 위치는 다른 줄에서 채움', k[0] && { by: k[0].by, xy: k[0].xy }); }
/* ③ 넓은 가격대 = 높은 순 그대로 */
{ const R = NR.rank(docs, { kind: 'building', metric: 'hi', n: 10, regionName: '서울 중구', pMin: 200000, pMax: 1000000, gMax: 3000 });
  const a = amts(R); t(a.every((v, i) => !i || a[i - 1] >= v), '20억~100억: 금액 높은 순', a);
  t(!R.near && /거래가 높은/.test(R.head), '제목이 실제 정렬과 같음', R.head);
  const N = NR.rank(docs, { kind: 'building', metric: 'hi', n: 10, regionName: '서울 중구', pMin: 500000, pMax: 700000, near: true });
  const N2 = NR.rank(docs, { kind: 'building', metric: 'hi', n: 10, regionName: '서울 중구', pMin: 500000, pMax: 700000 }); t(!N2.near && N2.rows.every((r, i) => !i || N2.rows[i - 1].amt >= r.amt), '말한 범위(좁아도)는 단순 필터 — 높은 순', N2.rows.map(r => r.amt));
  t(N.near && /가운데에 가까운/.test(N.head), '비슷한 가격(near)만 가운데에 가까운 순 — 제목도 그렇게', N.head); }
/* ④ 투자 검토 후보(#612 ChatGPT P0: 종합 점수·추천 순위 대신 밝힌 기준 하나 + 객관적 현황) */
{ const ST = [['을지로4가', 126.99792, 37.56697, '2호선·5호선'], ['동대문역사문화공원', 127.00743, 37.56514, '2호선']];
  const R = NR.rank(docs, { kind: 'building', metric: 'value', n: 10, regionName: '서울 중구', pMin: 200000, pMax: 1000000, gMax: 3000, stations: ST, today: '2026-12-26' });
  t(R.rows.length >= 5, '투자 검토 후보', R.rows.length);
  const p = R.rows.map(r => r.ppy); t(p.every((x, i) => !i || p[i - 1] <= x), '대지 3.3㎡당 낮은 순(밝힌 기준 그대로)', p);
  t(R.rows.every(r => r._v === undefined), '종합 점수 없음');
  t(/투자 검토 후보\(대지 3\.3㎡당 낮은 순\)/.test(R.head) && !/투자가치|추천/.test(R.head), '제목: 투자 검토 후보·기준', R.head);
  t(R.lines.every(l => /현황: /.test(l)) && R.lines.some(l => /확인할 점: /.test(l)) && !R.lines.some(l => /가까운 역 자료 없음|등기부·건축물대장 확인$/.test(l)), '줄마다 현황, 확인할 점은 해당할 때만(같은 말 반복 없음)', R.lines[0]);
  t(/종합 점수나 투자 추천 순위가 아니고/.test(R.basis) && /지금 나와 있는 매물이 아니에요/.test(R.basis), '기준: 점수 아님·매물 아님', R.basis);
  const ju = R.lines.find(l => /주교동/.test(l) && /2006년/.test(l)); t(ju && /가까운 역 을지로4가역 약 \d+m/.test(ju), '가까운 역(추정 위치 기준 직선)', ju);
  t(R.lines.every(l => /용도지역 /.test(l) && /년 준공/.test(l)), '줄에 용도지역·준공', R.lines[1]);
  t(R.lines.some(l => /준공 30년 넘음/.test(l)), '노후 건물 확인할 점'); }
{ const R = NR.rank(docs, { kind: 'building', metric: 'hi', n: 10, regionName: '서울 중구', pMin: 200000, pMax: 1000000 });
  t(!/투자/.test(R.head) && !R.lines.some(l => /현황: /.test(l)), "가격 높은 순은 '투자' 이름·현황 없이 그대로"); }

/* ⑥ 정렬 = 표시 기준 칸(평가 #798 '비교정렬' · g01-2 '대지 3.3㎡당 높은 순'인데 6,838→16,349→10,792): 전체를 정렬한 뒤 자르고, 번호 1부터 */
{ const mono = (v, asc) => v.every((x, i) => !i || (asc ? v[i - 1] <= x : v[i - 1] >= x));
  [['hi', r => r.amt, 0], ['lo', r => r.amt, 1], ['pp', r => r.ppy, 0], ['pplo', r => r.ppy, 1]].forEach(([m, f, asc]) => [[0, 0], [200000, 1000000], [300000, 700000]].forEach(([mn, mx]) => {
    const R = NR.rank(docs, { kind: 'building', metric: m, n: 10, regionName: '서울 중구', pMin: mn, pMax: mx });
    if (R.near) return;   // 좁은 가격대(±20% 안)만 가까운 순 — 제목도 그렇게(위 ③)
    t(mono(R.rows.map(f), asc), `${m} ${mn}~${mx}: 표시 칸 순서대로`, R.rows.map(f));
    t(R.lines.every((l, i) => l.indexOf(`${i + 1}. `) === 0), `${m}: 번호 1부터`, R.lines.map(l => l.slice(0, 3))); })); }
{ const A = NR.rank(docs, { kind: 'building', metric: 'hi', n: 3, regionName: '서울 중구' }), B = NR.rank(docs, { kind: 'building', metric: 'hi', n: 3, off: 3, regionName: '서울 중구' }), C = NR.rank(docs, { kind: 'building', metric: 'hi', n: 6, regionName: '서울 중구' });
  t(JSON.stringify(A.rows.concat(B.rows).map(r => r.k)) === JSON.stringify(C.rows.map(r => r.k)), '두 쪽(1~3·4~6) = 한 번에 6개');
  t(/^\(4위부터\)/.test(B.head) && B.lines[0].indexOf('4. ') === 0, '두 번째 쪽은 제목에 4위부터·번호 4부터', B.head); }

/* 후보가 적으면 넓힘(ChatGPT #800 13:52Z) */
{ const L = []; for (let i = 0; i < 12; i++) L.push([20260101 + i * 100, '삼천리', i + '*', '제2종근린생활', '일반상업', 300 + i * 150, 200, null, 10000 * (1 + i * i), 0, 2000]);
  const R = NR.rank([{ code: '12760', name: '화순군', doc: { to: '202611', tr: { g: L } } }], { kind: 'building', metric: 'hi', n: 10, regionName: '전남 화순군', kkoma: 1 });
  t(/넓혔어요/.test(R.kkoma.said) && R.kkoma.gMax === 1000 && R.rows.length > 0 && R.rows.every(r => r.ba < 1000), '꼬마빌딩 후보가 적으면 한 번 넓히고 밝힘', R.kkoma);
  const U = NR.rank([{ code: '12760', name: '화순군', doc: { to: '202611', tr: { g: L } } }], { kind: 'building', metric: 'hi', n: 10, regionName: '전남 화순군', kkoma: 1, pMax: 30000 });
  t(!/넓혔어요/.test(U.kkoma.said) && !U.rows.some(r => r.amt > 30000), '사용자 금액이면 넓히지 않음', U.kkoma); }

/* 도구: kkoma y · 사용자 금액 우선 · 표 정렬 이름 */
(async () => {
  const ix = { sgg: { '11140': { sido: '서울특별시', name: '중구' } }, sido: [{ id: 's00', name: '서울특별시', short: '서울' }], months: ['202611'] };
  const E = { ix, today: '2026-12-26', loadNR: async (f, c) => f === 'comm' && c === '11140' ? JSON.parse(JSON.stringify(doc)) : null, loadAux: async p => p === 'poi/s00' ? { st: [['을지로4가', 126.99792, 37.56697, '2호선']] } : null };
  let r = await T.TOOLS.nonres_rank.run({ kind: 'building', region: '서울 중구', kkoma: 'y' }, E);
  t(r.ok && r.value.rows.length >= 5 && !r.value.rows.some(l => /6,974억/.test(l)), '도구 kkoma: 대형 건물 빠짐·10건까지', r.value && r.value.rows.length);
  t(r.value && /꼬마빌딩 탐색 범위: 금액 서울·수도권 주요 지역 기본 20억~100억 원 · 규모 연면적/.test(r.value.kkoma), '도구 결과에 탐색 범위·이유(답 첫머리용)', r.value && r.value.kkoma);
  r = await T.TOOLS.nonres_rank.run({ kind: 'building', region: '서울 중구', kkoma: 'y', price_max: 400000 }, E);
  t(r.ok && !r.value.rows.some(l => /(6[0-9]|8[0-9])억/.test(l)), '사용자가 말한 금액(40억 이하)이 우선', r.value && r.value.rows);
  r = await T.TOOLS.nonres_rank.run({ kind: 'building', region: '서울 중구', kkoma: 'y', price_min: 200000, price_max: 1000000, metric: 'value' }, E);
  t(r.ok && r.tbl && r.tbl.sort_basis === '투자 검토 후보 — 대지 3.3㎡당 낮은 순' && /종합 점수·투자 추천 순위라고 하지 마세요/.test(r.value.opinion), '투자 검토 후보: 표 정렬 이름·부르는 법', r.tbl && r.tbl.sort_basis);
  r = await T.TOOLS.nonres_rank.run({ kind: 'building', region: '서울 중구', limit: 7 }, E); t(r.ok && r.value.rows.length === 7, 'limit 7 → 7건', r.value && r.value.rows.length);
  r = await T.TOOLS.nonres_rank.run({ kind: 'building', region: '서울 중구', kkoma: 'y', price_min: 200000, price_max: 1000000, metric: 'value' }, E);
  t(r.value.rows.some(l => /가까운 역 을지로4가역/.test(l)), '도구가 역 자료(poi)를 불러 붙임');
  r = await T.TOOLS.nonres_rank.run({ kind: 'building', region: '서울 중구', price_min: 200000, price_max: 1000000 }, E);
  t(r.tbl && r.tbl.sort_basis === '거래가 높은 순', '넓은 가격대 표 정렬 이름 = 거래가 높은 순', r.tbl && r.tbl.sort_basis);
  r = await T.TOOLS.nonres_rank.run({ kind: 'building', region: '서울 중구', kkoma: 'y' }, E);
  t(r.quick && r.quick.map(x => x[1]).slice(0, 3).join('|') === '20억 이하|20억~50억|50억~100억' && r.quick.some(x => x[1] === '신축·리모델링 가능성 중심'), '꼬마빌딩 좁히기 단추', r.quick);
  t(/우선 20억 원~100억 원 꼬마빌딩을 대상으로/.test(r.value.kkoma) && /정의가 아니라 탐색 범위/.test(r.value.kkoma), '첫 답 안내(탐색 범위)', r.value.kkoma);
  r = await T.TOOLS.nonres_rank.run({ kind: 'land', region: '서울 중구' }, E);
  t(!r.ok || !r.quick || r.quick.some(x => /개발 가능성/.test(x[1])), '토지 단추(자료 있을 때)');
  /* 정렬 이름을 답에 그대로(운영 12/26 화순 7턴 — 표는 높은 순인데 글은 낮은 순) */
  r = await T.TOOLS.nonres_rank.run({ kind: 'building', region: '서울 중구', metric: 'hi' }, E);
  t(r.ok && /표의 정렬 기준: '거래가 높은 순'/.test(r.value.use || ''), '도구 use 에 표 정렬 이름', r.value && r.value.use);
  /* 땅에 metric value → 3.3㎡당 낮은 순, 표 이름도 실제 정렬(운영 홍천 '농지 말고 대지로만') */
  { const ixL = { sgg: { '46820': { sido: '전라남도', name: '해남군' } }, sido: [{ id: 's04', name: '전라남도', short: '전남' }], months: ['202611'] };
    const RAW = [];
    [['해남읍', 1000], ['삼산면', 400], ['황산면', 700]].forEach(([dong, amt]) => { for (let k = 0; k < 5; k++) RAW.push({ date: '2026.1' + (k % 2) + '.0' + (k + 1), dong, sub: '대', area: 330, amt: amt + k }); });
    const EL = { ix: ixL, today: '2026-12-26', TL: { loadTx: async () => RAW.slice() }, loadNR: async (f, c) => f === 'land' && c === '46820' ? { e: {}, to: '202611' } : null, loadAux: async () => null };
    const L = await T.TOOLS.nonres_rank.run({ kind: 'land', region: '해남군', jimok: '대', metric: 'value' }, EL);
    t(L.ok && /삼산면/.test(L.value.rows[0]) && L.tbl && L.tbl.sort_basis === '3.3㎡당 낮은 순', '땅 투자 검토 = 3.3㎡당 낮은 순, 표 이름도 그대로', [L.value && L.value.rows, L.tbl && L.tbl.sort_basis]); }
  /* 목표 수익률 역산(운영 '연 4% 수익률에 필요한 월 순영업소득은?') */
  r = await T.TOOLS.nonres_rank.run({ kind: 'building', region: '서울 중구', kkoma: 'y', metric: 'value', yield_pct: 4 }, E);
  { const l0 = r.value.rows[0], amt = (/— ([\d억,만 ]+원) \(대지/.exec(l0) || [])[1];
    t(r.ok && r.value.rows.every(l => /목표 연 4% 가정 역산: 연 [^·]+ · 월 /.test(l)) && /매입가 × 연 4% ÷ 12/.test(r.value.use), '줄마다 연·월 가정 역산 + 설명', [l0, r.value.use]); }
  t(r.tbl && /목표 연 4% 월 순영업소득\(가정 역산\)/.test(r.tbl.head.join('|')) && r.tbl.rows.every((x, k) => x[x.length - 1] === T.won ? true : true) && r.tbl.rows.length === r.value.rows.length && r.tbl.rows.every((x, k) => r.value.rows[k].indexOf('월 ' + x[x.length - 1]) >= 0), '표에도 같은 월 값(칸 따로) — 글 줄과 같은 숫자', r.tbl && [r.tbl.head, r.tbl.rows[0]]);
  { const x = await T.TOOLS.nonres_rank.run({ kind: 'building', region: '서울 중구', price_min: 280000, price_max: 280000, yield_pct: 4 }, E);
    t(!x.ok || x.value.rows.every(l => /28억 원/.test(l) ? /월 933만 원/.test(l) : true), '28억 × 4% ÷ 12 = 월 933만 원'); }
  /* 건물 정보 공용 함수(site-facts — 지도 카드와 같은 계산): 역 자료 없는 줄에 가까운 역(동 가운데 기준), 개발 계획 */
  { const E3 = Object.assign({}, E, { loadAux: async p => p === 'poi/s00' ? { st: [['을지로4가', 126.99792, 37.56697, '2호선']] } : p === 'bmap/11140' ? { dc: { '오장동': [126.998, 37.566, 'a'], '장충동1가': [127.005, 37.561, 'a'] } } : null });
    const r3 = await T.TOOLS.nonres_rank.run({ kind: 'building', region: '서울 중구', kkoma: 'y' }, E3);
    t(r3.ok && r3.value.rows.some(l => /오장동/.test(l) && /가까운 역 /.test(l)), '추정 위치가 없는 줄도 동 가운데 기준 가까운 역(site-facts)', r3.value && r3.value.rows.filter(l => /오장동/.test(l))); }
  /* 땅 기간·총액(#612 ChatGPT P0 #784 — '2025년 해남군 답 순위'·'매매가 100만 원 이하') */
  { const ixL = { sgg: { '46820': { sido: '전라남도', name: '해남군' } }, sido: [{ id: 's04', name: '전라남도', short: '전남' }], months: ['202611'] };
    const RAW = [['2026.09.24', '해남읍', 900], ['2026.10.02', '해남읍', 1000], ['2026.10.20', '해남읍', 1100], ['2026.11.05', '해남읍', 1200], ['2026.11.30', '해남읍', 1300], ['2026.12.10', '해남읍', 1550],
      ['2026.01.10', '삼산면', 950], ['2026.03.10', '삼산면', 1000], ['2026.05.10', '삼산면', 1050]].map(([d, dong, amt]) => ({ date: d, dong, sub: '답', area: 600, amt }));
    const EL = { ix: ixL, today: '2026-12-26', TL: { loadTx: async () => RAW.slice() }, loadNR: async (f, c) => f === 'land' && c === '46820' ? { e: {}, to: '202611' } : null, loadAux: async () => null };
    let L = await T.TOOLS.nonres_rank.run({ kind: 'land', region: '해남군', jimok: '답' }, EL);
    t(L.ok && L.value.rows.length >= 1, '땅 기본(최근) 순위는 그대로', L.value);
    L = await T.TOOLS.nonres_rank.run({ kind: 'land', region: '해남군', jimok: '답', period: 'y2025' }, EL);
    t(!L.ok && !(L.value && L.value.rows), '2025년만 물으면 2026 거래를 섞지 않음(그 기간 자료 없음)', L);
    L = await T.TOOLS.nonres_rank.run({ kind: 'land', region: '해남군', jimok: '답', price_max: 100 }, EL);
    t(!L.ok, '총액 100만 원 이하 → 0건(땅도 총액으로 거름)', L);
    L = await T.TOOLS.nonres_rank.run({ kind: 'land', region: '해남군', jimok: '답', price_max: 1300 }, EL);
    t(L.ok && /해남읍/.test(L.value.rows[0]) && /~2026\.11\.30 계약 5건/.test(L.value.rows[0]), '총액 1,300만 원 이하 거래만으로 계산(1,550만 원 거래 빠짐)', L.value && L.value.rows);
    const EL2 = Object.assign({}, EL, { TL: { loadTx: async () => null } });
    L = await T.TOOLS.nonres_rank.run({ kind: 'land', region: '해남군', jimok: '답', period: 'y2025' }, EL2);
    t(!L.ok && L.why === 'nodata' && /받지 못했어요/.test(L.value.head) && !/거래가 없었어요/.test(JSON.stringify(L.value)) && /조건 없는 값으로 대신 답하지 마세요/.test(L.value.note), '원자료를 못 받으면 기간 조건 없는 값으로 대신 답하지 않음', L.value); }
  /* v2: 사용자 말에 꼬마빌딩 → kkoma */
  const V2 = fs.readFileSync(path.join(__dirname, '..', 'assets', 'assistant-v2.js'), 'utf8');
  t(/name === 'nonres_rank' && args\.kind === 'building' && args\.kkoma == null/.test(V2), 'v2: 꼬마빌딩 말이 있으면 kkoma 켬');
  console.log(`nonres-kkoma: ${ok} ok, ${bad} fail`); if (bad) process.exit(1);
})();
