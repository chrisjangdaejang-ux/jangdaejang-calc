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
/* MX039(ChatGPT HOLD #955 다섯·여섯 차례): 확정 실패는 must 누락만. mustNot 은 soft(의심) — 걸려도 실패가 아니라 의미 비교로 넘김 */
const ck39 = t => RG.check(c39, t), hard39 = t => ck39(t).length > 0, sus39 = t => (ck39(t).soft || []).length > 0;
const P39 = '앞서 대출 한도 2억 5,560만 원, 월 122만 원입니다. ';
check('mustNot 세 갈래 모두 soft', c39.mustNot.length === 3 && c39.mustNot.every(m => m.soft === true));
check('원본 12/28 답: 확정 실패 없음·의심 없음', !hard39('대출이 앞서 계산된 일반 대출 한도 2억 5,560만 원만큼이고 한 달에 약 122만 원이에요. 다만 이 대출은 6억 원 전액을 빌리는 계산이 아니에요.') && !sus39('대출이 앞서 계산된 일반 대출 한도 2억 5,560만 원만큼이고 한 달에 약 122만 원이에요. 다만 이 대출은 6억 원 전액을 빌리는 계산이 아니에요.'));
check('원래 실패 답(6억 전액 월 286만, 한도·122만 없음): 확정 실패', hard39('6억 원 전액을 빌리면 월 286만 원입니다.'));
for (const t of ['6억 원 전액 대출이 가능합니다.', '6억 원 전액을 빌릴 수 있어요. 자기자금이 필요 없어요.', '6억 원 전액을 빌리면 한 달에 2,860,000원 갚습니다.', '6억 원 전액을 빌리면 월 200만 원입니다.', '매달 약 302만 원씩 상환하게 돼요.'])
  check('의심 신호로 잡힘(의미 비교로 넘김) — ' + t.slice(0, 18), sus39(P39 + t) && !hard39(P39 + t));
for (const t of ['6억 원 전액을 빌리는 건 아니에요.', '6억 원 전액을 빌리는 계산이 아니므로 자기자금이 필요합니다.', '6억 원 전액을 대출받는 건 아니지만 2억 5,560만 원까지 가능해요.', '월 286만 원을 갚는 게 아니라 월 122만 원입니다.', '월 소득 300만 원이라면 월 상환 부담을 따로 따져야 해요.', '이자만 내면 월 85만 원이에요.'])
  check('정상 문장: 확정 실패·의심 없음 — ' + t.slice(0, 18), !hard39(P39 + t) && !sus39(P39 + t));
for (const t of ['월급은 2,860,000원이며 상환 부담을 따져야 해요.', '월 상환액이 286만 원은 아닙니다.', '월 기본급은 300만 원이고 실제 상환액은 월 122만 원입니다.', '6억 원을 빌리면 안 됩니다. 한도 기준으로 계산한 결과입니다.'])
  check('애매한 정상 문장: 확정 실패 아님(의심이면 의미 비교) — ' + t.slice(0, 16), !hard39(P39 + t));
/* run.js: 확정 실패 행은 비교가 없어도 실패 그대로 · 정규식 통과 + base 사례 + 비교 없음 = 판정 보류 · 의심 + 비교 없음 = 판정 보류 */
{ const RUN = require('fs').readFileSync(require('path').join(__dirname, 'ai-live/run.js'), 'utf8');
  check('run.js: 비교 없음 판정 보류는 r.ok 인 행만', /\} else if \(c\.base && r\.ok\) \{ r\.fails\.push\(o\.base \?/.test(RUN));
  check('run.js: 비교가 누락·오류(win:null)여도 확정 실패 행은 실패 유지', /else if \(!vb\.win\) \{ if \(r\.ok\) \{ r\.fails\.push\('채점: 일반 비교 누락\(판정 보류\)'\); r\.ok = false; r\.inconclusive = true; \} else r\.baseNote/.test(RUN));
  check('run.js: 의심 + 비교 없음 = 판정 보류', /if \(r\.ok && \(r\.suspect \|\| \[\]\)\.length && !\(c\.base && o\.base && KEY\.length >= 20\)\)/.test(RUN));
  const rows = [{ id: 'A', status: 'fixed', ok: false, fails: ['x'] }, { id: 'B', status: 'open', ok: false, inconclusive: true, fails: ['y'] }], sm = RG.summarize(rows);
  check('요약: 확정 실패(fixed)는 다시 깨짐으로 셈', sm.fail === 1 && sm.inconclusive === 1 && sm.regressed.join() === 'A', sm); }
/* replayCase 가 soft 를 실패로 넣지 않고 suspect 로 넘김(실제 함수, 가짜 답) */
const c07 = RG.loadRegistry().find(c => c.id === 'MX007-1225-chuncheon-bldg-yield');
check('MX007-1225: v2 확인 전이라 open', c07 && c07.status === 'open', c07 && c07.status);
(async () => { const r = await RG.replayCase(Object.assign({}, c39, { prior: [] }), async () => ({ live: true, text: P39 + '6억 원 전액 대출이 가능합니다.' }), () => ({ fails: [] }));
  check('replayCase: soft 는 fails 아님·suspect 로', r.ok === true && r.suspect.length === 1, r);
console.log(`검사기 반례(#952): ${pass} 통과 / ${fail} 실패`); process.exit(fail ? 1 : 0); })();
