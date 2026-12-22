/* 매물 가격 확인: 이름이 맞는 단지를 후보 맨 위로(화면 실사용 시험 12/22 '용두동 용두 전용 48㎡' → 대전 '용두'가 8개 중 7번째, 맨 위는 광주 '이안광주첨단아파트')
   실행: node tools/check-cand-order-test.js */
const assert = require('assert'), path = require('path'), fs = require('fs');
const CK = require(path.join(__dirname, '..', 'assets', 'check-core.js'));
const G = [['이안광주첨단아파트', '광주 북구', '용두동', 143], ['첨단진아리채', '광주 북구', '용두동', 118], ['양산타운', '광주 북구', '용두동', 79], ['용두', '대전 중구', '용두동', 17], ['용두아파트', '서울 동대문구', '용두동', 3]]
  .map(([apt, s, dong, n], i) => ({ key: 'k' + i, apt, code: s, dong, n }));
const inReg = CK.inRegion(G, { dong: '용두동' }, '용두', c => c);
assert.deepStrictEqual(inReg.map(d => d.apt), ['용두', '용두아파트'], '이름이 맞는 단지만: ' + inReg.map(d => d.apt));
const ord = CK.nameFirst(G, inReg);
assert.deepStrictEqual(ord.map(d => d.apt).slice(0, 2), ['용두', '용두아파트']);
assert.strictEqual(ord.length, G.length, '다른 후보는 그대로 뒤에');
assert.deepStrictEqual(CK.nameFirst(G, []).map(d => d.key), G.map(d => d.key), '이름 맞는 단지가 없으면 순서 그대로');
const html = fs.readFileSync(path.join(__dirname, '..', 'check', 'index.html'), 'utf8');
assert(/inReg\.length > 1\) \{ const ord = CK\.nameFirst\(list, inReg\)/.test(html), 'check 화면이 nameFirst 를 써야 함');
console.log('check-cand-order: 이름이 맞는 단지가 후보 맨 위 — 통과');
