/* 매물 가격 확인 — 동 안에서 단지 맞추기·차수·가까운 동 비교·오래된 같은 단지 거래 — 실행: node tools/check-dong-match-test.js
   대표 12/17 20:23: '청담동 대림이편한세상4차 48평형 40억' → ① '4차'를 금액 숫자로 지워 이름이 '대림이편한세상'이 됨 ② 동(청담동)을 무시하고 행당동 대림e-편한세상을 고름
   ③ 최근 거래 35억대인데 다른 단지로 비교 ④ 비교 단지가 같은 동만(길 건너 삼성동 등 가까운 곳도 봐야 함) */
const CK = require('../assets/check-core.js');
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, got === undefined ? '' : JSON.stringify(got)); } };
const p = CK.parseListing('청담동 대림이편한세상4차 48평형 40억');
check("① '4차'가 이름에 남음", p.name === '대림이편한세상4차' && p.dong === '청담동', p);
check('① 가격은 그대로 40억', p.price && p.price.price === 400000, p.price);
check("① '2단지'도 금액 아님", CK.nameHint('잠실동 주공아파트 5단지 34평').name.indexOf('5단지') >= 0, CK.nameHint('잠실동 주공아파트 5단지 34평'));
const G = [
  { key: 'a', dong: '행당동', apt: '대림e-편한세상', n: 296 },
  { key: 'b', dong: '청담동', apt: '청담대림이-편한세상', n: 41, al: ['청담대림'] },
  { key: 'c', dong: '청담동', apt: '청담4차이-편한세상', n: 12, al: ['청담 e편한세상 4차'] },
  { key: 'd', dong: '청담동', apt: '청담3차이-편한세상(301동)', n: 10 },
  { key: 'e', dong: '청담동', apt: '상지리츠빌4B', n: 3, al: ['상지리츠빌4차'] },
];
const h = CK.inDong(G, '청담동', p.name).map(d => d.apt);
check('② 같은 동 단지만, 차수 맞는 단지가 첫째', h[0] === '청담4차이-편한세상' && h.indexOf('대림e-편한세상') < 0, h);
check('② 차수만 같고 이름 다른 단지(상지리츠빌4차)는 빼기', h.indexOf('상지리츠빌4B') < 0, h);
check('② 다른 차수는 뒤로', h.indexOf('청담3차이-편한세상(301동)') < 0 || h.indexOf('청담3차이-편한세상(301동)') > 0, h);
check('② 동 없으면 빈 목록(기존 찾기 그대로)', CK.inDong(G, '', '은마').length === 0);
/* ③ 같은 단지 2년 거래 — 가장 최근 거래 기준 */
const tr = [{ d: '20250214', ym: '202502', area: 136.41, amt: 314000 }, { d: '20250228', ym: '202502', area: 136.41, amt: 318000 }, { d: '20251120', ym: '202511', area: 136.41, amt: 345000 }];
check('③ 1년 안 거래 없으면 기본 계산은 없음', CK.evaluate({ trades: tr, to: '202611', area: 136.4, price: 400000 }) === null);
const r = CK.evaluate({ trades: tr, to: '202611', area: 136.4, price: 400000, spans: [24, 36], latest: true });
check('③ 2년 거래 3건 · 가장 최근 거래(34.5억) 기준', r && r.n === 3 && r.byLast && Math.abs(r.base - 344975) < 50 && r.last.d === '20251120', r && { n: r.n, base: r.base });
check("③ '약 16% 높은 편'", CK.diffWord(r.diff).text === '최근 거래보다 약 16% 높은 편이에요', CK.diffWord(r.diff).text);
/* ④ 가까운 동까지 비교 */
const T = (amt) => [[20260301, 135, 5, amt, 0, 0], [20260601, 135, 7, amt, 0, 0]];
const U = [['11680', '청담동', 'A', '135㎡대', 135, 2, 0, 0, '1', 0, 0, T(300000)], ['11680', '청담동', 'B', '135㎡대', 135, 2, 0, 0, '2', 0, 0, T(310000)],
  ['11680', '삼성동', 'C', '135㎡대', 135, 2, 0, 0, '3', 0, 0, T(320000)], ['11680', '개포동', 'D', '135㎡대', 135, 2, 0, 0, '4', 0, 0, T(250000)], ['11680', '삼성동', 'E', '84㎡대', 84, 2, 0, 0, '5', 0, 0, T(200000)], ['11680', '청담동', 'G', '135㎡대', 135, 2, 0, 0, '7', 0, 0, T(305000)]];
const XY = { '1': [127.050, 37.525], '2': [127.052, 37.524], '3': [127.055, 37.518], '4': [127.06, 37.49], '5': [127.055, 37.518], '7': [127.051, 37.526] };
const pk = x => CK.normTrades(x[11], 'apt');
const pe = CK.peers(U, U[0], '202611', pk, u => XY[u[8]]);
const few = CK.peers(U.filter(x => x[2] !== 'G'), U[0], '202611', pk, u => XY[u[8]]);
check('④ 가까운 단지가 3곳 미만이면 저절로 한 단계씩 넓힘', few.R === 5 && few.some(x => x.apt === 'D'), [few.R, few.map(x => x.apt)]);
check('④ 처음엔 가까운 곳(1km)부터 · 길 건너 삼성동 포함, 먼 개포동·다른 평형 제외 · 다음 단계 2km', pe.map(x => x.apt).sort().join() === 'A,B,C,G' && pe.R === 1 && pe.next === 2, [pe.map(x => x.apt + ':' + (x.km || 0).toFixed(2)), pe.R, pe.next]);
const pw = CK.peers(U, U[0], '202611', pk, u => XY[u[8]], 5);
check('④ 넓게 보기(5km): 개포동까지 · 더 넓힐 단계 없음', pw.map(x => x.apt).sort().join() === 'A,B,C,D,G' && pw.R === 5 && pw.next === 0, pw.map(x => x.apt));
const U2 = U.concat([['11200', '성수동1가', 'F', '135㎡대', 135, 2, 0, 0, '6', 0, 0, T(330000)]]); XY['6'] = [127.045, 37.535];
check('④ 다른 구 단지도 반경 안이면 함께(성동구 성수동)', CK.peers(U2, U2[0], '202611', pk, u => XY[u[8]], 2).some(x => x.apt === 'F' && x.code === '11200'));
check('④ 반경 안 구 찾기(sggNear)', CK.sggNear({ '11680|청담동|1': [127.05, 37.525], '11200|성수동1가|6': [127.045, 37.535], '11305|번동|1': [127.03, 37.63] }, [127.05, 37.525], 2).sort().join() === '11200,11680');
/* ⑤ 평 → 전용(대표 12/17 20:43 '34평이면 전용 84·85, 25평이면 59·60') */
check('⑤ 34평 → 84㎡ · 25평 → 59㎡ · 24평 → 59㎡ · 30평 → 74㎡ · 18평 → 45㎡', [34, 25, 24, 30, 18].map(CK.pyToExcl).join() === '84,59,59,74,45', [34, 25, 24, 30, 18].map(CK.pyToExcl));
const pa = CK.parseArea('34평형 매매');
check("⑤ '34평형' 읽기: 공급 112.4㎡ · 보통 전용 84㎡", pa && pa.py === 34 && pa.estExcl === 84 && pa.basis === 'py-supply', pa);
check('④ 위치 자료 없으면 예전처럼 같은 동만', CK.peers(U, U[0], '202611', pk).map(x => x.apt).sort().join() === 'A,B,G');
console.log(`매물 가격 확인 — 동 안 단지 맞추기: ${pass}개 통과, ${fail}개 실패`); process.exit(fail ? 1 : 0);
