/* 전세→매매 한 문장 상담 + 계산 뒤 정정 회귀 시험(대표 12/10 19:49 실제 앱 실패 — engine #168 10:50Z, #174 PR #284)
   ① 한 문장에 보증금·전세대출·현금·연봉 → 대출 한도 상담(집값 되묻기)이 아니라 전세에서 집 사기, 쓸 돈 4억 5천
   ② 계산 뒤 '전세대출은 4억이야' 같은 정정 → 같은 상담을 고친 금액으로(쓸 돈 4억), 현금·연봉 정정도
   ③ 전세대출 잔액 > 보증금 → 보증금으로 몰래 줄이지 않고 다시 확인(매수 예산 숨김)
   ④ 대조: '9억 집 사려는데 연봉 7천이면 대출 얼마'는 그대로 대출 한도, 계산 뒤 '주담대 한도는?'은 새 질문 */
'use strict';
const R = require('./assistant-eval/run.js');
let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('  ✗ ' + m); } else console.log('  ✓ ' + m); };
const last = r => r.text.slice(r.per.at(-1).start);
const ONE = '전세에서 매매로 갈아타고 싶어. 전세보증금 7억, 전세대출 3억 5천만원, 별도 현금 1억, 연봉 1억이야.';
(async () => {
  console.log('① 한 문장');
  for (const q of [ONE, '전세 살다가 집 사려고 해. 보증금 7억, 전세대출 3억 5천, 현금 1억, 연봉 1억', '전세에서 매수로 바꾸려는데 전세금 7억 전세자금대출 3억5천 모은 돈 1억 연봉 1억']) {
    const t = last(await R.converse([q], R.envOf(), null));
    ok(/쓸 수 있는 돈 4억 5,000만 원/.test(t) && !/살 집 가격을 알려/.test(t), q.slice(0, 24) + ' → 쓸 돈 4억 5천');
  }
  console.log('② 계산 뒤 정정');
  for (const [fix, re] of [['아 전세대출은 4억이야', /쓸 수 있는 돈 4억 원/], ['정정할게. 전세대출 잔액은 4억이야', /쓸 수 있는 돈 4억 원/], ['현금은 1억 5천이야', /쓸 수 있는 돈 5억 원/], ['연봉은 8천이야', /연 소득 8,000만 원/]]) {
    const t = last(await R.converse([ONE, fix], R.envOf(), null));
    ok(re.test(t) && /고쳐서 다시 계산/.test(t) && !/생각하는 집값/.test(t), fix);
  }
  { const t = last(await R.converse(['전세에서 매매로 갈아타고 싶어', '전세보증금은 7억이고 전세대출 잔액은 3억 5천이야. 별도 현금은 1억이야', '연 소득 1억이야', '아 전세대출은 4억이야'], R.envOf(), null));
    ok(/쓸 수 있는 돈 4억 원/.test(t), '여러 턴 계산 뒤 정정도 같은 상담'); }
  console.log('③ 잔액 > 보증금');
  { const t = last(await R.converse(['전세에서 매매로 갈아타고 싶어', '전세보증금은 5억이고 전세대출 잔액은 6억이야. 별도 현금은 2억이야', '연 소득 1억이야'], R.envOf(), null));
    ok(/전세대출 잔액이 보증금보다 많아요/.test(t) && /1억 원 많아요/.test(t) && !/까지 살 수 있어요/.test(t), '다시 확인·매수 예산 숨김'); }
  console.log('④ 대조');
  { const t = last(await R.converse(['9억 집 사려는데 연봉 7천이면 대출 얼마'], R.envOf(), null)); ok(/3억 5,071만 원/.test(t), '대출 한도 상담 그대로'); }
  { const t = last(await R.converse([ONE, '전세대출 4억이면 주담대 한도는 얼마야?'], R.envOf(), null)); ok(!/고쳐서 다시 계산/.test(t), '한도 질문은 정정으로 묶지 않음'); }
  console.log(fail ? `실패 ${fail}` : '모두 통과');
  process.exit(fail ? 1 : 0);
})();
