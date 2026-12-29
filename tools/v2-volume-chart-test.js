/* 거래량 그래프(12/29 운영 화면 점검): 같은 지역을 3·6개월로 두 번 조회해도 월별 그래프는 하나 · 신고 중인 달은 별표와 안내 · 다른 지역·종류는 둘 다 · 실행: node tools/v2-volume-chart-test.js */
'use strict';
const S = require('../assets/answer-schema.js'), R = require('../assets/answer-render.js'); let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, JSON.stringify(x || '').slice(0, 400)); } };
const M = [['202608', 23], ['202609', 6], ['202610', 12], ['202611', 24]], q = (area, months, monthly, asOf, kindKo) => ({ tool: 'trade_volume', r: { ok: true, asOf: asOf === undefined ? '2026년 10월 계약까지(자료 2026.12.29)' : asOf, value: { area, kindKo: kindKo || '토지 매매', months, monthly: monthly || M } } }), e = s => String(s).replace(/</g, '&lt;');
let c = S.chartsOf([q('북구', 3), q('북구', 6)]); t(c.length === 1, '같은 월별 그래프는 하나', c.map(x => x.cap)); t(c[0].x.join() === '26.8,26.9,26.10,26.11*' && c[0].series[0].values.join() === '23,6,12,24' && c[0].open === '* 11월은 아직 신고 중이라 건수가 늘 수 있어요', '신고 중인 달 표시 · 값은 그대로', c[0]);
let h = R.chartsH(c, e); t(/26\.11\*/.test(h) && /11월은 아직 신고 중/.test(h) && (h.match(/<figure/g) || []).length === 1, '화면에도 나옴', h);
t(S.chartsOf([q('북구', 3), q('남구', 3)]).length === 2 && S.chartsOf([q('북구', 3), q('북구', 3, undefined, undefined, '아파트 매매')]).length === 2 && S.chartsOf([q('북구', 3), q('북구', 3, [['202608', 1], ['202609', 2], ['202610', 3]])]).length === 2, '대조: 지역·종류·값이 다르면 둘 다');
c = S.chartsOf([q('북구', 3, M.slice(0, 3))]); t(!c[0].open && c[0].x.join() === '26.8,26.9,26.10' && !/신고 중/.test(R.chartsH(c, e)), '대조: 끝난 달만 있으면 안내 없음', c[0]); c = S.chartsOf([q('북구', 3, M, '자료 2026.12.29')]); t(c.length === 1 && !c[0].open && !/\*/.test(c[0].x.join()), '대조: 끝난 달을 모르면 표시하지 않음(지어내지 않음)', c[0]);
console.log(`v2-volume-chart: ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
