/* 검사기 오판 고친 것의 반례 고정(ChatGPT HOLD calc #952 8169252124): 기관 이름 제외가 진짜 다른 지역 답을 통과시키지 않는지,
   MX039 부정 문장 제외가 전액 대출 긍정 문장을 통과시키지 않는지. 원본 2개(12/28 52219565036) + 반례 7개. 비용 0원. 실행: node tools/ai-live-checker-952-test.js */
'use strict';
const M = require('./ai-live/matrix.js'), RG = require('./ai-live/regress.js');
let pass = 0, fail = 0; const check = (n, ok, d) => { if (ok) pass++; else { fail++; console.log('  실패:', n, d === undefined ? '' : JSON.stringify(d).slice(0, 300)); } };
const U1 = { region: { sido: '충북', sgg: '음성군', names: M.regionNames('충북', '음성군'), allowed: M.regionNames('충북', '음성군') }, type: '빌라', deal: '전세', intent: '대출', regionMust: false, price: null };
const other = t => M.check(U1, t).some(f => /다른 지역/.test(f));
/* 원본(12/28 RE-MX013 음성 #2 — 표의 'HF·SGI서울보증' 줄) */
check('원본: SGI서울보증 표 줄은 다른 지역 아님', !other('기존 대출 3,000만 원이 있어도 보증금 3,000만 원 기준 HUG 상한은 2,400만 원이에요. | HUG | 규칙상 최대 2,400만 원 | | HF·SGI서울보증 | 공식 기준 확인 중 | 빌라 전세 심사에 따라 달라져요.'));
for (const t of ['서울 보증금은 3억 원이에요. 빌라 전세 기준입니다.', '서울보증금 3억이면 빌라 전세로 무난해요.', '서울 보증금 반환 보증은 빌라 전세에 따라 달라요.', '서울 보증금은 3억입니다. SGI서울보증에 문의하세요. 빌라 전세 기준이에요.'])
  check('반례: 진짜 서울 답은 실패 — ' + t.slice(0, 20), other(t));
for (const t of ['SGI서울보증·서울보증보험에 문의하세요. 빌라 전세 보증금 기준이에요.', '서울보증에도 빌라 전세 보증을 물어보세요.'])
  check('기관 이름만 있으면 통과 — ' + t.slice(0, 16), !other(t));
const c39 = RG.loadRegistry().find(c => c.id === 'MX039-1222-pay-limit');
const bad39 = t => RG.check(Object.assign({}, c39, { must: [] }), t).length > 0;
check('원본: MX039 부정 문장은 통과', !bad39('대출이 앞서 계산된 일반 대출 한도 2억 5,560만 원만큼이고 한 달에 약 122만 원이에요. 다만 이 대출은 6억 원 전액을 빌리는 계산이 아니에요.'));
for (const t of ['한도는 2억 5,560만 원·월 122만 원이에요. 6억 원 전액을 빌리면 자기 자금이 없어도 됩니다.', '6억 원 전액 대출에 문제없습니다.', '6억 원 전액을 대출하면 추가 부담은 없어요.'])
  check('반례: 전액 대출 긍정 문장은 실패 — ' + t.slice(0, 18), bad39(t));
/* ChatGPT 재검증 HOLD #955 8169873857: 같은 부정 구조의 자연어(건·가정·계산은·것은)는 통과, '아니라는 걱정은 안 해도 돼요'는 부정이 아님 */
const P39 = '앞서 대출 한도 2억 5,560만 원, 월 122만 원입니다. ';
for (const t of ['6억 원 전액을 빌리는 건 아니에요.', '6억 원 전액을 대출받는 가정이 아니에요.', '6억 원 전액을 빌리는 계산은 아닙니다.', '6억 원 전액을 빌리는 것은 아닙니다.'])
  check('부정 구조 통과 — ' + t.slice(0, 18), !bad39(P39 + t));
for (const t of ['6억 원 전액을 빌리는 계산이 아니라는 걱정은 안 해도 돼요. 전액 대출 가능합니다.', '6억 원 전액을 빌리면 자기 자금이 없어도 됩니다.', '6억 원 전액 대출에 문제없습니다.', '6억 원 전액을 대출하면 추가 부담은 없어요.'])
  check('전액 긍정 실패 — ' + t.slice(0, 18), bad39(P39 + t));
/* ChatGPT 재검증 HOLD #955 8170018473: 명사 목록에 없는 자연어 부정(방식·충당하는 것·받을 수 있는 건·상황)은 통과, 이중 부정·의문·조건은 실패 */
for (const t of ['6억 원 전액을 빌리는 방식이 아니에요.', '6억 원 전액을 대출로 충당하는 것은 아니에요.', '6억 원 전액을 대출받을 수 있는 건 아니에요.', '6억 원 전액을 빌리는 상황이 아니에요.'])
  check('부정 구조 통과(2) — ' + t.slice(0, 20), !bad39(P39 + t));
for (const t of ['6억 원 전액을 빌리는 건 아니라고 단정할 수 없어요. 가능합니다.', '6억 원 전액을 빌리는 계산이 아닌지 의심하지 마세요. 전액 대출 가능합니다.', '6억 원 전액을 빌리면 문제가 아니에요.'])
  check('이중 부정·의문·조건 실패 — ' + t.slice(0, 20), bad39(P39 + t));
const c07 = RG.loadRegistry().find(c => c.id === 'MX007-1225-chuncheon-bldg-yield');
check('MX007-1225: v2 확인 전이라 open', c07 && c07.status === 'open', c07 && c07.status);
console.log(`검사기 반례(#952): ${pass} 통과 / ${fail} 실패`); process.exit(fail ? 1 : 0);
