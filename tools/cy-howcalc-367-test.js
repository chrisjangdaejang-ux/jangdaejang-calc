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
  { const tb = (r1.rule.table || []).join(' ');
    check('예외 줄(엔진 기준): 유주택 0점·만 30세 전 미혼·통장 없음·배우자 3점·실제 동거', /0점/.test(tb) && /만 30세 미만 미혼이면 0점/.test(tb) && /더 늦은 날부터/.test(tb) && /통장이 없으면/.test(tb) && /최대 3점/.test(tb) && /실제로 함께 사는/.test(tb) && /2026\. 11\. 24\./.test(tb), tb);
    check('쓰는 법: 개인 총점 먼저 안 냄', /먼저 내지 않음/.test(r1.rule.use), r1.rule.use); }
  /* 날짜 경로(생년월일·가입일)·부양가족만 입력의 need 에도 산정표(ChatGPT HOLD #954 8170284096) — 실제 guide-core·시나리오로 */
  { const G = require('../assets/guide-core.js'), SCJ = require('../assets/guide/scenarios.json'), E = { G, SC: SCJ.sc, today: '2026-12-29' };
    for (const a of [{ deps: 2 }, { birth: '1990-01-01' }, { accd: '2020-01-01' }, { birth: '1990-01-01', deps: 1 }]) { const r = await T.TOOLS.chungyak.run(a, E);
      check('날짜·부양가족만 need 에 산정표 — ' + JSON.stringify(a), r && r.ok === false && r.why === 'need' && r.rule && r.rule.table.length === 5, r && r.why); } }
  /* 고객 v2 도구→AI 전달(ChatGPT HOLD #954 8170390654 — llm-gateway slimJSON 허용 칸에 rule 이 없어 산정표가 AI 에 0/12 전달): 실제 slimJSON 으로, 크게 넘쳐도 남는지 */
  { const L = require('../assets/llm-gateway.js'), G = require('../assets/guide-core.js'), SCJ = require('../assets/guide/scenarios.json'), E2 = { G, SC: SCJ.sc, today: '2026-12-29' };
    const conds = [{}, { nohome_years: 7 }, { acc_years: 5 }, { deps: 2 }, { birth: '1990-01-01' }, { accd: '2020-01-01' }, { nohome_years: 7, deps: 1 }, { birth: '1990-01-01', deps: 1 }, { homeown: 'y', deps: 1 }, { no_acc: 'y', nohome_years: 3 }];
    let got = 0, tot = 0; for (const a of conds) { const r = await T.TOOLS.chungyak.run(a, E2); if (!r || r.ok !== false || !r.rule) continue; tot++;
      const j = JSON.parse(L.slimJSON(r)), big = JSON.parse(L.slimJSON(Object.assign({}, r, { value: { rows: Array(400).fill('긴 줄 '.repeat(20)) }, basis: Array(50).fill('근거 '.repeat(40)) })));
      if (j.rule && j.rule.table.length === 5 && /먼저 내지 않음/.test(j.rule.use) && big.rule && big.rule.table.length === 5) got++; else console.log('  전달 안 됨:', JSON.stringify(a)); }
    check(`need 결과의 산정표가 AI 로 가는 JSON(slimJSON)에 남음 ${got}/${tot}`, tot >= 8 && got === tot);
    check('gateway: function_call_output 은 slimOf → slimJSON 머리 칸(rule 포함)', /rule: out\.rule \|\| undefined/.test(require('fs').readFileSync(require('path').join(__dirname, '../assets/llm-gateway.js'), 'utf8'))); }
  /* 처분일 설명이 공용 엔진 CY.homeless 와 같은지(ChatGPT HOLD #954 8170458162): 기본 시작일과 처분일 중 늦은 날 */
  { const CY = require('../chungyak/cy-engine.js').CY, ref = new Date('2026-12-29T00:00:00'), tb = (r1.rule.table || []).join(' ');
    const h = a => { const x = CY.homeless(a, ref); return x && x.pts; };
    check('엔진 경계: 1990생 미혼·2015 처분 → 만30세(2020)부터 14점', h({ birth: '1990-01-01', soldDate: '2015-01-01' }) === 14, h({ birth: '1990-01-01', soldDate: '2015-01-01' }));
    check('엔진 경계: 1990생·2015 혼인·2013 처분 → 혼인일부터 24점', h({ birth: '1990-01-01', married: true, marDate: '2015-01-01', soldDate: '2013-01-01' }) === 24);
    check('엔진 경계: 1990생 미혼·2023 처분 → 처분일부터 8점', h({ birth: '1990-01-01', soldDate: '2023-01-01' }) === 8);
    check('엔진 경계: 2000생 미혼·2020 처분 → 0점', h({ birth: '2000-01-01', soldDate: '2020-01-01' }) === 0);
    check('산정표 문구 = 엔진 규칙(더 늦은 날)', /기본 시작일과 마지막으로 판 날 가운데 더 늦은 날부터/.test(tb) && !/마지막으로 판 날부터 다시 셈/.test(tb));
    check('rule.use: 도구 결과 근거로 써도 된다고 밝힘(공통 도구 설명은 600자 상한이라 rule 안에)', /도구 결과의 근거/.test(r1.rule.use)); }
  const ok = await run({ nohome_years: 7, deps: 2, acc_years: 5 });
  check('세 항목 다 있으면 그대로 계산(산정표 추가 없음)', ok && ok.ok === true && !ok.rule, ok && ok.why);
  console.log(`청약 가점 산정표(#367): ${pass} 통과 / ${fail} 실패`); process.exit(fail ? 1 : 0);
})();
