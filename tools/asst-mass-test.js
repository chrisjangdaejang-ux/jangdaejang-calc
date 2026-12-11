/* 내 비서 대량 시험 회귀(tools/assistant-eval/mass.js — 대표 2026-12-10 10:41 ③): 규칙 경로 수천 문항, 정답은 따로 계산
   기준(12/10 첫 실행 뒤 고친 결과로 고정): 전체 통과 98% 이상 · 치명(세금·수수료 숫자 오답) 0 · 취득세·중개보수·증여세·뉴스·지역 시세 100% · 연속 상담 85% 이상
   node tools/asst-mass-test.js — 바깥 호출 없음, 비용 0원 */
'use strict';
const MS = require('./assistant-eval/mass.js');
(async () => {
  const { S } = await MS.main({});
  const f = k => S.fam[k] || { n: 0, pass: 0 };
  const rate = k => f(k).n ? f(k).pass / f(k).n : 0;
  const checks = [
    ['문항 3,000개 이상', S.total >= 3000], ['전체 통과 98% 이상', S.pass / S.total >= 0.98], ['치명 0', S.crit === 0],
    ['취득세 100%', rate('acq') === 1], ['중개보수 100%', rate('broker') === 1], ['증여세 100%', rate('gift') === 1], ['뉴스·금리 100%', rate('news') === 1],
    ['지역 시세 100%', rate('region') === 1], ['단지 이름 98% 이상', rate('danji') >= 0.98], ['연속 상담 85% 이상', rate('follow') >= 0.85], ['범위 밖 100%', rate('safe') === 1]];
  let bad = 0; checks.forEach(([n, c]) => { if (!c) { bad++; console.log('  실패:', n); } });
  console.log(`asst-mass: ${S.total}문항 · 통과 ${S.pass}(${(S.pass / S.total * 100).toFixed(1)}%) · 되물음 ${S.ask} · 자료 없음 밝힘 ${S.nodata} · 실패 ${S.fail} · 치명 ${S.crit} — 기준 ${checks.length - bad}/${checks.length}`);
  if (bad) process.exitCode = 1;
})();
