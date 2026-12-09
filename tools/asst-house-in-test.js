/* 비서톡 여러 채 정리 순서 — 집을 한 채씩 문장으로 받기(engine #239 J05·#241) + engine #168 10:50Z 결함 4가지 고침 시험
   실행: node tools/asst-house-in-test.js   (바깥 호출 없음, 비용 0원 — tools/assistant-eval/run.js 와 같은 대화 경로)
   고친 것: ① '지금 살고 있어요'만으로 산 날부터 전부 거주로 보지 않음 — 거주 기간을 읽거나 되물음(전세 주기 전 거주도 따로)
           ② 0월·13월·미래 날짜는 받지 않고 되물음, 연도만·일 모름·지역 모름은 두 경우로 모두 계산해 결과가 달라지면 그 값을 밝힘(한 가정으로 순서 단정 금지)
           ③ 3채까지 — 네 번째 집은 덮어쓰지 않고 안내, 고치기는 'A집 …'처럼 이름을 붙였을 때만 그 값만 ④ 시험은 첫 줄만이 아니라 금액·순서·입력·질문·맥락까지 비교
   이 파일의 새 사례(아래 '10:50Z')는 고치면서 만든 시험과 별도로 엔진 직접 계산(T.compareOrders)과 금액을 대조해요 */
'use strict';
const R = require('./assistant-eval/run.js');
const G = require('../assets/guide-core.js');
const T = require('../tax/tax-engine.js');
let fail = 0; const ok = (name, c, x) => { if (c) console.log('  ok', name); else { fail++; console.log('  FAIL', name, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
const segs = r => r.per.map((p, i) => r.text.slice(p.start, (r.per[i + 1] || { start: r.text.length }).start));
const W = v => G.wonW(v);
(async () => {
  const E = R.envOf(), TD = R.TODAY;
  /* 엔진 직접 계산(화면 계산기와 같은 T.compareOrders) — 집 목록 → { best 순서, total } */
  const direct = (hs) => {
    const ADJ = require('../tax/adjusted-areas.js'); const start = G.addM(TD, 1);
    const adjAt = (rg, d) => rg ? ADJ.isAdjusted('서울', rg, d, {}) === true : false;
    const C = T.compareOrders(hs.map(h => ({ name: h.n, acqDate: h.acq, acqPrice: h.ap * 1e4, price: h.p * 1e4, expenses: 0, residMonths: h.rm, living: !!h.live, acqAdj: adjAt(h.rg, h.acq), adjAt: d => adjAt(h.rg, d) })), { today: TD, start, interval: 12, growth: 0 });
    return { order: C.best.sales.map(s => s.name).join(' → '), total: C.best.total, worst: C.worst.total };
  };

  console.log('기본 흐름(#239 J05) — 이제 거주 기간까지 확인한 뒤 계산');
  { const r = await R.converse(['두 채 중 뭐부터 팔아?', 'A집 2015년 6월 6억에 사서 지금 15억, 산 날부터 쭉 살고 있어요', 'B집은 2020년 8월 8억에 샀고 지금 9억, 세 줬고 산 적 없어요'], E);
    const P = segs(r);
    ok('첫 답: 한 집 조건(산 연·월·거주 시작)을 직접 물음 + 이유', /한 집만이라도 산 때\(연·월\)·산 가격·지금 시세/.test(P[0]) && /살았다면 언제부터/.test(P[0]) && /이걸 여쭤보는 이유/.test(P[0]), P[0]);
    ok('둘째 답: 받은 집 한 줄(전입 2015년 6월)·다음 집 질문', /A집: 2015년 6월 6억 원에 삼 → 지금 15억 원 · 사는 집\(2015년 6월부터\) — 받았어요/.test(P[1]) && /다른 집도/.test(P[1]), P[1]);
    ok('둘째 답: 규칙 카드 반복 없음', !/파는 순서가 세금을 바꿔요/.test(P[1]), P[1]);
    const d = direct([{ n: 'A', acq: '2015-06-01', ap: 60000, p: 150000, rm: Math.floor(G.diffD('2015-06-01', TD) / 30.4375), live: 1 }, { n: 'B', acq: '2020-08-01', ap: 80000, p: 90000, rm: 0, live: 0 }]);
    ok('셋째 답: 순서·금액이 엔진 직접 계산과 같음(지역 모름 두 경우 중 하나)', P[2].indexOf(`${d.order} 순서로 팔 때 양도세 합계가 가장 적어요`) >= 0 && P[2].indexOf(W(d.total)) >= 0, { d: [d.order, W(d.total)], P: P[2].slice(0, 200) });
    ok('셋째 답: 지역 모름은 두 경우(아님·맞음)로 계산했다고 밝힘', /지역\(조정대상지역 아님·맞음\)/.test(P[2]) || /결과가 같아요/.test(P[2]), P[2]);
    ok('셋째 답: 집을 다시 묻지 않음', !/한 집만이라도|다른 집도/.test(P[2]), P[2]);
  }
  /* 다른 상담 중이면 가로채지 않음 */
  ok('여러 채 상담이 아니면 null', G.houseIn('2015년 6억에 사서 지금 15억', R.ctx, { sc: 'acq_tax', a: {} }, null, TD) === null);
  ok('연도 없으면 null', G.houseIn('6억에 사서 지금 15억', R.ctx, { sc: 'multi_order', a: {} }, null, TD) === null);
  ok('지금 시세 없으면 null', G.houseIn('2015년 6억에 샀어요', R.ctx, { sc: 'multi_order', a: {} }, null, TD) === null);
  { const h = G.houseIn('2018년 3월 5억 주고 산 집, 지금 시세 7억이고 세 줬어요', R.ctx, null, { topic: 'order', s: {} }, TD);
    ok('이어지는 주제(order)에서도 받음·월·세 준 집 — 거주는 되물을 것으로 표시', h && h.house.acq === '2018-03-01' && h.house.acqp === 50000 && h.house.price === 70000 && h.house.rented === 1 && h.house.live === 0 && h.house.rmAsk === 1, h && h.house); }

  console.log('10:50Z ① 현재 거주 = 취득일부터 전부 거주로 보지 않기');
  { const h = G.houseIn('2015년 6월 6억에 사서 지금 15억, 작년에 들어와 살아요', R.ctx, { sc: 'multi_order', a: {} }, null, TD).house;
    ok('2015 취득·2025 실거주 시작 → 전입 2025년(달 모름), 거주 약 1~2년(취득일부터 11년 아님)', h.rs0 === '2025-01-01' && h.rsGuess === 1 && h.rm < 24 && h.live === 1 && !h.rmAsk, h); }
  { const h = G.houseIn('2015년 6월 6억에 사서 지금 15억, 살고 있어요', R.ctx, { sc: 'multi_order', a: {} }, null, TD).house;
    ok("'살고 있어요'만 → 거주 기간 되묻기(rmAsk), 취득일부터 계산하지 않음", h.rmAsk === 1 && h.rm == null && h.live === 1, h); }
  { const h = G.houseIn('2015년 6월 6억에 사서 지금 15억, 거주한 적 없어요', R.ctx, { sc: 'multi_order', a: {} }, null, TD).house;
    ok('거주한 적 없음 → 거주 0개월', h.rm === 0 && h.live === 0 && !h.rmAsk, h); }
  { const h = G.houseIn('2016년 4월 7억에 사서 지금 12억, 전세 놓기 전 3년 거주했어요', R.ctx, { sc: 'multi_order', a: {} }, null, TD).house;
    ok('전세 놓기 전 3년 거주 → 거주 36개월·지금은 안 삶(세 준 집)', h.rm === 36 && h.live === 0 && h.rented === 1 && !h.rmAsk, h); }
  { const r = await R.converse(['두 채 중 뭐부터 팔아?', 'A집 2015년 6월 6억에 사서 지금 15억, 살고 있어요', 'A집에는 2025년 3월부터 살고 있어요', 'B집 2020년 8월 8억에 샀고 지금 9억, 전세 놓은 집이에요', '산 적 없어요'], E);
    const P = segs(r);
    ok("'살고 있어요' → 언제부터 사셨는지 되물음(결과 없음)", /A집에 실제로 사신 기간을 알려 주시겠어요/.test(P[1]) && !/순서로 팔 때/.test(P[1]), P[1]);
    ok('전입 연·월 답 → 그 집에 붙이고(2025년 3월부터) 다음 집 질문', /사는 집\(2025년 3월부터\)/.test(P[2]) && /다른 집도/.test(P[2]), P[2]);
    ok("'전세 놓은 집' → 산 적 있는지 되물음(세 줬다고 거주 0으로 단정하지 않음)", /B집에 실제로 사신 기간/.test(P[3]) && /산 적이 없으면/.test(P[3]) && !/순서로 팔 때/.test(P[3]), P[3]);
    const d = direct([{ n: 'A', acq: '2015-06-01', ap: 60000, p: 150000, rm: Math.floor(G.diffD('2025-03-01', TD) / 30.4375), live: 1 }, { n: 'B', acq: '2020-08-01', ap: 80000, p: 90000, rm: 0, live: 0 }]);
    ok("'산 적 없어요' → 계산, 순서·금액이 엔진 직접 계산(A 거주 2025.3~)과 같음", P[4].indexOf(`${d.order} 순서로 팔 때`) >= 0 && P[4].indexOf(W(d.total)) >= 0, { d: [d.order, W(d.total)], P: P[4].slice(0, 160) });
  }

  console.log('10:50Z ② 0월·13월·연도만·미래·날짜 경계·지역');
  { const x = G.houseIn('B집 2020년 13월 8억에 샀고 지금 9억, 산 적 없어요', R.ctx, { sc: 'multi_order', a: {} }, null, TD);
    ok('2020년 13월 → 받지 않고 되물음(12월로 고치지 않음)', x && x.ask && /13월/.test(x.ask.t) && !x.st, x); }
  { const x = G.houseIn('2020년 0월 8억에 샀고 지금 9억, 산 적 없어요', R.ctx, { sc: 'multi_order', a: {} }, null, TD);
    ok('0월 → 되물음', x && x.ask && /1월부터 12월/.test(x.ask.t), x); }
  { const x = G.houseIn('2027년 3월 6억에 사서 지금 15억, 산 적 없어요', R.ctx, { sc: 'multi_order', a: {} }, null, TD);
    ok('미래 취득 → 되물음', x && x.ask && /오늘\(2026년 12월 5일\)보다 뒤/.test(x.ask.t), x); }
  { const x = G.houseIn('2021년 2월 30일 6억에 사서 지금 15억, 산 적 없어요', R.ctx, { sc: 'multi_order', a: {} }, null, TD);
    ok('없는 날짜(2월 30일) → 되물음', x && x.ask && /없는 날짜/.test(x.ask.t), x); }
  { const h = G.houseIn('2018년 5억에 샀고 지금 7억, 산 적 없어요', R.ctx, { sc: 'multi_order', a: {} }, null, TD).house;
    ok('연도만 → 달 모름 표시(7월로 정하지 않음)', h.mGuess === 1 && /2018년\(달 모름\)/.test(G.houseLine(h)), G.houseLine(h)); }
  { const h = G.houseIn('2024년 12월 6일 6억에 샀고 지금 7억, 산 적 없어요', R.ctx, { sc: 'multi_order', a: {} }, null, TD).house;
    ok('날짜 경계: 일까지 말하면 그날 그대로(2024-12-06, 1일로 바꾸지 않음)', h.acq === '2024-12-06' && h.dGuess === 0, h); }
  { const sc = R.D.sc.find(x => x.id === 'multi_order');
    /* 산 날 경계: 2년 보유 경계가 첫 매도일(2027-01-05) 근처 — 일을 모르면 1일·말일 두 경우로 */
    const a = { _houses: 2, _decl: 2, mlist: [{ name: 'A', acq: '2015-06-01', acqp: 60000, price: 150000, live: 1, rm: 120, region: { code: '11680', name: '강남구', sido: '서울특별시', short: '서울' } }, { name: 'B', acq: '2025-01-01', acqp: 80000, price: 95000, live: 0, rm: 0, dGuess: 1, region: { code: '11680', name: '강남구', sido: '서울특별시', short: '서울' } }] };
    const q = G.quick(sc, a, Object.assign({}, E, { today: TD })), c = q && q.card;
    ok('일 모름(2025년 1월) → 1일·말일 두 경우를 계산해 카드에 밝힘(같으면 같다고)', c && (/산 날\(그달 1일·말일\)/.test(JSON.stringify(c)) || /결과가 같아요/.test(c.ex || '')), c && [c.head, c.ex]); }
  { const r = await R.converse(['두 채 중 뭐부터 팔아?', 'A집 강남구 2015년 6월 6억에 사서 지금 15억, 산 적 없어요', 'B집 중구 2020년 8월 8억에 샀고 지금 9억, 산 적 없어요', 'B집 서울 중구 2020년 8월 8억에 샀고 지금 9억, 산 적 없어요'], E);
    const P = segs(r);
    ok('강남구 집은 지역으로 받음', /A집: 2015년 6월/.test(P[1]), P[1]);
    ok("동명이 지역 '중구' → 시·도 되물음(아무 중구로 계산하지 않음)", /‘중구’는 서울 중구, 부산 중구/.test(P[2]) && !/순서로 팔 때/.test(P[2]), P[2]);
    const rg = { code: '11140', name: '중구', sido: '서울특별시', short: '서울' };
    ok('서울 중구로 다시 적으면 계산(두 집 모두 지역 앎 → 모르는 값 없음)', /순서로 팔 때 양도세 합계가 가장 적어요\([^~)]+\)/.test(P[3]) && !/몰라 두 경우/.test(P[3]), P[3].slice(0, 300)); }

  console.log('10:50Z ③ 3채 범위·네 번째 집·이름 붙인 고치기');
  { const r = await R.converse(['세 채 중 뭐부터 팔아?', 'A집 2015년 6월 6억에 사서 지금 15억, 산 날부터 쭉 살고 있어요', 'B집 2020년 8월 8억에 샀고 지금 9억, 산 적 없어요', 'C집 2018년 3월 5억에 샀고 지금 7억, 산 적 없어요', '2021년 4월 4억에 샀고 지금 5억 산 적 없어요', 'A집 지금 시세는 16억이에요'], E);
    const P = segs(r);
    ok('세 채 중 두 채 → 결과 확정 안 함, 남은 집 질문(3채 중 2채)', /3채 중 2채를 받았어요/.test(P[2]) && !/순서로 팔 때|순서가 달라져요/.test(P[2]), P[2]);
    ok('세 채 다 받으면 순서별 결과(세 집 순서)', /(→ [ABC] → [ABC])/.test(P[3]), P[3].slice(0, 200));
    ok('네 번째 집(이름 없음) → 덮어쓰지 않고 3채까지 안내', /3채\(A·B·C\)까지만/.test(P[4]) && /받은 집\(A·B·C\)은 그대로/.test(P[4]), P[4]);
    ok("'A집 지금 시세는 16억' → A 시세만 고쳤다고 말하고 다시 계산", /A집 지금 시세를 16억 원으로 고쳤어요/.test(P[5]) && /다른 집 조건은 그대로/.test(P[5]), P[5].slice(0, 200));
    const st = G.houseIn('D집 2021년 4월 4억에 샀고 지금 5억', R.ctx, { sc: 'multi_order', a: { mlist: [] } }, null, TD);
    ok("'D집' → 3채까지 안내(받지 않음)", st && st.ask && !st.st, st); }
  { /* 고치기 이름을 붙이지 않은 새 집은 빈 이름으로(A를 덮어쓰지 않음) */
    const last = { sc: 'multi_order', a: { _decl: 3, mlist: [{ name: 'A', acq: '2015-06-01', acqp: 60000, price: 150000, live: 0, rm: 0 }] } };
    const h = G.houseIn('2019년 5월 9억에 샀고 지금 11억, 산 적 없어요', R.ctx, last, null, TD);
    ok('이름 없는 두 번째 집 → B(빈 이름), A 그대로', h.house.name === 'B' && h.st.a.mlist.length === 2 && h.st.a.mlist[0].price === 150000, h.st.a.mlist); }

  console.log('10:50Z 이전 질문 주제 전환');
  { const r = await R.converse(['두 채 중 뭐부터 팔아?', 'A집 2015년 6월 6억에 사서 지금 15억, 산 적 없어요', '잠실엘스 시세 알려줘'], E);
    ok("묻는 중 새 질문('잠실엘스 시세') → 집 문장으로 받지 않음", r.routes[r.routes.length - 1] !== 'house_in', r.routes); }

  /* 기존 20개 상황 채점 그대로 */
  const J = require('./assistant-eval/journey.js'), s = J.summary(await J.runAll());
  ok('비서톡 20개 상황 모두 통과', s.pass === s.n && s.turnPass === s.turns, s);
  console.log(fail ? `asst-house-in-test: FAIL ${fail}` : 'asst-house-in-test: all ok');
  process.exitCode = fail ? 1 : 0;
})().catch(e => { console.error(e); process.exitCode = 1; });
