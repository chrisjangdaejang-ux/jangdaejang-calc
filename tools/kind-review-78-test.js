'use strict';
/* calc PR #78 Codex 검토 4건 재발 방지 — 산 값·판 값 순서, 나눠 쓴 보증금, 전환율 계산 질문, 업무용 오피스텔 중개보수(세금 화면) */
const fs = require('fs'), path = require('path');
const R = require('./assistant-eval/run.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const ans = async q => (await R.converse([q], R.envOf(), null)).text;
(async () => {
  const a1 = await ans('상가 5년 보유 6억에 팔면 양도세? 3억에 샀어'), a2 = await ans('상가 5년 보유 3억에 사서 6억에 팔면 양도세?');
  ok(/3억 원에 사서 5년 뒤 6억 원에 팔면 양도세 등 8,988만 원/.test(a1), '판 값 먼저 말해도 같은 양도세: ' + a1.slice(0, 80));
  ok(/8,988만 원/.test(a2), '산 값 먼저 대조: ' + a2.slice(0, 80));
  const a3 = await ans('상가 양도세 매도가 6억 매입가 3억 5년 보유');
  ok(/3억 원에 사서 5년 뒤 6억 원에 팔면/.test(a3), '매도가·매입가 이름: ' + a3.slice(0, 80));
  const b1 = await ans('상가 보증금 1억 5천만원 월세 300만원 중개보수'), b2 = await ans('상가 보증금 15000만원 월세 300만원 중개보수');
  ok(/최대 446만 원/.test(b1) && /최대 446만 원/.test(b2), '보증금 1억 5천만 = 15000만: ' + b1.slice(0, 60));
  const b3 = await ans('상가 보증금 5천만원 월세 300 중개보수');
  ok(/최대 347만 원/.test(b3), "단위 없는 '월세 300' = 300만 원(5,000 + 300×100 = 3억 5,000만 × 0.9% × 1.1): " + b3.slice(0, 60));
  const c1 = await ans('전세 3억 보증금 1억 월세 80만원 전월세 전환율 계산해줘'), c2 = await ans('전월세 전환율 상한이 얼마야?');
  ok(/4\.8%/.test(c1), '금액 준 전환율은 계산: ' + c1.slice(0, 60));
  ok(/기준금리/.test(c2), '금액 없는 전환율은 법정 상한 안내: ' + c2.slice(0, 60));
  const kt = fs.readFileSync(path.join(__dirname, '../tax/kind-tax.js'), 'utf8');
  ok(/brokerKind\(kind, 'sale', P, 0, \{ offiRes: kind === 'offi' \? false/.test(kt), '세금 화면 업무용 오피스텔 = 0.9%');
  global.window = global; require('../assets/loan-core.js'); const L = global.JDJ_LOAN;
  if (L && L.brokerKind) { const b = L.brokerKind('offi', 'sale', 30000, 0, { offiRes: false }); ok(Math.round(b.fee) === 297, '업무용 오피스텔 3억 매매 최대 297만 원: ' + b.fee); }
  console.log(`kind-review-78: ${pass} 통과 · ${fail} 실패`);
  process.exitCode = fail ? 1 : 0;
})().catch(e => { console.error(e); process.exitCode = 2; });
