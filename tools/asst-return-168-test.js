'use strict';
const assert = require('node:assert/strict');
const G = require('../assets/guide-core.js');
const back = ['아까 보던 데로 돌아가줘', '이전 화면으로 돌아가줘', '방금 본 목록으로 돌아가 줘요', '아까 보던 지도로 돌아가 주세요', '뒤로 돌아가자', '검색 결과로 돌아가고 싶어요'];
const inheritance = ['상속세가 궁금해요', '아버지가 돌아가셨는데', '부모님이 돌아가시면', '어머니가 돌아가셔서 집을 물려받았어요'];
for (const tool of [false, true]) {
  for (const q of back) assert.equal(G.infoAnswer(q, { tool })?.id, 'back_to_result', q);
  for (const q of inheritance) assert.equal(G.infoAnswer(q, { tool })?.sc, 'gift_when', q);
  for (const q of ['집으로 돌아가는 시간', '분양가가 예전 수준으로 돌아갈까?', '지하철로 돌아가면 몇 분?']) assert.notEqual(G.infoAnswer(q, { tool })?.sc, 'gift_when', q);
}
console.log('복귀와 상속 구분 26건 통과');
