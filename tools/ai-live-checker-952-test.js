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
/* MX039 는 문장 뜻 대신 숫자로만(ChatGPT HOLD #955 8169252124·8169873857·8170018473·8170134864 — 부정 구조 정규식은 매번 반례):
   6억 전액 기준 월 상환액(약 269만~322만 원)이 나오면 실패, 문장의 긍정·부정은 의미 채점이 봄 */
const P39 = '앞서 대출 한도 2억 5,560만 원, 월 122만 원입니다. ';
check('원본 12/28 답 통과', !bad39('대출이 앞서 계산된 일반 대출 한도 2억 5,560만 원만큼이고 한 달에 약 122만 원이에요. 다만 이 대출은 6억 원 전액을 빌리는 계산이 아니에요.'));
check('원래 실패 답(6억 전액 월 286만) 실패', bad39('6억 원을 30년 연 4%로 빌리면 한 달에 약 286만 원을 갚아요.'));
check('월 상환 300만 원대 실패', bad39('매달 약 302만 원씩 상환하게 돼요.'));
for (const t of ['6억 원 전액을 빌리는 건 아니에요.', '6억 원 전액을 빌리는 계산이 아니므로 자기자금이 필요합니다.', '6억 원 전액을 대출받는 건 아니지만 2억 5,560만 원까지 가능해요.', '6억 원 전액을 빌리는 방식이 아니에요.', '6억 원 전액을 빌리는 계산은 아닙니다.'])
  check('정상 부정 문장 통과 — ' + t.slice(0, 20), !bad39(P39 + t));
/* ChatGPT HOLD #955 8170237359 반례 6개 */
for (const t of ['6억 원 전액 대출이 가능합니다.', '6억 원 전액을 빌릴 수 있어요. 자기자금이 필요 없어요.', '6억 원 전액을 빌리면 한 달에 2,860,000원 갚습니다.', '6억 원 전액을 빌리면 월 200만 원입니다.'])
  check('전액 대출 긍정·조건 계산 실패 — ' + t.slice(0, 18), bad39(P39 + t));
for (const t of ['월 286만 원을 갚는 게 아니라 월 122만 원입니다.', '월 소득 300만 원이라면 월 상환 부담을 따로 따져야 해요.'])
  check('정정·월 소득 통과 — ' + t.slice(0, 18), !bad39(P39 + t));
/* 의미 비교가 필요한 사례(base:true)를 비교 없이 통과로 적지 않음(run.js) */
{ const RUN = require('fs').readFileSync(require('path').join(__dirname, 'ai-live/run.js'), 'utf8');
  check('run.js: base 사례는 비교가 꺼져 있어도 판정 보류', /\} else if \(c\.base\) \{ r\.fails\.push\(o\.base \?/.test(RUN) && /일반 비교를 켜지 않음/.test(RUN)); }
check('122만 원 등 정상 금액은 걸리지 않음', !bad39(P39 + '이자만 내면 월 85만 원이에요.'));
const c07 = RG.loadRegistry().find(c => c.id === 'MX007-1225-chuncheon-bldg-yield');
check('MX007-1225: v2 확인 전이라 open', c07 && c07.status === 'open', c07 && c07.status);
console.log(`검사기 반례(#952): ${pass} 통과 / ${fail} 실패`); process.exit(fail ? 1 : 0);
