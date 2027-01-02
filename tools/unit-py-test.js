/* 면적당 가격 3.3㎡당 표기(대표 12/26 13:03) — node tools/unit-py-test.js */
'use strict';
const U = require('../assets/unit-py.js');
let pass = 0, fail = 0; const check = (n, ok, x) => { if (ok) pass++; else { fail++; console.log('  실패:', n, JSON.stringify(x)); } };
check('PY = 400/121(3.305785)', U.PY === 400 / 121);
check('만 원 ㎡당 612 → 3.3㎡당 2,023만 원', U.per(612, { man: true }) === '3.3㎡당 2,023만 원', U.per(612, { man: true }));
check('원 ㎡당 524,357 → 3.3㎡당 173만 원', U.per(524357) === '3.3㎡당 173만 원', U.per(524357));
check('공식 기준 병기: 공시지가 ㎡당 85,000원', U.per(85000, { official: true }) === '3.3㎡당 28만 원 (㎡당 85,000원, 공식 기준)', U.per(85000, { official: true }));
check('1만 원 미만은 백 원 단위: 관리비 ㎡당 2,750원 → 9,100원', U.per(2750) === '3.3㎡당 9,100원', U.per(2750));
check('억 단위: ㎡당 4,215만 원 → 1억 3,934만 원', U.per(4215, { man: true }) === '3.3㎡당 1억 3,934만 원', U.per(4215, { man: true }));
check('면적: 84.99㎡ → 84.99㎡(25.7평)', U.area(84.99) === '84.99㎡(25.7평)', U.area(84.99));
check('없는 값은 빈 글', U.per(0) === '' && U.per(null) === '' && U.area(0) === '');
console.log(`unit-py: ${pass} 통과 · ${fail} 실패`); process.exit(fail ? 1 : 0);
