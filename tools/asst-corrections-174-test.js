/* 상담 중 조건 정정·이어 묻기 회귀 시험(engine #174 — ChatGPT 독립 시험 PR #242 의 4개 여정 + 보강)
   실행: node tools/asst-corrections-174-test.js   (바깥 호출 없음, 비용 0원 — tools/assistant-eval/run.js 와 같은 대화 경로)
   ① B 매수: '8억은 집값이고 현금은 3억' 정정 → 현금 3억으로 다시 계산(현금 8억·최대 13억 3,700만 원 금지), 집값 − 현금 5억을 대출로 쓰지 않기
   ② A 청약: 혼인신고 전 → 예비신혼부부·모집공고 확인으로 이어서
   ③ C 재개발: 권리산정 기준일 모름 → 같은 구역 얘기, '공식 자료 어디서' → 고시 경로(앞 답과 다른 내용)
   ④ D 은퇴: 계속 살고 싶음 → 주택연금·거주 전제, 나이·공시가격 전 자격 단정 금지
   ⑤ B8 남겨 둘 돈·B9 기존 신용대출(ChatGPT 26건 검증 engine PR #243): 쓸 돈 2억 5,000만 원으로 다시 계산, 대출 잔액은 한도에 넣기 전이라고 밝힘
   ⑥ 금액 칸 섞임: 연 소득을 묻는 중 '현금 3억'·'집값 9억'을 소득으로, '7천'만 답했는데 현금까지 7천으로 덮어쓰지 않음
   공통: 마지막 답이 '아직 제가 바로 계산하지 못해요' 공통 안내로 돌아가지 않음 */
'use strict';
const R = require('./assistant-eval/run.js');
let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('  ✗ ' + m); } else console.log('  ✓ ' + m); };
const seg = (r, i) => r.text.slice(r.per[i].start, r.per[i + 1] ? r.per[i + 1].start : r.text.length);
const MISS = '아직 제가 바로 계산하지 못해요';
(async () => {
  { const r = await R.converse(['집을 매수하고 싶은데 예산 8억이야', '8억은 집값이고 현금은 3억이야', '필요한 돈을 다시 알려줘'], R.envOf(), null);
    const b1 = seg(r, 1), b2 = seg(r, 2);
    console.log('B 매수 — 집값·현금 정정');
    ok(!/13억 3,700만/.test(b1) && !/가진 돈 8억/.test(b1), '정정 뒤 현금 8억 계산(최대 13억 3,700만 원)이 남지 않음');
    ok(/8억 원 집이면 내 돈 [\d억 ,만원]+이 필요해요 — 가진 돈 3억 원이면/.test(b1), '8억 집에 필요한 내 돈을 가진 돈 3억과 비교');
    ok(/모두 빌릴 수 있다는 뜻은 아니에요/.test(b1) && !/대출[^·]{0,6}5억 원/.test(b1), '집값 − 현금 5억을 대출 가능액으로 쓰지 않음');
    ok(!b2.includes(MISS) && !/잠시 두고/.test(b2) && /가진 돈 3억 원/.test(b2), "'다시 알려줘'는 같은 조건으로 다시 보여 줌");
    ok(r.routes.every(x => x === 'budget'), '세 발화 모두 같은 예산 상담 경로');
  }
  { const r = await R.converse(['현금 3억 연봉 7천이야 얼마짜리 집 살 수 있어?', '8억짜리 집이면?', '서울 송파구'], R.envOf(), null);
    const b1 = seg(r, 1), b2 = seg(r, 2);
    console.log('B2 매수 — 예산 뒤 살 집 값');
    ok(/8억 원 집이면 내 돈 .*모자라요/.test(b1) && !/잠시 두고/.test(b1), "'8억짜리 집이면?'은 같은 예산 상담에서 필요한 돈 계산");
    ok(/8억 원 집이면/.test(b2) && /담보 비율 40%/.test(b2), '지역을 넣으면 같은 8억 집을 규제지역 기준으로 다시 계산');
  }
  { const r = await R.converse(['신혼부부 특별공급 조건 알려줘', '아직 혼인신고 전이야', '그럼 무엇부터 확인해?'], R.envOf(), null);
    const a1 = seg(r, 1), a2 = seg(r, 2);
    console.log('A 청약 — 혼인신고 전');
    ok(/예비신혼부부/.test(a1) && /모집공고/.test(a1) && !a1.includes(MISS), '혼인신고 전 → 예비신혼부부·모집공고 확인');
    ok(/예비신혼부부/.test(a2) && /청약홈/.test(a2) && !a2.includes(MISS), "'무엇부터 확인해?' → 예비신혼부부 기준 확인 순서");
    ok(!/두 사람와/.test(a2), '조사(과/와) 맞춤');
  }
  { const r = await R.converse(['재개발 구역 빌라 매수 전에 뭘 확인해?', '권리산정 기준일을 아직 몰라', '그러면 공식 자료 어디서 봐?'], R.envOf(), null);
    const c1 = seg(r, 1), c2 = seg(r, 2);
    console.log('C 재개발 — 기준일 모름·공식 자료');
    ok(/권리산정 기준일/.test(c1) && /현금청산/.test(c1) && !c1.includes(MISS), "'기준일 몰라'를 가격 질문 건너뛰기로 읽지 않고 기준일 얘기로");
    ok(/고시/.test(c2) && /토지이음/.test(c2) && !c2.includes(MISS), "'공식 자료 어디서' → 지정 고시·토지이음 경로");
    const h1 = (/권리산정 기준일[^.]*?요/.exec(c1.replace(/^.*?답할게요\.\s*/s, '')) || [''])[0], h2 = (/권리산정 기준일[^.]*?요/.exec(c2) || [''])[0];
    ok(h1 && h2 && h1 !== h2, '두 답이 같은 카드를 되풀이하지 않음');
  }
  { const r = await R.converse(['은퇴 후 집을 줄이고 싶어', '집을 팔지 않고 계속 살고 싶어', '그러면 어떤 방법이 있어?'], R.envOf(), null);
    const d1 = seg(r, 1), d2 = seg(r, 2);
    console.log('D 은퇴 — 계속 거주');
    ok(/주택연금/.test(d1) && /계속 살/.test(d1) && /단정할 수 없어요/.test(d1) && !d1.includes(MISS), '계속 거주 전제 방법 + 나이·공시가격 전 단정 안 함');
    ok(/주택연금|거주/.test(d2) && !d2.includes(MISS) && d2.slice(0, 40) !== d1.slice(0, 40), "'어떤 방법?' → 확인 순서(앞 답 되풀이 아님)");
  }
  { const r = await R.converse(['집을 매수하고 싶은데 예산 8억이야', '현금 3억 중 5천만 원은 남겨둘 거야', '그 조건으로 다시 계산해줘'], R.envOf(), null);
    const b1 = seg(r, 1), b2 = seg(r, 2);
    console.log('B8 매수 — 남겨 둘 돈');
    ok(/쓸 돈 2억 5,000만 원/.test(b1) && !b1.includes(MISS) && !/잠시 두고/.test(b1), '현금 3억 중 5천 남김 → 쓸 돈 2억 5,000만 원');
    ok(/쓸 돈 2억 5,000만 원\(현금 3억 원 중 5,000만 원 남김\)이면/.test(b2) && !/가진 돈 3억 원이면/.test(b2), '다시 계산도 2억 5,000만 원 기준(3억 전부 아님)');
    ok(r.routes.every(x => x === 'budget'), '세 발화 모두 같은 예산 상담 경로');
  }
  { const r = await R.converse(['집을 매수하고 싶은데 예산 8억이야', '현금 3억이고 기존 신용대출이 5천만 원 있어', '그 조건으로 다시 계산해줘'], R.envOf(), null);
    const b1 = seg(r, 1), b2 = seg(r, 2);
    console.log('B9 매수 — 기존 신용대출');
    ok(/기존 대출 5,000만 원/.test(b1) && !b1.includes(MISS), '기존 대출 5,000만 원을 알아들음');
    ok(/기존 대출 반영 전/.test(b2) && /아직 한도에 넣지 않았어요/.test(b2) && /1년 원리금/.test(b2), '한도에 넣기 전이라고 밝히고 1년 원리금을 물음(확정 한도처럼 보이지 않게)');
    ok(!/연 소득 3억/.test(b2) && /연 소득/.test(b2), '현금 3억을 연 소득으로 넣지 않음');
  }
  { const G = require('../assets/guide-core.js');
    console.log('금액 칸 섞임');
    const s1 = await R.converse(['집을 매수하고 싶은데 예산 8억이야', '7천'], R.envOf(), null);
    ok(/가진 돈 8억 원이면 최대 11억 6,900만 원/.test(seg(s1, 1)) && !/가진 돈 7,000만 원|집값 7,000만 원/.test(seg(s1, 1)), "연 소득 질문에 '7천' → 현금 8억 그대로·소득 7천으로 계산(집값·현금으로 되묻지 않음)");
    const s2 = await R.converse(['집을 매수하고 싶은데 예산 8억이야', '집값 9억이고 현금은 4억이야'], R.envOf(), null);
    ok(/9억 원 집이면/.test(seg(s2, 1)) && !/연 소득 9억/.test(s2.text), "'집값 9억이고 현금은 4억' → 9억은 살 집 값(연 소득 아님)");
    const x = G.extract('현금 3억 중 5천만 원은 남겨둘 거야', {}), y = G.extract('현금 3억이고 기존 신용대출이 5천만 원 있어', {});
    ok(x.money.cash === 30000 && x.money.keep === 5000 && y.money.cash === 30000 && y.money.dbal === 5000, '문장 풀이: 현금·남겨 둘 돈·대출 잔액 구분');
  }
  /* ⑦ ChatGPT 금액 정정 5건(engine PR #245): 전부 남기기·1년 원리금·전세→매매 */
  { const G = require('../assets/guide-core.js');
    console.log('금액 정정 — 전부 남기기·1년 원리금(PR #245)');
    const z = G.extract('연 소득 7천만 원이고 기존 대출 1년 원리금은 600만 원이야', {});
    ok(z.money.income === 7000 && z.money.debt === 600 && z.money.price == null, "문장 풀이: '1년 원리금은 600만 원' = 1년 갚는 돈(집값 아님)");
    ok(G.extract('남겨 둘 돈은 3억이야', {}).money.keep === 30000, "'남겨 둘 돈은 3억' = 남겨 둘 돈(금액이 뒤에 와도)");
    const k = await R.converse(['집을 매수하고 싶은데 예산 8억이야', '현금 3억 중 5천만 원은 남겨둘 거야', '남겨 둘 돈은 3억이야', '그 조건으로 다시 계산해줘'], R.envOf(), null);
    ok([2, 3].every(i => /쓸 돈 0원/.test(seg(k, i)) && !/최대 집값|8억 6,000만/.test(seg(k, i))), '현금 전부 남기면 쓸 돈 0원·최대 집값 안 보여 줌');
    const p = await R.converse(['집을 매수하고 싶은데 예산 8억이야', '현금 3억이고 기존 신용대출이 5천만 원 있어', '연 소득 7천만 원이고 기존 대출 1년 원리금은 600만 원이야'], R.envOf(), null);
    const p2 = seg(p, 2);
    ok(!/집값 600만 원|600만 원 집/.test(p2) && /최대 6억 1,300만 원/.test(p2) && !/반영 전/.test(p2), '예산 상담: 원리금 600만 원을 DSR에 넣어 최대 집값이 줄어듦(8억 6,000만 → 6억 1,300만 원)');
    const q = await R.converse(['전세에서 매매로 갈아타고 싶어', '현금 3억이고 기존 신용대출이 5천만 원 있어', '연 소득 7천만 원이고 기존 대출 1년 원리금은 600만 원이야', '보증금은 4억이야'], R.envOf(), null);
    ok(q.routes.every(x => x === 'rent_to_buy') && !/잠시 두고/.test(q.text), "'전세에서 매매로' = 전세 살다 집 사기 상담, 형편만 알려 줘도 다른 상담으로 안 넘어감");
    ok(!/600만 원 집|집값 600만 원|3억 원 집이면/.test(q.text) && /현금 3억 원 · 기존 대출 5,000만 원 기준/.test(seg(q, 1)), '현금·원리금을 집값으로 읽지 않고 받아 둠');
    ok(/다른 대출 원리금 600만 원\/년/.test(seg(q, 3)) && /보증금 4억 원 \+ 모은 돈 3억 원/.test(seg(q, 3)), '마지막 답에 보증금+현금·다른 대출 원리금 반영');
  }
  console.log(fail ? `실패 ${fail}건` : '모두 통과');
  process.exitCode = fail ? 1 : 0;
})().catch(e => { console.error(e); process.exitCode = 1; });
