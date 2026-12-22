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
/* '하단동 가락타운2' → 이름 찾기가 별명('가락타운2')이 붙은 '가락타운3'만 줘서 바로 '가락타운3'을 고르고 평형(56평)이 없어 결과가 안 나왔음(12/22) */
assert.strictEqual(CK.tailNumOk('가락타운2', ['가락타운3']), false, '끝 번호 다르면 바로 고르지 않음');
assert.strictEqual(CK.tailNumOk('가락타운2', ['가락타운2']), true);
assert.strictEqual(CK.tailNumOk('가락타운2', ['가락타운(2차)']), true);
assert.strictEqual(CK.tailNumOk('무원마을8', ['무원마을8단지(대우)']), true);
assert.strictEqual(CK.tailNumOk('잠실엘스', ['잠실엘스']), true, '끝 번호 없으면 늘 참');
assert.strictEqual(CK.tailNumOk('빛가람엘에이치 1단지', ['빛가람엘에이치1단지']), true);
/* ChatGPT 교차 검증(12/22 calc #526): 전국 보완 조회가 실패해 '가락타운3'(별명 가락타운2) 하나만 남으면 별명 덕에 바로 골랐음 → 본 이름 번호가 다르면 바로 고르지 않음 */
assert.strictEqual(CK.tailNumClash('가락타운2', '가락타운3'), true);
assert.strictEqual(CK.tailNumClash('가락타운2', '가락타운2'), false);
assert.strictEqual(CK.tailNumClash('가락타운2', '가락타운(2차)'), false);
assert.strictEqual(CK.tailNumClash('가락타운2', '가락타운'), false, '본 이름에 번호가 없으면 별명 대조에 맡김');
assert.strictEqual(CK.tailNumClash('무원마을8', '무원마을8단지(대우)'), false);
assert.strictEqual(CK.tailNumClash('잠실엘스', '잠실엘스2'), false, '글에 번호가 없으면 충돌 아님');
assert.strictEqual(CK.tailNumClash('빛가람엘에이치 1단지', '빛가람엘에이치2단지'), true);
assert(/CK\.tailNumClash\(locationHint\.name, selected\.apt\)/.test(html), '선택 분기에서 본 이름 번호 충돌을 막아야 함');
assert(/const exactIn = \[\.\.\.byKey\.values\(\)\]\.some\(d => normN\(d\.apt\) === normN\(locationHint\.name\)\)/.test(html), '별명으로만 맞은 단지는 이름이 똑같은 단지로 셈하지 않아야 함');
assert(/exactApt\.length \? exactApt/.test(html), '본 이름이 똑같은 단지를 먼저');
assert(/CK\.tailNumOk\(locationHint\.name/.test(html), '끝 번호 다르면 바로 고르지 않음');
console.log('check-cand-order: 이름이 맞는 단지가 후보 맨 위 — 통과');
