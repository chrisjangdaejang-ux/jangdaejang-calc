/* 매물 가격 확인 글 읽기 — 12/24 화면 실사용 시험에서 찾은 것
   ① '후평동 개나리 24평 6,900만' → 이름 '후평동', 동 '개나리'로 읽어 못 찾음(리는 읍·면 뒤에만 — 동 바로 뒤 '○리'는 이름)
   ② '용강동 경주청구 34평 1억 5,100' → '경주청구'를 시·군·구로 읽어 이름이 '용강동'(동 뒤 4글자 '○○○구'는 실제 시·군·구 이름이 아니면 이름)
   ③ '이매동 아름마을 전용 102㎡' → 같은 동 아름마을 8곳 중 6곳만 후보(괄호만 다른 같은 이름 단지는 이미 찾은 시·군·구 안이어도 후보에 더함)
   실행: node tools/check-name-1224-test.js */
const fs = require('fs'), path = require('path'), assert = require('assert');
const C = require('../assets/check-core.js');
const T = [
  ['후평동 개나리 24평 6,900만', '개나리', '후평동', ''],
  ['용강동 경주청구 34평 1억 5,100', '경주청구', '용강동', ''],
  /* 예전 것 그대로 */
  ['청평면 청평리 청구 32평 2억', '청구', '청평면 청평리', ''],
  ['[전의면 동교리] 재동 24평 1억', '재동', '전의면 동교리', ''],
  ['영월읍 하송리 드림채 2억', '드림채', '영월읍 하송리', ''],
  ['송천동1가 한양 3억', '한양', '송천동1가', ''],
  ['부산 해운대구 우동 대우 34평 5억', '대우', '우동', '해운대구'],
  ['우동 해운대구 대우 34평 5억', '대우', '우동', '해운대구'],
  ['양구군 서희스타힐스 24평 2억', '서희스타힐스', '', '양구군'],
];
let bad = 0;
for (const [t, name, dong, sgg] of T) {
  const h = C.nameHint(t);
  if (h.name !== name || h.dong !== dong || h.sgg !== sgg) { bad++; console.log('✗', t, '→', JSON.stringify(h), '기대', JSON.stringify({ name, dong, sgg })); }
}
const page = fs.readFileSync(path.join(__dirname, '..', 'check', 'index.html'), 'utf8');
assert(/!exactIn \|\| \/\\\(\/\.test\(d\.apt\)/.test(page), 'check/: 괄호만 다른 같은 이름 단지(아름마을(태영) 등)를 후보에 더하는 규칙이 있어야 함');
if (bad) { console.log('check-name-1224: 실패 ' + bad); process.exit(1); }
console.log('check-name-1224: 글 읽기 ' + T.length + '건 · 같은 이름 단지 후보 규칙 — 통과');
