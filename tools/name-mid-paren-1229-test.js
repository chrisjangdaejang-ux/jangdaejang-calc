/* 단지 이름 가운데 지번 괄호 — node tools/name-mid-paren-1229-test.js
   12/29 화면 실사용 시험(jeonse-sweep 60 2026-12-29): 제주 도남동 '수선화(70)1차'를 '도남동 수선화1차'로 찾으면 결과에 없었음(이름을 '수선화701차'로 비교).
   assets/mine-core.js 는 내 집·전월세·지도가 같이 씀. */
'use strict';
const assert = require('assert'), M = require('../assets/mine-core.js');
const mk = (apt, dong, n) => ({ apt, dong, n, key: dong + '|' + apt, code: '50110' });
const g = new Map([mk('수선화(70)1차', '도남동', 5), mk('수선화(81-7)', '도남동', 10), mk('수선화가동', '도남동', 5), mk('목동신시가지7', '목동', 30)].map(d => [d.key, d]));
const names = q => M.searchDanji(g, q, 12).map(d => d.apt);
let ok = 0;
assert(names('도남동 수선화1차').includes('수선화(70)1차'), '동+이름'); ok++;
assert.strictEqual(names('수선화1차')[0], '수선화(70)1차', '이름만 쓰면 맨 위'); ok++;
assert.deepStrictEqual(names('수선화(70)1차'), ['수선화(70)1차'], '괄호까지 쓰면 그것만'); ok++;
assert.deepStrictEqual(names('수선화2차'), [], '차수 다르면 안 맞음'); ok++;
assert(names('도남동 수선화').length === 3, '동+앞 이름은 셋 다'); ok++;
assert.strictEqual(names('목동신시가지7')[0], '목동신시가지7', '괄호 없는 이름 그대로'); ok++;
/* 12/29 ChatGPT 검증(#968): 단지가 3,000곳을 넘으면 두 글자 색인으로 먼저 추리는데, 색인에 괄호 뺀 꼴이 없어 '한(70)빛'이 '한빛' 찾기에서 빠졌음 */
for (const size of [2999, 3001, 6000]) {
  const big = new Map(); for (let i = 0; i < size; i++) { const d = mk('테스트' + i + '동산', '도남동', 1); big.set(d.key, d); }
  for (const d of [mk('한(70)빛', '도남동', 3), mk('수선화(70)1차', '도남동', 5), Object.assign(mk('별칭아파트', '도남동', 2), { al: ['가(12-3)람'] })]) big.set(d.key, d);
  const nb = q => M.searchDanji(big, q, 12).map(d => d.apt);
  assert(nb('한빛').includes('한(70)빛'), size + '곳: 한빛'); assert(nb('도남동 수선화1차').includes('수선화(70)1차'), size + '곳: 수선화1차'); assert(nb('가람').includes('별칭아파트'), size + '곳: 별칭'); ok += 3;
}
console.log(`이름 가운데 괄호: 통과 ${ok} · 실패 0`);
