'use strict';
/* 세금 화면 '상가·건물·토지·농지' 금액 글(12/23 화면 실사용 시험 tools/page-sweep/tax-sweep.js 에서 찾음):
   손해 보고 팔 때 '차익 -9억 -4,900만 원'처럼 빼기표가 두 번 붙던 것 → '−9억 4,900만 원' */
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../tax/kind-tax.js'), 'utf8');
const m = /\n  (const won = w => \{[^\n]*\n)/.exec(src);
let pass = 0, fail = 0; const ok = (c, msg) => { if (c) pass++; else { fail++; console.log('FAIL', msg); } };
ok(!!m, 'kind-tax.js 에 won 함수가 있음');
const won = m ? new Function(m[1] + 'return won;')() : () => '';
ok(won(-949000000) === '−9억 4,900만 원', '손해 9억 4,900만: ' + won(-949000000));
ok(won(-30000000) === '−3,000만 원', '손해 3,000만: ' + won(-30000000));
ok(won(-200000000) === '−2억 원', '손해 2억: ' + won(-200000000));
ok(won(949000000) === '9억 4,900만 원', '이익 9억 4,900만: ' + won(949000000));
ok(won(0) === '0원' && won(-3000) === '0원', '0원(1만 원 미만 손해 포함): ' + won(-3000));
ok(!/-\d[\d,]*억\s*-/.test(won(-949000000)), '빼기표 두 번 없음');
console.log(`tax-kind-won: ${pass} 통과 · ${fail} 실패`);
process.exitCode = fail ? 1 : 0;
