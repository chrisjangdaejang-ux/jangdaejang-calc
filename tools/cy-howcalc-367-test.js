/* 청약 가점 산정표(engine #367 12/28 RE-MX023 광주 '가점은 어떻게 계산해요?'): 빠진 항목이 있어 총점을 못 낼 때도
   chungyak 도구가 산정표(rule)를 돌려주고, 총점·항목 합계는 여전히 내지 않음(대표 12/23 22:46). 비용 0원. 실행: node tools/cy-howcalc-367-test.js */
'use strict';
const T = require('../assets/assistant-tools.js');
let pass = 0, fail = 0; const check = (n, ok, d) => { if (ok) pass++; else { fail++; console.log('  실패:', n, d === undefined ? '' : JSON.stringify(d).slice(0, 300)); } };
(async () => {
  const run = a => T.TOOLS.chungyak.run(a, {});
  const r1 = await run({ nohome_years: 7, rough: 'n' }), r0 = await run({});
  for (const [nm, r] of [['무주택 7년만', r1], ['아무것도 없음', r0]]) {
    check(nm + ': 여전히 need(총점 안 냄)', r && r.ok === false && r.why === 'need', r);
    const tb = (r && r.rule && r.rule.table || []).join(' ');
    check(nm + ': 산정표 세 항목 점수 매기는 법', /1년마다 2점씩/.test(tb) && /1명마다 5점씩/.test(tb) && /이후 1년마다 1점/.test(tb) && /84점/.test(tb), tb);
    check(nm + ': 총점·항목 점수 없음', !/16점|→\s*\d+점/.test(JSON.stringify(r.ask || {})) && r.value === undefined, r);
  }
  const ok = await run({ nohome_years: 7, deps: 2, acc_years: 5 });
  check('세 항목 다 있으면 그대로 계산(산정표 추가 없음)', ok && ok.ok === true && !ok.rule, ok && ok.why);
  console.log(`청약 가점 산정표(#367): ${pass} 통과 / ${fail} 실패`); process.exit(fail ? 1 : 0);
})();
