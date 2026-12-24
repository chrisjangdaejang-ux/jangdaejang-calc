/* 공식 통계 이름·범위·기간을 자료 그대로(통계 모음 #605 반례 — 3차 오류 수정 루프)
   ① 토지 소유: 받아 둔 표가 '청년 토지 소유현황(2021)' 일부 값 → 일반 토지 소유로 답에 쓰지 않음 ② 음식점·카페: '최근 3개월' 대신 실제 달·개월 수, 없는 값(음식점·폐업)은 없다고
   ③ 상권(comm_market): 상권마다 조사 분기 · 조사가 끝난 상권은 '최근'이라 하지 않게. 자료: tools/fixtures/stats-label(공개 자료 2026-12-24 일부). 실행: node tools/stats-label-test.js */
'use strict';
const AT = require('../assets/assistant-tools.js'), MK = require('../assets/asst-tool-market.js');
const W = require('./fixtures/stats-label/wide.json'), C = require('./fixtures/stats-label/comm-26350.json');
let fail = 0, n = 0; const check = (k, ok, x) => { n++; if (!ok) { fail++; console.log('✗ ' + k, x !== undefined ? JSON.stringify(x).slice(0, 500) : ''); } else console.log('✓ ' + k); };
(async () => {
  const E = { wide: () => Promise.resolve(W), G: require('../assets/guide-core.js'), ix: { sgg: { '11680': { name: '강남구', sido: '서울특별시' }, '26350': { name: '해운대구', sido: '부산광역시' } } } };
  const l = await AT.run({ id: 'x', tool: 'public_stats', args: { topic: 'land', region: '서울' } }, E);
  check('① 토지: 청년 표 일부 값은 답에 쓰지 않음(숫자 없음) · 이유에 자료 이름·연도', l.ok === false && l.why === 'nodata' && /청년의 읍·면·동별 토지 소유현황\(2021년\)/.test(l.value.head) && !(l.value.rows), l);
  const f = await AT.run({ id: 'x', tool: 'public_stats', args: { topic: 'food', code: '11680', region: '강남구' } }, E);
  const k = (f.value && f.value.nums && f.value.nums[0]) || {};
  check("② 음식점·카페: 실제 달(2025년 11월~12월, 2개월) · '최근 3개월' 아님 · 폐업·음식점 자료 없음을 밝힘", f.ok && /강남구 카페·휴게음식점 2025년 11월~2025년 12월\(2개월\)/.test(k.k) && !/최근 3개월/.test(JSON.stringify(f.value)) && /폐업은 자료 없음/.test(k.v) && /음식점 자료는 집예보에 없어요/.test(f.value.missing), f.value);
  const c = await MK.commMarket({ code: '26350' }, { ix: E.ix, loadAux: async p => (p === 'comm/26350' ? C : null) });
  check("③ 상권: 상권마다 조사 분기 · 2012년 4분기 조사는 '최근'이라 하지 말라는 표시", c.ok && c.basis.some(b => /해운대\(2012년 4분기 조사 기준\)/.test(b)) && /2012년 4분기/.test(c.value.quarter_note) && /최근'이라고 하지 마세요/.test(c.value.quarter_note), c);
  { const sm = (c.value.compare || []).find(x => x.type === '소규모상가' && /공실/.test(x.metric));
    check('③ 상권 비교(ChatGPT 5차 M4-ST3): 같은 분기 소규모상가 공실률 해운대 4.1% vs 부산 8.5% → 시·도 평균보다 낮음 · 항목마다 상권·분기 · 분기 다른 값끼리 비교 없음',
      sm && sm.word === '시·도 평균보다 낮음' && /^-4\.4%p$/.test(sm.diff) && sm.at === '2026년 3분기' && /해운대/.test(sm.area) && (c.value.compare || []).every(x => x.at === '2026년 3분기') && c.value.rone.every(r => r.items.every(i => i.area && i.at)), c.value.compare); }
  console.log(`\n${n - fail}/${n} 통과`); process.exit(fail ? 1 : 0);
})();
