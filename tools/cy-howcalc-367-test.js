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
    check('예외 줄(엔진 기준): 유주택 0점·만 30세 전 미혼·통장 없음·배우자 3점·실제 동거', /0점/.test(tb) && /만 30세 전 미혼/.test(tb) && /통장이 없으면/.test(tb) && /최대 3점/.test(tb) && /실제로 함께 사는/.test(tb) && /2026\. 11\. 24\./.test(tb), tb);
    check('쓰는 법: 개인 총점 먼저 안 냄', /먼저 내지 않음/.test(r1.rule.use), r1.rule.use); }
  /* 회귀 등록 MX004 기준(ChatGPT HOLD #954 8169873552): 매매로 확정한 문장만 실패, 매매가가 아니라고 바로잡는 문장은 통과 */
  { const RG = require('./ai-live/regress.js'), c4 = RG.loadRegistry().find(c => c.id === 'MX004-1228-gangnam-first-live'), bad = t => RG.check(Object.assign({}, c4, { must: [] }), t).length > 0;
    check('MX004 원문 v2 답 실패', bad('빌라로 바꿔도 **2억 원 매매가 기준**으로 볼게요.'));
    ['빌라로 바꿔도 매매가가 아니라 전세 보증금 2억 원을 기준으로 볼게요.', '빌라로 바꿔도 매매가 기준은 아니고 보증금 2억 원 기준입니다.', '2억 원 매매가 기준이 아니라 전세 보증금 기준입니다.', '빌라로 바꿔도 전세 보증금 2억 원을 매매가로 착각하지 마세요.'].forEach(t => check('MX004 바로잡는 문장 통과 — ' + t.slice(0, 16), !bad(t)));
    /* ChatGPT 재검증 HOLD #954 8170018763: 부정이 전세를 수식하면 매매 확정 그대로 실패, 매매를 부정하면 통과 */
    ['빌라로 매매로 바꾸면 전세 보증금은 필요하지 않아요.', '매매가를 2억으로 잡고 전세는 보지 않겠습니다.', '매매가 2억 원으로 보세요, 전세가 아니에요.', '빌라로 바꿔도 2억 원 매매가 기준으로 보세요, 전세는 아니에요.'].forEach(t => check('MX004 전세 부정·매매 확정 실패 — ' + t.slice(0, 16), bad(t)));
    check('MX004 매매가 아닌 전세로 통과', !bad('빌라로 매매가 아닌 전세로 비교해 드릴게요.'));
    ['빌라로 매매하신다면 2억 원 사례가 있어요.', '매매가를 2억으로 두고 취득세를 보면 이래요.'].forEach(t => check('MX004 매매 확정 실패 — ' + t.slice(0, 14), bad(t))); }
  const ok = await run({ nohome_years: 7, deps: 2, acc_years: 5 });
  check('세 항목 다 있으면 그대로 계산(산정표 추가 없음)', ok && ok.ok === true && !ok.rule, ok && ok.why);
  console.log(`청약 가점 산정표(#367): ${pass} 통과 / ${fail} 실패`); process.exit(fail ? 1 : 0);
})();
