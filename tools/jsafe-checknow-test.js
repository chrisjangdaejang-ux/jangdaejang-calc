/* 12/29 전국 조합 시험(engine #367 ② 전세 안전) — 공시가격·선순위를 몰라 되물을 때도 '지금 할 확인'(전세 안전 점검 화면 '다음 할 일'과 같은 글)을 함께 줌
   실행: node tools/jsafe-checknow-test.js (유료 호출 없음) */
const S = require('../assets/asst-tool-solve.js'), J = require('../assets/jsafe-core.js'), G = require('../assets/guide-core.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 500)); } };
(async () => {
  const sggList = [['26230', '부산진구', '부산광역시', '부산'], ['27290', '달서구', '대구광역시', '대구'], ['28177', '미추홀구', '인천광역시', '인천']].map(([code, name, sido, short]) => ({ code, name, sido, short }));
  const E = { G, sggList, JS: J, solveDirect: 1, today: '2026-12-30' };
  let r = await S.run('lease_calc', { calc: 'jeonse_safety', htype: 'house', dep: 15000, code: '26230', senior: 0 }, E);
  const ck = r && r.value && r.value.check_now;
  t(r && r.why === 'need' && ck && ck.items.length >= 4, '단독(공시가격 모름) → 되묻기 + 확인 목록', r);
  t(ck && ck.items.some(x => /먼저 들어온 세입자 보증금/.test(x.t)), '단독·다가구 → 먼저 들어온 세입자 보증금 확인', ck);
  t(ck && ck.items.some(x => /반환보증/.test(x.t) && /HUG/.test(x.s)), '반환보증(HUG) 항목', ck);
  t(ck && /계약금을 보내기 전/.test(ck.before) && /특약/.test(ck.before) && /채권최고액/.test(ck.before), '계약 전 원칙·특약·채권최고액', ck);
  const T = J.todoOf({ kind: 'd' }); t(ck && ck.items.every(x => T.some(y => y.t === x.t && y.s === x.s)), '글은 전세 안전 점검 화면(todoOf)과 글자까지 같음');
  r = await S.run('lease_calc', { calc: 'jeonse_safety', htype: 'offi', dep: 8000, code: '27290' }, E);
  t(r && r.value && r.value.check_now && !r.value.check_now.items.some(x => /먼저 들어온 세입자/.test(x.t)), '오피스텔은 다가구 항목 없음', r && r.value);
  r = await S.run('lease_calc', { calc: 'jeonse_safety', htype: 'villa', dep: 19000, kb: 20000, code: '28177' }, E);
  t(r && r.value && r.value.jeonse_ratio && r.value.jeonse_ratio.pct === 95, '전세가율 칸은 그대로(95%)', r && r.value);
  r = await S.run('lease_calc', { calc: 'wolse_compare', dep: 10000 }, E);
  t(!(r && r.value && r.value.check_now), '다른 계산에는 붙이지 않음', r && r.value);
  console.log(`전세 안전 확인 목록: ${ok} 통과 · ${bad} 실패`); if (bad) process.exitCode = 1;
})();
