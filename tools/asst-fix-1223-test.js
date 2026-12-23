/* 12/23 운영 재시험에서 나온 오류 — 고친 것과 비슷한 변형(대표 12/22 18:17 규칙: 고칠 때마다 변형 5개 이상)
   ① 금액만 갈아타기 → 순자금 도구로 먼저 계산(운영 SWT: 말하지 않은 '기존 대출'·덧셈 틀림)
   ② AI 표 위 '정렬:' 줄과 표 맞춤(운영 ST-SHOP-rent: 표에 없는 '소득수익률 높은 순') · 순서만 바꾸고 숫자는 그대로
   ③ '주의할 점'은 끝 출처 줄·끝 질문 앞에
   실행: node tools/asst-fix-1223-test.js */
'use strict';
const AT = require('../assets/assistant-tools.js'), G = require('../assets/guide-core.js'), L = require('../assets/loan-core.js'), TX = require('../tax/tax-engine.js'), H = require('../assets/assistant-hybrid.js'), LG = require('../assets/llm-gateway.js');
let fail = 0, n = 0;
const check = (name, ok, extra) => { n++; if (!ok) { fail++; console.log('✗ ' + name, extra !== undefined ? JSON.stringify(extra).slice(0, 700) : ''); } else console.log('✓ ' + name); };
const E = { L, T: TX, G, ADJ: { isAdjusted: () => false, info: () => null }, today: '2026-12-23' };
const nums = s => (String(s).match(/\d[\d,.]*/g) || []).sort().join(' ');
(async () => {
  /* ① 갈아타기 순자금 */
  const sw = await H.fundsPre('지금 집 10억에 팔고 13억 집으로 갈아타려면 돈이 얼마나 필요해? 양도세는 3천, 대출 3억 받을 수 있어', E);
  check('SWT: 순자금 도구 · 판 10억·살 13억·양도세 3천·대출 3억 · 갚을 대출 없음', sw && sw.tool === 'switch_funds' && sw.args.sale === 100000 && sw.args.buy === 130000 && sw.args.tax === 3000 && sw.args.loan === 30000 && !sw.args.debt, sw && sw.args);
  check('SWT: 부족액 = 도구 계산(10억 − 3천 − 중개보수 + 3억 − 13억 − 취득세 − 중개보수) · 계산표 있음', sw && sw.r.value.gap < 0 && sw.r.value.gap === Math.round(100000 - 3000 - sw.r.value.sellFee + 30000 - (130000 + sw.args.buy_tax + sw.r.value.buyFee)) && sw.r.value.calcView && sw.r.value.calcView.result.label === '부족', sw && sw.r.value);
  check('SWT: 가정에 "지금 집 대출 0원" 적음', sw && sw.r.assume.some(a => /지금 집 대출/.test(a)), sw && sw.r.assume);
  const v2 = await H.fundsPre('8억에 팔고 11억 아파트로 갈아타려는데 남은 대출 2억이고 현금 1억 있어요', E);
  check('변형: 남은 대출 2억·현금 1억 · 대출·양도세 말 안 함 → 0원 + 가정', v2 && v2.args.debt === 20000 && v2.args.cash === 10000 && v2.args.loan === 0 && v2.args.tax === 0 && v2.r.assume.some(a => /양도세/.test(a)) && v2.r.assume.some(a => /새 대출/.test(a)), v2 && [v2.args, v2.r.assume]);
  const v3 = await H.fundsPre('20억에 팔고 25억 집 사요, 양도세 5천 취득세 8천 대출 4억', E);
  check('변형: 말한 취득세 8천 그대로', v3 && v3.args.buy_tax === 8000 && v3.args.tax === 5000 && v3.args.loan === 40000, v3 && v3.args);
  check('변형: 단지 이름 갈아타기·금액 하나·갈아타기 아닌 말은 붙이지 않음', !(await H.fundsPre('잠실엘스 팔고 헬리오시티로 갈아타고 싶어', E)) && !(await H.fundsPre('13억 집 사려는데 대출 얼마 나와?', E)) && !(await H.fundsPre('10억 아파트 취득세 얼마야', E)));
  const v5 = await H.fundsPre('부산 집 5억 팔아서 서울 9억 집으로 옮기려면 대출 5억 받으면 모자라?', E);
  check('변형: "팔아서 … 옮기려면" 말투', v5 && v5.args.sale === 50000 && v5.args.buy === 90000 && v5.args.loan === 50000, v5 && v5.args);
  /* ④ 양도세 산 기간만 모를 때 — 두 경우로 계산(운영 TF1: need 로 끝나 세액 없음) */
  const ta = { acq: '2019', acqp: 70000, salep: 130000, hh: 1, code: '11440', sale_date: '2026-12-23' };
  const r0 = await AT.run({ id: 'c', tool: 'transfer_tax', args: ta }, E), rc = await H.rsCases(AT, ta, E);
  const ra = await AT.run({ id: 'c', tool: 'transfer_tax', args: Object.assign({}, ta, { live: 'none' }) }, E), rb = await AT.run({ id: 'c', tool: 'transfer_tax', args: Object.assign({}, ta, { live: 'acq' }) }, E);
  check('TF1: 원래 도구는 need rs', !r0.ok && r0.need.join() === 'rs');
  check('TF1: 두 경우 세액 = 도구 값 그대로(안 살았음·계속 삶) · 계산표 = 안 살았음 · 묻기', rc && rc.ok && rc.value.cases[0].total === ra.value.total && rc.value.cases[1].total === rb.value.total && rc.value.calcView.result.value === AT.won(ra.value.total) && rc.ask.key === 'rs' && /두 경우/.test(rc.basis[0]), rc && rc.value.cases);
  for (const v of [{ acq: '2015-03', acqp: 50000, salep: 110000, hh: 1, code: '11680' }, { acq: '2020', acqp: 90000, salep: 150000, hh: 2, code: '11650' }, { acq: '2012', acqp: 30000, salep: 60000, hh: 1, code: '26350' }]) {
    const x0 = await AT.run({ id: 'c', tool: 'transfer_tax', args: Object.assign({ sale_date: '2026-12-23' }, v) }, E), x = await H.rsCases(AT, Object.assign({ sale_date: '2026-12-23' }, v), E);
    check(`변형: ${v.acq} ${v.acqp}→${v.salep} ${v.hh}채 — need rs 면 두 경우, 아니면 원래 결과 그대로 둠`, x0.ok ? true : (x0.need || []).join() !== 'rs' || (x && x.value.cases.length === 2 && x.value.cases.every(c => c.total >= 0)), [x0.ok, x0.need, x && x.value.cases]);
  }
  check('연결: 도구 부를 때 need rs 만이면 rsCases(코드 위치)', /res\.need\[0\] === 'rs'\) res = \(await rsCases\(T, g\.args, E\)\) \|\| res/.test(require('fs').readFileSync(require('path').join(__dirname, '..', 'assets', 'assistant-hybrid.js'), 'utf8')));
  /* ② 정렬 */
  const shop = '결론.\n\n**상가 유형별 참고 임대료**\n\n정렬: 소득수익률 높은 순\n\n| 상가 유형·상권 | ㎡당 월 임대료 | 전용 66㎡ 예시 월세 | 공실률 |\n|---|---:|---:|---:|\n| 부산 집합상가 | 2만 8,800원 | 약 190만 원 | 10.8% |\n| 부산 오피스 | 9,500원 | 약 63만 원 | 11.8% |\n| 해운대 소규모상가 | 4만 1,900원 | 약 277만 원 | 4.1% |';
  const s1 = LG.sortFix(shop);
  check('ST-SHOP: 표에 없는 기준 → "정렬: 자료 순서" · 표 줄·숫자 그대로', /정렬: 자료 순서/.test(s1) && s1.split('정렬')[1].split('\n').slice(2).join('\n') === shop.split('정렬')[1].split('\n').slice(2).join('\n'));
  const t2 = '정렬: 월 임대료 높은 순\n| 유형 | ㎡당 월 임대료 | 공실률 |\n|---|---|---|\n| A | 2만 8,800원 | 1% |\n| B | 9,500원 | 2% |\n| C | 4만 1,900원 | 3% |', s2 = LG.sortFix(t2);
  check('변형: 기준 칸이 있으면 그 칸 높은 순으로 줄만 옮김(C·A·B) · 숫자 모음 같음', /\| C .*\n\| A .*\n\| B /.test(s2) && nums(s2) === nums(t2), s2);
  const t3 = '정렬: 최근 계약일 순\n| 단지 | 계약일 | 가격 |\n|---|---|---|\n| A | 2026.3.2 | 13억 2,000만 원 |\n| B | 2026.11.20 | 12억 |\n| C | 2025년 12월 1일 | 9억 |', s3 = LG.sortFix(t3);
  check('변형: "최근 계약일 순" 날짜 내림차순(B·A·C)', /\| B .*\n\| A .*\n\| C /.test(s3), s3);
  const t4 = '정렬: 최저 가점 낮은 순\n\n| 단지 | 모집공고일 | 최저 가점 |\n|---|---|---|\n| A | 2023.12.15 | 27점 |\n| B | 2024.4.19 | 28점 |\n| C | 2026.6.19 | 28점 |';
  check('변형: 이미 맞는 순서(같은 값 포함)는 그대로', LG.sortFix(t4) === t4);
  const t5 = '정렬: 가격 높은 순\n| 단지 | 실거래가 |\n|---|---|\n| A | 9억 |\n| B | 13억 5,000만 원 |\n| C | 3천만 원 |';
  check('변형: "가격" ↔ "실거래가" 칸(억·천만 읽기)', /\| B .*\n\| A .*\n\| C /.test(LG.sortFix(t5)), LG.sortFix(t5));
  const t6 = '정렬: 가격 높은 순\n| 순위 | 단지 | 가격 |\n|---|---|---|\n| 1 | A | 9억 |\n| 2 | B | 13억 |';
  check('변형: 순위 칸이 있는 표·"가나다순"·정렬 줄 없는 표는 건드리지 않음', LG.sortFix(t6) === t6 && LG.sortFix(t6.replace('가격 높은 순', '가나다순')) === t6.replace('가격 높은 순', '가나다순') && LG.sortFix(t5.replace(/^정렬.*\n/, '')) === t5.replace(/^정렬.*\n/, ''));
  check('변형: 거래량 많은 순 ↔ "거래 건수" 칸', /\| 을 .*\n\| 갑 /.test(LG.sortFix('정렬: 거래량 많은 순\n| 동 | 거래 건수 |\n|---|---|\n| 갑 | 12건 |\n| 을 | 40건 |')));
  /* 운영 12/23 #549 재시험: 줄 없는 표 머리 줄이 글자로 보임(BS) · '최근 거래 총액 높은 순'을 '최근 ○○ 순'(날짜)으로 읽어 '자료 순서'로 바꿈(RANK) */
  const eb = '3곳이에요.\n\n**접수 중인 단지**\n\n| 단지 | 주택형 | 발표 |\n\n|---|---|---|\n\n분양가는 최고 금액이에요.', ed = LG.dropEmptyTables(eb);
  check('줄 없는 표(빈 줄로 끊긴 머리 줄·구분 줄)는 뺌 · 나머지 글 그대로', !/\|/.test(ed) && /접수 중인 단지/.test(ed) && /분양가는 최고 금액/.test(ed), ed);
  check('변형: 정렬 줄 + 머리 줄 + 구분 줄만 → 셋 다 뺌', !/정렬|\|/.test(LG.dropEmptyTables('**표**\n\n정렬: 접수 빠른 순\n\n| 단지 | 발표 |\n|---|---|\n\n끝')));
  check('변형: 정상 표·외톨이 구분 줄', LG.dropEmptyTables(t5) === t5 && !/---/.test(LG.dropEmptyTables('가\n\n|---|---|\n\n나')));
  const rk = '정렬: 최근 거래 총액 높은 순\n| 단지 | 최근 거래가(총액) |\n|---|---|\n| B | 17억 |\n| A | 26억 |';
  check("'최근 거래 총액 높은 순' = 총액 높은 순(날짜 순 아님) · 칸 찾아 줄 정렬", /정렬: 최근 거래 총액 높은 순/.test(LG.sortFix(rk)) && /\| A .*\n\| B /.test(LG.sortFix(rk)), LG.sortFix(rk));
  /* ③ 주의할 점 자리 */
  const long = '해운대구 상가 임대료는 상권에 따라 차이가 커요. 집합상가 66㎡ 예시는 약 190만~252만 원이에요. 이는 상권 평균을 면적에 적용한 예시라 개별 호실의 실제 임대료와는 다를 수 있어요.\n\n' + '**실제 임대료를 볼 때**\n\n- ' + '관리비·권리금·부가세 포함 여부를 확인하세요. '.repeat(30) + '\n\n출처·기준일: 한국부동산원 상업용부동산 임대동향조사, 2026년 3분기 기준.\n\n어느 동네나 전용면적을 생각 중이세요? 더 가까운 사례를 살펴볼게요.';
  const lf = LG.leadFirst(long), pi = lf.indexOf('**주의할 점**');
  check('주의할 점: 끝 출처 줄·끝 질문 앞에', pi > 0 && pi < lf.indexOf('출처·기준일:') && pi < lf.indexOf('어느 동네나'), lf.slice(-400));
  /* 운영 12/23 수성 양도세: '가정: … 0원**으로 계산돼요.'처럼 결론(금액)이 든 가정 문장이 굵게 표시 때문에 결론으로 안 보여 뒤로 밀림 */
  const g1 = LG.leadFirst('가정: **1세대 1주택이고 2019년에 사서 7억 원으로 판다면, 양도소득세는 0원**으로 계산돼요. 양도차익은 3억 원이고, 비과세가 적용됐어요.\n\n본문');
  const g2 = LG.leadFirst('가정: 전용 85㎡ 이하예요. 취득세는 **1,980만 원**이에요.\n\n본문');
  check('가정 문장에 결론 금액(굵게 포함)이 있으면 그대로 첫 문장 · 금액 없는 가정은 결론 뒤로', /^가정: \*\*1세대/.test(g1) && /^취득세는 \*\*1,980만 원\*\*이에요\. 가정:/.test(g2), [g1.slice(0, 60), g2.slice(0, 60)]);
  console.log(`\n${n - fail}/${n} 통과`);
  process.exit(fail ? 1 : 0);
})();
