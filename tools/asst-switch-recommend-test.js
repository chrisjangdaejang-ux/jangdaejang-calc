'use strict';

const assert = require('node:assert/strict');
const G = require('../assets/guide-core.js');
const L = require('../assets/loan-core.js');
const TL = require('../assets/assistant-tools.js');
const HY = require('../assets/assistant-hybrid.js');
const S = require('../assets/asst-switch-recommend.js');
const ix = {
  sido: [{ id: 's00', name: '서울특별시', short: '서울' }],
  sgg: { '11680': { name: '강남구', sido: '서울특별시' }, '11200': { name: '성동구', sido: '서울특별시' } }
};
const search = [];
const E = { G, L, ix };
const Tool = Object.assign({}, TL, { run: async ({ tool, args }) => {
  assert.equal(tool, 'budget_search');
  search.push(args);
  return { ok: true, value: { total: 5, items: Array.from({ length: 3 }, (_, i) => ({
    apt: '테스트단지 ' + i, dong: '테스트동', area: 84, price: args.max, trades6: 5, detail: 'mine/?d=' + i
  })) } };
} });

const cash = '성동구에 살고 있고 현금 4억 있어.';
const sale = '2018년에 6억 2천 주고 집을 샀는데 지금 18억 정도 받고 판다면 세금 얼마나 나올까?';
const lived = '실거주 했어';
const move = '그럼 매도하고 어디로 갈아타면 좋을까?';
const gangnam = '강남으로 추천해줘';
const users = [cash, sale, lived, move];
const info = { users, turns: users.map(t => ({ r: 'u', t })) };

(async () => {
  assert.deepEqual(S.inputs(users, G), { cash: 40000, sale: 180000 });
  assert.deepEqual(S.inputs([...users, '매도 예정가는 18억 아니고 17억이야.'], G), { cash: 40000, sale: 170000 });
  assert.equal(S.inputs([...users, '매도 계획은 취소할게.'], G).sale, undefined);
  assert.equal(S.inputs([...users, '판 돈이 현금에 포함돼 있어.'], G).included, true);
  assert.match(HY.ctabOf(gangnam, info), /매도 예정가 18억/);
  assert.equal(HY.preQs(move, { turns: info.turns.slice(0, -1) }).some(([, t]) => t.includes(sale)), false);
  assert(S.requested(move, users));
  assert(S.requested(gangnam, users));
  assert(!S.requested('갈아타려면 양도세 다시 계산해줘', users));
  assert(!S.requested('대출 갈아타기 추천해줘', users));
  assert(!S.requested('강남구 월세 추천해줘', users));
  assert.equal(await S.answer(gangnam, { users: [cash] }, null, E, Tool), null);
  const residency = await S.answer('실거주 했어', { users: [cash, sale] }, null, E, Tool);
  assert.equal(residency.msgs[0].hy.kind, 'ask');
  assert.match(residency.msgs[0].hy.t, /몇 년 몇 개월/);
  assert.deepEqual(residency.trace.tools, []);
  assert.equal(await S.answer('실거주 했어', { users: ['전세 계약 갱신할까?'] }, null, E, Tool), null);
  assert.equal(await S.answer('실거주 4년 했어', { users: [cash, sale] }, null, E, Tool), null);
  const first = await S.answer(move, { users: users.slice(0, -1) }, null, E, Tool);
  assert.equal(search.at(-1).region, '서울 성동구');
  const g = await S.answer(gangnam, info, first.hst, E, Tool);
  assert.equal(search.at(-1).region, '서울 강남구');
  const ungauged = search.at(-1).max;
  assert(ungauged > 200000 && ungauged < 220000);
  const h = g.msgs[0].hy;
  assert(h.t.includes('현금 4억') && h.t.includes('매도 예정가 18억'));
  assert.equal(h.tbl.rows.length, 3);
  assert.equal(h.tbl.hrefs.length, 3);
  assert.equal(h.quick.length, 4);
  const debtButton = await S.answer('남은 대출 반영', info, g.hst, E, Tool);
  assert.equal(debtButton.hst.field, 'debt');
  const withDebt = await S.answer('3억', info, debtButton.hst, E, Tool);
  assert.equal(withDebt.hst.search.debt, 30000);
  assert(search.at(-1).max < ungauged - 28000);
  const areaButton = await S.answer('원하는 면적', info, withDebt.hst, E, Tool);
  const resized = await S.answer('전용 84㎡', info, areaButton.hst, E, Tool);
  assert.equal(resized.hst.search.debt, 30000);
  assert.equal(search.at(-1).area, 84);
  const regionButton = await S.answer('희망 지역·출퇴근지', info, resized.hst, E, Tool);
  const commute = await S.answer('성동구에서 왕십리역까지 30분', info, regionButton.hst, E, Tool);
  assert.equal(commute.hst.search.region, '서울 성동구');
  assert.equal(search.at(-1).commute_to, '왕십리역');
  assert.equal(search.at(-1).commute_max, 30);
  await S.answer('추가 대출 없이 보기', info, g.hst, E, Tool);
  assert.equal(search.at(-1).max, ungauged);
  console.log('갈아타기 자금 문맥·지역 전환·후보 3곳·조건 버튼 검증 통과');
})().catch(error => { console.error(error); process.exitCode = 1; });
