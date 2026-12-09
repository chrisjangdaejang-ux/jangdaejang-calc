/* engine #168 PR #247 — 방 개수 검색: 거래 타입과 구조 타입을 면적이 '같을 때만' 잇는지(0.5㎡ 근사 연결로 84.71㎡ 방 6개를 84.74㎡에 붙이던 오류).
   규칙은 엔진 scripts/structure.py match_type 과 같음. 실행: node tools/home-query-struct-area-test.js */
const path = require('path');
const H = require(path.join(__dirname, '..', 'assets', 'home-query.js'));
const Q = Object.assign(H.empty(), { region: { gus: [{ code: '11680' }], dongs: [] }, rooms: { n: 6, op: 'eq' } });
const run = (st, a) => H.check({ kind: 'apt', gu: '11680', dong: '시험동', st, types: [{ a: a || 84.74, tr: [] }] }, Q, { year: 2026 }).st;
const other = { a: 84.71, rooms: 6 }, exact = { a: 84.74, rooms: 4 };
const cases = [
  ['이웃 면적(84.71) 행만 있으면 미확인', [other], 'unk'],
  ['이웃 행이 앞에 있어도 같은 면적 행(방 4)으로 판정', [other, exact], 'no'],
  ['같은 면적 행이 앞', [exact, other], 'no'],
  ['같은 면적 행이 둘(방 6·4)이면 미확인', [{ a: 84.74, rooms: 6 }, exact], 'unk'],
  ['문자 면적 84.740 → 같음', [{ a: '84.740', rooms: 6 }], 'ok'],
  ['구조 자료 없음 → 미확인', [], 'unk'],
  ['대장 반올림 차이(84.75 vs 거래 84.74) 후보 하나 → 연결', [{ a: 84.75, rooms: 6 }], 'ok'],
  ['반올림 차이 후보 옆 0.03㎡ 안에 다른 타입 → 미확인', [{ a: 84.75, rooms: 6 }, { a: 84.72, rooms: 3 }], 'unk'],
  ['0.02㎡ 이상 차이(84.76)는 다른 타입 → 미확인', [{ a: 84.76, rooms: 6 }], 'unk'],
  ['방 수 null 이면 미확인(면적으로 짐작 안 함)', [{ a: 84.74, rooms: null }], 'unk'],
];
let fail = 0;
for (const [name, st, want] of cases) { const got = run(st); if (got !== want) { fail++; console.log(`  FAIL ${name}: ${got} (기대 ${want})`); } else console.log(`  ok ${name}`); }
if (fail) { console.log(`home-query-struct-area-test: ${fail} failed`); process.exit(1); }
console.log(`home-query-struct-area-test: all ok (${cases.length})`);
