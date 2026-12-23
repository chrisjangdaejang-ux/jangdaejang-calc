/* 12/23 운영 재시험(Actions 51215689220) 실패 원인: AI 가 comp_tax·acq_tax 대신 calc_card 를 부름
   ① MX058 '공시 18억 다가구, 부부 공동명의 50대50 종부세' → 재산세만 말하고 종부세는 '확인된 숫자로 말하기 어려워요'
   ② MX050 calc_card q '상가건물 매매가 12억 원의 취득세는? 상가·건물 주택 외 부동산 기준으로 계산' → '주택' 낱말 때문에 주택 계산기(3,960만) */
'use strict';
const RT = require('../assets/asst-rule-tools.js'), G = require('../assets/guide-core.js'), T = require('../tax/tax-engine.js');
const fs = require('fs'), path = require('path');
const SC = JSON.parse(fs.readFileSync(path.join(__dirname, '../assets/guide/scenarios.json'), 'utf8'));
let pass = 0, fail = 0;
const check = (n, c, x) => { if (c) pass++; else { fail++; console.log('  실패:', n, x !== undefined ? JSON.stringify(x).slice(0, 700) : ''); } };
(async () => {
  global.JDJ_TAX = T;
  const TT = RT.make({ G, D: { sc: SC.sc, src: {} }, calcEnv: async () => { throw new Error('계산기 엔진 없음(시험)'); } });
  const safe = async q => { try { return await TT.run('calc', q); } catch (e) { return { ok: false, why: 'env' }; } };   // 공동명의 아닌 질문은 계산기 엔진(시험에 없음)으로 감
  const one = T.compTax({ prices: [18e8], one: true });
  for (const q of ['공시가격 18억 원인 다가구 주택, 부부 공동명의 50대50, 1세대 1주택일 때 재산세와 종합부동산세 비교',
    '부부 공동명의 50대50이고 공시가격 18억 원인 다가구 주택의 종부세를 각자 9억 원씩 지분으로 계산하면 얼마인가요?',
    '인천 연수구 다가구 매매가 18억 원, 공시가격 18억 원 가정, 부부 공동명의 50대50, 1세대 1주택 보유세 계산']) {
    const r = await TT.run('calc', q), v = r.value || {}, all = JSON.stringify(v);
    check('공동명의 18억: 카드 나옴 — ' + q.slice(0, 30), r.ok, r);
    check('공동명의 18억: 각자 0원·9억 공제', /0원/.test(all) && /9억/.test(all) && /각자 9억 공제가 더 적어요/.test(v.head || ''), v);
    check('공동명의 18억: 특례 금액 = 엔진 1주택', all.includes(Math.round(one.total / 1e4).toLocaleString('ko-KR').slice(0, 3)), [v.nums, one.total]);
    check('공동명의: 재산세 줄지 않음 안내', /줄지 않/.test(all));
  }
  const r30 = await TT.run('calc', '공시가격 30억 아파트 부부 공동명의 종부세 얼마?'), h30 = T.compTax({ prices: [15e8], one: false });
  check('공동명의 30억: 한 사람 15억 계산 × 2', r30.ok && JSON.stringify(r30.value).includes(String(Math.round(h30.total * 2 / 1e4)).slice(0, 2)), r30.value);
  check('공동명의 말 없으면 이 카드 아님', !/공동명의/.test(((await safe('공시가격 18억 1주택 종부세')).value || {}).head || ''));
  check('3주택 공동명의는 이 카드 아님', !/각자 9억/.test(((await safe('공시가격 18억 3주택 부부 공동명의 종부세')).value || {}).head || ''));
  /* ② '주택 외' — 주택 계산기로 가지 않음(3,960만 금지) */
  const ra = await safe( '상가건물 매매가 12억 원의 취득세는? 상가·건물 주택 외 부동산 기준으로 계산');
  check("'주택 외 부동산' 상가 취득세: 주택 세율 3,960만 아님", !/3,960/.test(JSON.stringify(ra)), ra);
  check("'주택 외 부동산' 상가 취득세: 4.6%·5,520만 또는 다른 도구 안내", /4\.6|5,520/.test(JSON.stringify(ra)) || (ra.why === 'nomatch' && /acq_tax/.test(ra.hint || '')), ra);
  console.log(`asst-fix-1223b: ${pass} 통과 · ${fail} 실패`); if (fail) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });
