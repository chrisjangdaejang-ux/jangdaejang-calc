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
  ['11680', '삼성동', 'C', '135㎡대', 135, 2, 0, 0, '3', 0, 0, T(320000)], ['11680', '개포동', 'D', '135㎡대', 135, 2, 0, 0, '4', 0, 0, T(250000)], ['11680', '삼성동', 'E', '84㎡대', 84, 2, 0, 0, '5', 0, 0, T(200000)]];
const XY = { '1': [127.050, 37.525], '2': [127.052, 37.524], '3': [127.055, 37.518], '4': [127.06, 37.48], '5': [127.055, 37.518] };
const pk = x => CK.normTrades(x[11], 'apt');
const pe = CK.peers(U, U[0], '202611', pk, u => XY[u[8]]);
check('④ 길 건너 삼성동(약 1km)은 포함, 먼 개포동·다른 평형은 제외', pe.map(x => x.apt).sort().join() === 'A,B,C' && pe.R === 1.5, pe.map(x => x.apt + ':' + (x.km || 0).toFixed(2)));
check('④ 위치 자료 없으면 예전처럼 같은 동만', CK.peers(U, U[0], '202611', pk).map(x => x.apt).sort().join() === 'A,B');
console.log(`매물 가격 확인 — 동 안 단지 맞추기: ${pass}개 통과, ${fail}개 실패`); process.exit(fail ? 1 : 0);
