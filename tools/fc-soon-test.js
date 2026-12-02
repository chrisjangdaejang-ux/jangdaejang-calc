/* 미래예측 준비 현황 카드 시험: node tools/fc-soon-test.js */
const F = require('../assets/fc-soon.js');
let ok = 0, bad = 0;
const t = (c, m) => { if (c) ok++; else { bad++; console.log('FAIL', m); } };

const a = F.html('', ''), c = F.html('cy', '../');
t(a.includes('검증하고 있어요') && a.includes('공개해요'), '기본 문구');
t(F.STAGES.length === 5 && F.STAGES.every(x => F.MARK[x.s]), '단계 상태 값');
t(F.STAGES.some(x => x.s === 'next' && /미래가치/.test(x.t)), '종합 점수는 아직 준비 중');
t(!/<li>/.test(c) && c.includes('커트라인'), '청약 모드는 목록 없이 커트라인 안내');
t(F.html('', '../').includes('href="../track/"') && F.html('', '../').includes('href="../#accl"'), '하위 경로 base·시세 오차는 홈 #accl');
t(/다시 계산/.test(a) && /실제로 발표한 예측이 아니/.test(a), '적중 기록은 과거 재계산임을 밝힘');
// 표시광고: 날짜 약속·상승 단정·보장 표현 금지
for (const s of [a, c]) {
  t(!/보장|확실히|반드시|무조건|오릅니다|오를 단지|\d{4}\s*년\s*\d{1,2}\s*월|\d{1,2}월 \d{1,2}일/.test(s), '금지 표현: ' + s.slice(0, 40));
  t(!/<script|onerror/i.test(s), '스크립트 없음');
}
console.log(`fc-soon: ${ok} ok, ${bad} fail`);
if (bad) process.exit(1);
