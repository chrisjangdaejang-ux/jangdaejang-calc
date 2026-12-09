/* 비서톡 연속 상담(engine #239) 시험 — 실행: node tools/asst-topics-test.js </dev/null
   ① 20개 상황·60 발화 채점(tools/assistant-eval/journey.js, 기준은 journeys-239.json에 고정): 통과 상황 수가 기준선(19) 아래로 내려가면 FAIL
   ② 이어지는 상담 주제 카드(assets/asst-topics.js) 단위: 가리키는 말 풀기·대상 바꾸기·조건 이어 받기·숫자(사용자 값·법령 기준만)
   ③ 같이 고친 공용 계산: '월세 1억에 150' = 보증금 1억·월 150만(전환율 1200% 오류), 증여 받는 사람 여럿이면 한 명 몫으로 따로 계산
   ④ 실제 AI 요청 구성(서버 호출 없음): 앞선 사용자 조건·시작 카드가 최근 대화 6줄 안에 남는지, 서버 지시문 규칙 17~20 */
'use strict';
const path = require('path'), fs = require('fs');
const A = require('../assets/asst-topics.js'), G = require('../assets/guide-core.js'), T = require('../tax/tax-engine.js');
let ok = 0, bad = 0;
const check = (name, cond, got) => { if (cond) ok++; else { bad++; console.log('  실패: ' + name + (got !== undefined ? ' — ' + JSON.stringify(got).slice(0, 300) : '')); } };

(async () => {
  /* ② 단위 */
  const BANPO = { who: 'bot', am: { kind: 'hot', head: '디에이치 반포124 일반분양가 3.3㎡당 9,768만 원…전용 84㎡ 33억 원대', short: '반포124 분양가' } };
  const s0 = A.subjOf(BANPO.am.head);
  check('카드 대상: 디에이치 반포124 · 분양 · 33억 · 84㎡', s0 && s0.name === '디에이치 반포124' && s0.kind === 'bun' && s0.price === 330000 && s0.band === '84㎡', s0);
  const rw = A.rewrite('그거 언제야?', [BANPO]);
  check("'그거' → 카드 대상", rw && /디에이치 반포124/.test(rw.t), rw);
  const sw = A.rewrite('아니 잠실엘스 말한 거야', [BANPO]);
  check("'아니 ○○ 말한 거야' → 대상 바꾸기", sw && sw.sw === 1 && sw.t === '잠실엘스', sw);
  check('가리키는 말이 없으면 그대로', A.rewrite('은마 시세 알려줘', [BANPO]) === null);
  const b1 = A.answer('디에이치 반포124 나도 청약 가능해?', null, { log: [BANPO] });
  check('분양 카드 + 청약 → 되묻기(이유 줄)', b1 && b1.topic === 'bun' && b1.ask && /이걸 여쭤보는 이유/.test(b1.ask.why), b1 && b1.topic);
  const b2 = A.answer('무주택이고 현금 20억 있어', b1.pend, { log: [BANPO] });
  check('현금 20억 → 모자라는 돈 13억(카드 33억 − 현금)', b2 && /13억/.test(b2.card.head) && !b2.ask, b2 && b2.card);
  const b3 = A.answer('왜 같은 질문 또 해?', b2.pend, { log: [BANPO] });
  check("'왜 또 물어' → 사과 + 기억한 조건(현금 20억)", b3 && /죄송/.test(b3.say) && /20억/.test(b3.card.head), b3 && b3.card);
  const y1 = A.answer('월세 300 받을 상가 8억이면?', null, {});
  check('상가 수익률 4.5%·연 3,600만', y1 && /4\.5%/.test(y1.card.head) && /3,600만/.test(y1.card.head), y1 && y1.card.head);
  const y2 = A.answer('공실 두 달 가정', y1.pend, {});
  check('공실 두 달 → 3,000만·3.75%(앞 조건 이어 받기)', y2 && /3,000만/.test(y2.card.head) && /3\.75%/.test(y2.card.head), y2 && y2.card.head);
  const y3 = A.answer('대출 4억이면?', y2.pend, {});
  check('대출 4억 → 내 돈 4억 기준(8억·300만·공실 유지)', y3 && /내 돈 4억/.test(y3.card.head) && y3.pend.s.price === 80000 && y3.pend.s.vac === 2, y3 && y3.card.head);
  const bd = A.answer('대지 100평, 월세 1500 가정', A.answer('50억 건물 비싼가?', null, {}).pend, {});
  check('건물: 대지 평당 5,000만(건물값 포함 단순)·수익률 3.6%', bd && bd.card.nums.some(n => n.v === '5,000만 원') && /3\.6%/.test(bd.card.head) && /순수 땅값이 아니에요/.test(bd.card.ex), bd && bd.card);
  const r1 = A.answer('은퇴했어요. 국민연금 월 150만 원으로 생활비가 부족한데 집을 줄여서 이사하는 게 나을까요?', null, {});
  check('연금 월 150만은 필요한 생활비가 아님 → 생활비를 되물음', r1 && r1.ask && !r1.pend.s.need, r1 && r1.pend);
  const lr = A.answer('월 500만 필요', A.answer('30억 집으로 은퇴 준비', null, {}).pend, {});
  check('은퇴: 월 500만 → 연 6,000만 · 주택연금 공시가격 12억 기준', lr && /6,000만/.test(lr.card.head) && /공시가격 12억/.test(lr.card.ex), lr && lr.card);
  const tr = A.answer('오늘 거래 없는 거야?', null, { dataAt: '2026-12-04' });
  check('실거래 0건 ≠ 거래 없음, 신고 기한 30일', tr && /30일/.test(tr.card.ex) && /거래 없음/.test(tr.card.head), tr && tr.card);
  const lnd = A.answer('이 땅에 건물 지을 수 있어?', null, {});
  check('땅 건축 → 지번 되묻기 + 토지이음', lnd && lnd.ask && lnd.links.some(l => /eum\.go\.kr/.test(l.href)), lnd && lnd.links);
  check('카페 = 휴게음식점 300㎡ 기준', /300㎡/.test((A.answer('카페 하려는데?', lnd.pend, {}) || { card: {} }).card.ex || ''));
  check('처음 말인데 길잡이 계산 고민이 뚜렷하면(5점 이상) 재개발·은퇴는 가로채지 않음', A.answer('은퇴 준비', null, { ruleScore: 6 }) === null);
  /* 단지 전세(공개 전월세 자료 스냅샷) */
  const RF = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/rent-danji.json'), 'utf8')), AC = require('../assets/asst-card.js');
  const dj = await A.danjiRent('잠실엘스 전세는?', [{ who: 'bot', card: { head: '잠실엘스' }, dj: { apt: '잠실엘스', code: '11710', dong: '잠실동' } }], { loadRent: async c => RF[c], jeonse: AC.jeonse });
  check('잠실엘스 84㎡대 전세 13억 5,000만(2026년 11월)·전세가율 42.1%', dj && /13억 5,000만/.test(dj.card.head) && dj.card.nums.some(n => n.v === '42.1%'), dj && dj.card);

  /* ③ 공용 계산 */
  const ex = G.extract('전세 5억 월세 1억에 150 비교', {});
  check("'월세 1억에 150' = 월세 보증금 1억·월세 150만", ex.money.dep === 50000 && ex.money.wdep === 10000 && ex.money.wrent === 150, ex.money);
  check("'보증금 1억에 월세 150'은 그대로", G.extract('보증금 1억에 월세 150', {}).money.wrent === 150);
  const a2 = G.apply({ id: 'gift_when', ask: ['rel', 'value'] }, G.extract('자녀 둘에게 집 넘기려면?', {}), {}).a;
  check('증여: 자녀 둘 → 받는 사람 2명', a2.gn === 2, a2);
  const g1 = T.giftTax({ value: 10e8, debt: 0, rel: 'child', prior: 0, filed: true });
  check('증여세: 10억(성년 자녀 한 명 몫) = 2억 1,825만 원', g1.tax === 218250000, g1.tax);
  check('알아들은 조건 한 줄', G.heard('현금 3억으로 서울 집 살까', {}) === '현금 3억 원 기준으로 볼게요.', G.heard('현금 3억으로 서울 집 살까', {}));

  /* ① + ④ 20개 상황 */
  const JR = require('./assistant-eval/journey.js');
  const rows = await JR.runAll(), S = JR.summary(rows);
  check(`20개 상황 통과 ${S.pass}개(기준선 19 이상)`, S.pass >= 19, S.cause);
  check(`60 발화 통과 ${S.turnPass}개(기준선 59 이상)`, S.turnPass >= 59);
  check('실제 AI 요청: 앞선 사용자 말이 최근 대화에서 빠진 발화 0', S.llmLost === 0, S.llmLost);
  check('실제 AI 요청: 시작 카드가 빠진 발화 0', S.llmCard === 0, S.llmCard);
  check('서버 지시문 규칙 17~20(대상 전환·조건 재사용·자료 없음·다음 행동) 모두 있음', S.sys.every(x => x.ok), S.sys);
  const numBad = rows.flatMap(r => r.turns.flatMap(t => t.fails.filter(f => f.cause === '숫자 불일치').map(f => r.id + ':' + f.why)));
  check('숫자 불일치 0건', !numBad.length, numBad);

  console.log(`비서톡 연속 상담 시험: 통과 ${ok} · 실패 ${bad}`);
  process.exit(bad ? 1 : 0);
})();
