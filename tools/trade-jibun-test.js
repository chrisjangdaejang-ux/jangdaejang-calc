/* 거래 표 지번(12/25 점검 #654-8 · 12/26 운영 재시험 '수원 권선동 단독주택 시세' 표에 '9**'·'1***'): node tools/trade-jibun-test.js
   단독·다가구·통건물·공장은 지번을 보여 주지 않음(지도 카드와 같게) · 빌라·구분상가(국토교통부 공개, 대표 12/26 05:02)는 공개 지번 그대로 · 가린 지번(*)은 어느 종류든 보여 주지 않음 */
'use strict';
const L = require('../assets/trade-list.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x !== undefined ? JSON.stringify(x) : ''); } };
const house = { date: '20261218', dong: '권선동', sub: '다가구', jibun: '9**', name: '', area: 183.6, land: 113.7, amt: 35050, direct: 0 };
const comm = { date: '20261117', dong: '역삼동', sub: '업무', jibun: '7**-**', name: '', area: 571.2, amt: 1401147, floor: 3, direct: 1 };
const villa = { date: '20261101', dong: '망원동', jibun: '412-3', name: '', area: 49.5, amt: 45000, floor: 2, direct: 0 };
const ch = L.cells('house', house).join(' | '), cc = L.cells('comm', comm).join(' | '), cv = L.cells('villa', villa).join(' | ');
t(!/9\*\*|\*/.test(ch) && /권선동/.test(ch) && /다가구/.test(ch), '단독·다가구: 지번 없음(동·유형만)', ch);
t(!/7\*\*|\*/.test(cc) && /역삼동/.test(cc), '상가: 가린 지번(*)은 보여 주지 않음', cc);
const cc2 = L.cells('comm', Object.assign({}, comm, { jibun: '9901-1' })).join(' | '), cb = L.cells('bldg', Object.assign({}, comm, { jibun: '9901-1' })).join(' | ');
t(/9901-1/.test(cc2), '구분상가: 국토교통부가 공개한 지번 그대로', cc2);
t(!/9901-1/.test(cb), '통건물: 지번은 계속 가림', cb);
t(/412-3/.test(cv), '빌라: 공개 지번 그대로', cv);
t(L.head ? !/지번/.test(JSON.stringify([L.head('house'), L.head('comm')])) : true, '표 머리에 지번 칸 이름 없음');
console.log(`trade-jibun: ${ok} ok, ${bad} fail`);
if (bad) process.exit(1);
