/* 지도 찾기: 이름이 똑같은 단지를 어느 시·도든 먼저 — node tools/map-search-exact-first-1229-test.js
   12/29 화면 실사용 시험(map-sweep 70 2026-12-29): 대전 자료도 받아 둔 지도에서 '방주아파트'(대전 판암동 하나뿐) →
   서울 '방주기픈샘'·'방주아크빌'·'방주샤인'·'대방주공2단지'가 앞이고 9번째(위 3줄 밖). 시·도별로 찾은 결과를 그냥 이어 붙였음. */
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert');
const mp = fs.readFileSync(path.join(__dirname, '..', 'map/index.html'), 'utf8');
const i = mp.indexOf('  if (!hint.codes.size && res.length > 1) {'); assert(i > 0, '정렬 블록이 map/index.html 에 있어야 함');
const j = mp.indexOf('\n  }\n', i); const block = mp.slice(i, j + 4);
assert(mp.indexOf(block) < mp.indexOf('  if (hint.codes.size) {   // 검색어에 적은 시·군·구'), '시·군·구 힌트 정렬 앞에');
const run = (text, names, codes) => { const res = names.map(n => ({ d: { apt: n } })); new Function('hint', 'res', 'text', block)({ codes: new Set(codes || []) }, res, text); return res.map(x => x.d.apt); };
let ok = 0;
assert.deepStrictEqual(run('방주아파트', ['방주기픈샘', '방주아크빌', '방주기픈샘2', '방주샤인(428-7)', '주공2', '방주아파트'])[0], '방주아파트'); ok++;
assert.deepStrictEqual(run('방주', ['방주기픈샘', '방주아파트'])[0], '방주아파트', "'방주'만 써도 '방주아파트'가 똑같은 이름"); ok++;
assert.deepStrictEqual(run('현대7아파트', ['현대7', '현대7차(73~77,82,85동)', '현대아파트(75-1)', '현대6차', '현대7']), ['현대7', '현대7', '현대7차(73~77,82,85동)', '현대아파트(75-1)', '현대6차'], '똑같은 이름끼리는 원래 순서'); ok++;
assert.deepStrictEqual(run('래미안', ['래미안대치팰리스', '래미안퍼스티지']), ['래미안대치팰리스', '래미안퍼스티지'], '똑같은 이름이 없으면 그대로'); ok++;
assert.deepStrictEqual(run('세원', ['세원A', '세원'], ['43113']), ['세원A', '세원'], '시·군·구를 적었으면 이 정렬은 건너뜀(아래 힌트 정렬이 맡음)'); ok++;
assert.deepStrictEqual(run('에버 그린', ['에버그린힐', '에버그린(32-42)'])[0], '에버그린(32-42)', '띄어쓰기·괄호 빼고 비교'); ok++;
/* 12/29 ChatGPT 검증(#967): 괄호 속 차수·단지까지 지워 '한빛(1단지)'의 목표가 이름만 같은 '한빛' 12곳 뒤(13번째 — 화면에 안 나옴)로 밀렸음 */
for (const [q, want, other] of [['한빛(1단지)', '한빛1단지', '한빛'], ['주공(1단지)', '주공1단지', '주공'], ['한빛(1차)', '한빛1차', '한빛'], ['한빛(제1차)', '한빛1차', '한빛'], ['한빛1단지', '한빛(1단지)', '한빛'], ['한빛(A단지)', '한빛A단지', '한빛'], ['한빛(1단지)', '한빛1단지(101~105동)', '한빛'], ['한빛(1차)', '한빛1차(70-1)', '한빛'], ['한빛1단지', '한빛1단지(101~105동)', '한빛'], ['한빛(1단지)', '한빛(제1단지)', '한빛']]) {
  const all = [want].concat(Array(12).fill(other));
  assert.strictEqual(run(q, all)[0], want, q + ' → 원래 1위 유지'); ok++;
  assert.strictEqual(run(q, all.slice().reverse())[0], want, q + ' → 뒤에 있어도 1위'); ok++;
}
assert.deepStrictEqual(run('한빛', ['한빛1단지', '한빛(1단지)', '한빛'])[0], '한빛', "'한빛'이면 차수 없는 이름 먼저"); ok++;
assert.deepStrictEqual(run('에버그린(32-42)', ['에버그린', '에버그린(1-2)', '에버그린(32-42)'])[0], '에버그린(32-42)', '검색어에 지번을 쓰면 그 지번 먼저'); ok++;
assert.deepStrictEqual(run('방주(아파트)', ['방주샤인', '방주아파트'])[0], '방주아파트'); ok++;
console.log(`지도 찾기 똑같은 이름 먼저: 통과 ${ok} · 실패 0`);
