/* engine #278·#274 교차 검증에서 찾은 오류 회귀(합성 입력만, 비용 0원):
   수익률 정정(매매가·월세 0원·월세 값만), 상가·오피스텔·건물 취득세 4.6%, 아파트는 주택 세율 그대로,
   '최신 부동산 뉴스'·지역 뉴스 먼저, '수정'·'사상' 일상어가 구 이름으로 가지 않음 */
const assert = require('node:assert/strict');
const R = require('./assistant-eval/run.js');
const last = r => { const p = r.per[r.per.length - 1]; return { text: r.text.slice(p.start).replace(/\s+/g, ' '), routes: r.routes.slice(p.r0) }; };
const C = [
  [['건물 8억 월세 300 수익률', '매매가 10억 월세 400으로 바꿔줘'], o => { assert.match(o.text, /4\.8%/); assert.doesNotMatch(o.text, /단순 수익률 6%/); }],
  [['상가 8억 월세 300만원 수익률', '월세 0원으로 수정'], o => { assert.match(o.text, /월세가 0원이면/); assert.doesNotMatch(o.text, /수정구/); }],
  [['상가 8억 월세 300만원 수익률', '월세 0원으로 수정', '월세 250'], o => assert.match(o.text, /3\.75%/)],
  [['상가 8억 월세 300 수익률', '가격 6억'], o => assert.match(o.text, /단순 수익률 6%/)],
  [['상가 8억 월세 300 수익률', '대출 4억으로 변경'], o => assert.match(o.text, /내 돈 4억 원/)],
  [['상가 8억 취득세 얼마'], o => { assert.match(o.text, /3,680만 원/); assert.match(o.text, /4\.6%/); }],
  [['오피스텔 3억 취득세 얼마야'], o => { assert.match(o.text, /1,380만 원/); assert.doesNotMatch(o.text, /세율 1%/); }],
  [['건물 50억 사면 취득세는?'], o => assert.match(o.text, /2억 3,000만 원/)],
  [['아파트 8억 취득세'], o => assert.match(o.text, /2\.33%/)],
  [['최신 부동산 뉴스'], o => assert.ok(o.routes.some(x => /news/.test(x)), o.routes.join(','))],
  [['서울 부동산 뉴스 알려줘'], o => assert.match(o.text, /서울 관련/)],
  [['제주 부동산 소식 뭐 있어?'], o => assert.match(o.text, /제주를 직접 다룬 부동산 기사는 모으지 못해서/)],
  [['빌라 3억 월세 100 수익률'], o => { assert.match(o.text, /주택 취득세 1~3%/); assert.doesNotMatch(o.text, /상가·건물 취득세/); }],
  [['오피스텔 3억 월세 100 수익률'], o => assert.match(o.text, /오피스텔 취득세 약 4\.6%/)],
  [['상가 8억 월세 300 수익률'], o => assert.match(o.text, /상가·건물 취득세 약 4\.6%/)],
  [['수정구 아파트 시세'], o => assert.match(o.text, /수정구/)],
];
(async () => {
  let n = 0;
  for (const [qs, chk] of C) { const o = last(await R.converse(qs, R.envOf(), null)); try { chk(o); n++; console.log('OK ' + qs.join(' | ')); } catch (e) { console.log('FAIL ' + qs.join(' | ') + '\n  ' + o.text.slice(0, 200)); process.exitCode = 1; } }
  console.log(n + '/' + C.length);
})();
