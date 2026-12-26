/* v2 자기모순 검사(대표 12/26 공통 규칙 1 — '오 억 대전 투자' 표 뒤 '실거래 자료를 확인할 수 없어 추천하지 않을게요') */
const V2 = require('../assets/assistant-v2.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x)); } };
const A = '대전에서 5억 원 이하 후보 5곳이에요. 제가 지금 대전의 최신 단지별 실거래 자료를 확인할 수 없어 특정 단지나 가격을 사실처럼 추천하진 않을게요. 투자 판단은 전세가율도 함께 보세요.\n| 단지 | 매매 |\n|---|---|\n| 수정타운 | 4억 4,100만 원 |';
const s = V2.denyStrip(A, true);
t(!/확인할 수 없어/.test(s) && /5곳이에요\. 투자 판단은/.test(s) && /\| 수정타운 \|/.test(s), '도구 자료가 있으면 자기모순 문장만 빠지고 나머지·표는 그대로', s);
t(V2.denyStrip('그 지역은 자료를 확인할 수 없어요.', false) === '그 지역은 자료를 확인할 수 없어요.', '도구 자료가 없으면 그대로(정직한 없음)');
t(/신규 전세 계약은 확인되지 않았어요/.test(V2.denyStrip('최근 3개월 신규 전세 계약은 확인되지 않았어요.', true)), "사실 그대로의 '0건' 문장은 빼지 않음(은마 신규 전세 0건)");
t(!/특정할 수 없어요/.test(V2.denyStrip('수성구 오피스텔 1년 중간값은 1억 2천이에요. 자료가 없어 특정할 수 없어요.', true)), "대구 수성구 '특정할 수 없어요' 회피 문장 뺌");
console.log(`v2-selfdeny: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
