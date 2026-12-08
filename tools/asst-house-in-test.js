/* 비서톡 여러 채 정리 순서 — 집을 한 채씩 문장으로 받기(engine #239 J05·#241)
   ① 첫 답에 규칙 카드 + 한 집 조건을 직접 묻는 질문(이유 줄) ② 받은 집은 다시 묻지 않고 한 줄로 확인 ③ 두 채면 같은 엔진(S.multiOrder)으로 순서별 양도세
   ④ 규칙 카드 반복 금지 ⑤ 지역 모르면 '조정대상지역 아님으로 계산' 정직 표시 ⑥ 집 문장이 아니거나 다른 상담 중이면 가로채지 않음 */
const R = require('./assistant-eval/run.js');
const G = require('../assets/guide-core.js');
let fail = 0; const ok = (name, c, x) => { if (c) console.log('  ok', name); else { fail++; console.log('  FAIL', name, x === undefined ? '' : JSON.stringify(x).slice(0, 300)); } };
(async () => {
  const E = R.envOf();
  const r = await R.converse(['두 채 중 뭐부터 팔아?', 'A집 2015년 6억에 사서 지금 15억, 살고 있어요', 'B집은 2020년 8억에 샀고 지금 9억, 세 줬어요'], E);
  const P = r.per.map((p, i) => r.text.slice(p.start, (r.per[i + 1] || { start: r.text.length }).start));
  ok('경로: 규칙 → 집 받기 → 계산', r.routes.join('>') === 'multi_order>house_in>multi_order>house_in>multi_order', r.routes);
  ok('첫 답: 한 집 조건을 직접 물음 + 이유', /한 집만이라도 산 때·산 가격·지금 시세/.test(P[0]) && /이걸 여쭤보는 이유/.test(P[0]), P[0]);
  ok('둘째 답: 받은 집 한 줄(달 가정 표시)·다음 집 질문', /A집: 2015년 6억 원에 삼 → 지금 15억 원 · 사는 집\(산 달은 7월로 봤어요\) — 받았어요/.test(P[1]) && /다른 집도/.test(P[1]), P[1]);
  ok('둘째 답: 규칙 카드 반복 없음', !/파는 순서가 세금을 바꿔요/.test(P[1]), P[1]);
  ok('셋째 답: 순서별 양도세 결과', /B → A 순서로 팔 때 양도세 합계가 가장 적어요/.test(P[2]) && /순서 양도세 합계 집별/.test(P[2]), P[2]);
  ok('셋째 답: 지역 모름 정직 표시', /지역을 알려 주시지 않은 집은 조정대상지역이 아닌 것으로 계산했어요/.test(P[2]), P[2]);
  ok('셋째 답: 집을 다시 묻지 않음', !/한 집만이라도|다른 집도/.test(P[2]), P[2]);
  /* 같은 숫자를 엔진으로 직접 — 화면 계산기와 같은 값 */
  const D = R.D, sc = D.sc.find(x => x.id === 'multi_order');
  const q = G.quick(sc, { _houses: 2, mlist: [{ name: 'A', acq: '2015-07-01', acqp: 60000, price: 150000, live: 1, rm: Math.floor(G.diffD('2015-07-01', R.TODAY) / 30.4375) }, { name: 'B', acq: '2020-07-01', acqp: 80000, price: 90000, live: 0, rented: 1 }] }, Object.assign({}, E, { today: R.TODAY }));
  ok('엔진 직접 계산과 같은 첫 줄', q && q.exact && P[2].indexOf(q.card.head) >= 0, q && q.card && q.card.head);
  /* 다른 상담 중이면 집 문장으로 가로채지 않음 */
  ok('여러 채 상담이 아니면 null', G.houseIn('2015년 6억에 사서 지금 15억', R.ctx, { sc: 'acq_tax', a: {} }, null, R.TODAY) === null);
  ok('연도 없으면 null', G.houseIn('6억에 사서 지금 15억', R.ctx, { sc: 'multi_order', a: {} }, null, R.TODAY) === null);
  ok('지금 시세 없으면 null', G.houseIn('2015년 6억에 샀어요', R.ctx, { sc: 'multi_order', a: {} }, null, R.TODAY) === null);
  const h = G.houseIn('2018년 3월 5억 주고 산 집, 지금 시세 7억이고 세 줬어요', R.ctx, null, { topic: 'order', s: {} }, R.TODAY);
  ok('이어지는 주제(order)에서도 받음·월·세 준 집', h && h.house.acq === '2018-03-01' && h.house.acqp === 50000 && h.house.price === 70000 && h.house.rented === 1 && h.house.live === 0, h && h.house);
  /* 기존 20개 상황 채점 그대로 */
  const J = require('./assistant-eval/journey.js'), s = J.summary(await J.runAll());
  ok('비서톡 20개 상황 모두 통과', s.pass === s.n && s.turnPass === s.turns, s);
  console.log(fail ? `asst-house-in-test: FAIL ${fail}` : 'asst-house-in-test: all ok');
  process.exitCode = fail ? 1 : 0;
})().catch(e => { console.error(e); process.exitCode = 1; });
