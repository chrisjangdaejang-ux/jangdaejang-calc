/* #239: 수익률 유효성, 공실 경계, 명시적 대출 0원 정정. 합성 입력만. */
const assert = require('node:assert/strict');
const T = require('../assets/asst-topics.js');
const q = '상가 8억 월세 300만원 수익률';
const start = () => T.answer(q, null, {});
const next = (a,t) => T.answer(t,a.pend,{});
const txt = a => JSON.stringify(a.card);
const checks = [
 ['정상 4.5%',()=>assert.match(txt(start()),/4\.5%/)],
 ['공실 2개월 3.75%',()=>assert.match(txt(next(start(),'공실 2개월')),/3\.75%/)],
 ['공실 12개월 0%',()=>assert.match(txt(next(start(),'공실 12개월')),/0%/)],
 ['공실 13개월 유효성',()=>{const a=next(start(),'공실 13개월');assert.match(txt(a),/0~12개월/);assert.ok(a.ask);}],
 ['대출 8억 자기자본0',()=>{const a=next(start(),'대출 8억 금리 5%');assert.match(txt(a),/계산 불가/);assert.doesNotMatch(txt(a),/Infinity|NaN/);}],
 ['대출 9억 자기자본 음수',()=>{const a=next(start(),'대출 9억 금리 5%');assert.match(txt(a),/계산 불가/);}],
 ['대출 4억 수익률4%',()=>assert.match(txt(next(start(),'대출 4억 금리 5%')),/4%/)],
 ['대출 0원 정정',()=>{const a=next(next(start(),'대출 4억 금리 5%'),'대출 0원으로 수정');assert.equal(a.pend.s.loan,0);assert.match(txt(a),/4\.5%/);}],
 ['대출 정정 뒤 공실 반영',()=>{const a=next(next(next(start(),'대출 4억 금리 5%'),'대출 0원으로 수정'),'공실 2개월');assert.match(txt(a),/3\.75%/);assert.equal(a.pend.s.loan,0);}]
];
let n=0;for(const [name,fn] of checks){fn();n++;console.log('OK '+name);}console.log(n+'/'+checks.length);
