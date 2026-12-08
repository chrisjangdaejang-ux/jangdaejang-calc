/* 상담 중 조건 정정·이어 묻기 회귀 시험(engine #174 — ChatGPT 독립 시험 PR #242 의 4개 여정 + 보강)
   실행: node tools/asst-corrections-174-test.js   (바깥 호출 없음, 비용 0원 — tools/assistant-eval/run.js 와 같은 대화 경로)
   ① B 매수: '8억은 집값이고 현금은 3억' 정정 → 현금 3억으로 다시 계산(현금 8억·최대 13억 3,700만 원 금지), 집값 − 현금 5억을 대출로 쓰지 않기
   ② A 청약: 혼인신고 전 → 예비신혼부부·모집공고 확인으로 이어서
   ③ C 재개발: 권리산정 기준일 모름 → 같은 구역 얘기, '공식 자료 어디서' → 고시 경로(앞 답과 다른 내용)
   ④ D 은퇴: 계속 살고 싶음 → 주택연금·거주 전제, 나이·공시가격 전 자격 단정 금지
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
  console.log(fail ? `실패 ${fail}건` : '모두 통과');
  process.exitCode = fail ? 1 : 0;
})().catch(e => { console.error(e); process.exitCode = 1; });
