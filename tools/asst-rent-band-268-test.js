// engine PR #268(ChatGPT, #168): 지역 월세 카드 제목·보증금·월세·계약 건수를 같은 면적대 집계에서 — 84㎡ 매매 뒤 '그럼 월세는?'에서 전체(137만 원)와 60~85㎡(180만 원)가 섞이던 것
const runner = require('./assistant-eval/run.js');
const cases = [
  [['송파구 84㎡ 아파트 매매 시세', '그럼 월세는?'], /60~85㎡/, '5억 원', '200만 원', '413'],   // 12/27 메인 기준: 전세·월세 대표값은 신규 계약만(갱신 포함 777건은 참고)
  [['송파구 59㎡ 아파트 매매 시세', '그럼 월세는?'], /60㎡ 이하/, '1억 3,700만 원', '120만 원', '397'],   // 12/26: 시세 카드 금액을 1,000만 원 단위로 반올림하지 않고 거래 표와 같은 값 그대로(asst-market wonR — 같은 답 표와 숫자가 달라 보이던 것)
  [['송파구 아파트 월세 시세'], /아파트 월세/, '3억 원', '160만 원', '957'],
];
(async () => {
  let ok = 0;
  for (const [qs, label, dep, mo, n] of cases) {
    const r = await runner.converse(qs, runner.envOf(), null);
    const a = r.text.slice(r.per.at(-1).start).trim(), head = a.split('이에요')[0];
    if (label.test(head) && head.includes(dep) && head.includes(mo) && (a.includes('계약 ' + n + '건') || a.includes('신규 계약 ' + n + '건'))) ok++; else console.log('FAIL', qs.join(' → '), '\n ', a.slice(0, 300));
  }
  console.log(`asst-rent-band-268: ${ok}/${cases.length}`);
  if (ok !== cases.length) process.exit(1);
})().catch(e => { console.error(e); process.exit(2); });
