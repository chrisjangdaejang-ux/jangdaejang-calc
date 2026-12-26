/* 통계 전수 노출·값 일치 점검(대표 12/26 09:48 '집예보가 확보한 모든 통계를 고객이 정확하게 · 입력·AI 검색 모두 일치') — node tools/stats-consist-1226-test.js
   12/26 운영 AI 시험에서 찾은 것을 고정 자료로 다시 확인:
   ① 무주택·다주택: 비교 평균 칸 이름에 '무엇의 평균'을 적고 2채 이상 평균도 따로(전주 완산구 '다주택' 질문에 무주택 평균 38.9%를 다주택 평균으로 답함)
   ② 특별공급: 단지·지역 없이 물으면 최근 공고 달의 단지들(‘이번 달 특별공급 경쟁률’에 '찾지 못했어요')
   ③ 상권: 영업 중인 가게 수·업종(상가·건물 화면 값)과 근무지 취업자를 AI 도구도(‘강남구 가게 몇 개’에 '확인되지 않아요')
   ④ 기준 줄: 공사비지수·산업단지·음식점은 받은 날이 아니라 실제 자료 시점
   ⑤ 통계 찾기: '인허가·착공' → 공급(신축 현장), '가게 몇 개·업종' → 상권 */
'use strict';
const T = require('../assets/assistant-tools.js'), RS = require('../assets/region-stats-core.js'), CY = require('../assets/asst-tool-cy.js');
const X = require('../assets/stats-index.js'), C = require('../assets/stats-catalog.js'), BJD = require('../assets/bjd.json');
let pass = 0, fail = 0;
const check = (n, ok, x) => { if (ok) pass++; else { fail++; console.log('  실패:', n, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
const MORE = { v: 1, src: { own: { nm: '통계청 주택소유통계', y: '2025', got: '2026-12-07' } }, sdn: { '52': ['전북특별자치도', '전북'] },
  gu: { '52111': { own: [1000, 434, 426, 106, 34] }, '52113': { own: [1000, 300, 500, 150, 50] } }, sd: {} };
const WIDE = { v: 1, cci: { '주거용건물|건설공사비지수': [['202510', 130.4], ['202610', 136.31]] }, kicox: { cols: ['단지유형', '산업단지수'], rows: [['국가', '55']] },
  food: { cafe: { o: { '11680': { '202511': 80, '202512': 83 } } } },
  src: { cci: { nm: '건설공사비지수', got: '2026-12-26' }, kicox: { nm: '산업단지', got: '2026-12-26', file: '26-2 산업단지현황조사_2026년 2분기_작업완(공표용).xlsx' }, food: { nm: '인허가', got: '2026-12-25' } } };
const SPECIAL = { updated: '2026-12-26', meta: { a1: { n: '가나 단지', pb: '20261217', ad: '경기도 평택시 고덕동' }, a2: { n: '다라 단지', pb: '20261105', ad: '부산광역시 해운대구 반여동' }, a3: { n: '마바 단지', pb: '20261211', ad: '부산광역시 해운대구 우동' } },
  rows: { a1: { '084A': { first: { sup: 10, req: 30 }, new: { sup: 10, req: 5 } } }, a2: { '059A': { first: { sup: 4, req: 8 } } }, a3: { '084A': { first: { sup: 5, req: 50 } } } } };
const COMM = { sk: null, rone: null, shop: { at: '20264', n: 66722, mix: [['과학·기술', 20808, null], ['음식', 12304, null]], prev: null, dong: [['역삼동', 17787]] } };
const CIDX = { src: { job: '통계청 지역별고용조사 시군구 근무지 기준 취업자(KOSIS)' }, sgg: { '11680': { dem: { job: { v: 900.7, at: '202606', c1: -0.0029 } } } } };
(async () => {
  RS.setFetch(async () => MORE);
  /* ① */
  const o = await RS.query({ topic: 'own', code: '52111', name: '전주시 완산구' });
  check('① 무주택 평균 칸 이름에 무엇의 평균인지', o.ok && o.value.nums.some(n => n.k === '전북 평균(무주택 가구)'), o.value && o.value.nums);
  const m2 = o.value.nums.find(n => n.k === '전북 평균(2채 이상 가진 가구)');
  check('① 2채 이상 가진 가구 평균 따로(두 구 합 (140+200)/2000 = 17.0%)', m2 && m2.v === '17.0%', m2);
  check('① 다주택 칸 설명에 2채 이상 평균', /2채 이상 전북 평균 17\.0%/.test(o.value.nums[2].s), o.value.nums[2]);
  check('① 한 문장 안에서도 무주택·2채 이상 평균을 나눠 말함', /무주택 — 전북 평균 36\.7%/.test(o.value.say) && /2채 이상 — 전북 평균 17\.0%/.test(o.value.say), o.value.say);
  /* ② */
  const D = (CY.DEFS || {}).cy_special; const E2 = { today: '2026-12-26', loadAux: async p => (p === 'chungyak/special' ? SPECIAL : null) };
  const r0 = await D.run({}, E2);
  check('② 단지·지역 없이 → 이번 달(12월) 공고만, 최근 순', r0.ok && r0.value.recent && r0.value.items.map(x => x.no).join() === 'a1,a3', r0.value);
  check('② 단지마다 특별공급 전체 경쟁률(신청 ÷ 공급)', r0.value.items[0].all.rate === 1.75 && r0.value.items[0].all.req === 35, r0.value.items[0].all);
  const r1 = await D.run({ region: '해운대구' }, E2);
  check('② 지역으로 찾으면 공고일 최근 순', r1.ok && r1.value.items.map(x => x.no).join() === 'a3,a2', r1.value.items.map(x => x.no));
  const r2 = await D.run({}, { today: '2027-01-03', loadAux: E2.loadAux });
  check('② 이번 달 공고가 없으면 가장 최근 달이라고 밝힘', r2.ok && /가장 최근 달/.test(r2.value.recent), r2.value && r2.value.recent);
  /* ③ */
  const E3 = { loadAux: async p => (p === 'comm/11680' ? COMM : p === 'comm/index' ? CIDX : null) };
  const c = await T.TOOLS.comm_market.run({ code: '11680' }, E3);
  check('③ 상권 도구: 영업 중인 가게 수·업종(화면 comm-view 와 같은 DOC.shop)', c.ok && c.value.stores && c.value.stores.n === 66722 && c.value.stores.at === '2026년 4분기' && c.value.stores.mix[0].type === '과학·기술', c);
  check('③ 근무지 기준 취업자(화면 주변 수요 칸과 같은 dem.job)', c.value.jobs && c.value.jobs.v === '901천 명' && c.value.jobs.at === '2026년 6월', c.value.jobs);
  check('③ 근거 줄에 가게 수', c.basis.some(x => /영업 중인 가게 66,722곳/.test(x)), c.basis);
  /* ④ */
  const E4 = { wide: async () => WIDE, today: '2026-12-26', ix: { sgg: { '11680': { name: '강남구' } } } };
  const cc = await T.TOOLS.public_stats.run({ topic: 'cci' }, E4);
  check('④ 공사비지수 기준 줄 = 지수 달(받은 날 아님)', cc.ok && /^2026년 10월 지수 기준/.test(cc.asOf), cc.asOf);
  const kx = await T.TOOLS.public_stats.run({ topic: 'kicox' }, E4);
  check('④ 산업단지 기준 줄 = 조사 분기', kx.ok && /^2026년 2분기 조사 기준/.test(kx.asOf), kx.asOf);
  const fd = await T.TOOLS.public_stats.run({ topic: 'food', code: '11680' }, E4);
  check('④ 음식점·카페 기준 줄 = 자료 달', fd.ok && /^2025년 11월~2025년 12월 인허가 기준/.test(fd.asOf), fd.asOf);
  /* ⑤ */
  const R = X.regions(BJD), IX = X.build(C), top = q => (X.find(q, { C, R, E: IX }).hits[0] || {}).it;
  check('⑤ \'성동 인허가 추이\' → 공급(신축 현장)', (top('성동 인허가 추이') || {}).id === 'supply', top('성동 인허가 추이'));
  check('⑤ \'성동구 착공\' → 공급', (top('성동구 착공') || {}).id === 'supply');
  check('⑤ \'강남구 가게 몇 개\' → 상권', (top('강남구 가게 몇 개') || {}).id === 'commmkt');
  check('⑤ \'음식점 인허가\'는 그대로 음식점', (top('음식점 인허가') || {}).id === 'food');
  check('⑤ AI 도구 설명: 상권 도구가 가게 수·취업자를, 공급 도구가 인허가·착공을 안내', /가게 수/.test(T.TOOLS.comm_market.d) && /인허가/.test(T.TOOLS.supply_info.d) && /셋 다 비우면 최근 공고/.test(T.TOOLS.cy_special.d) && /stores/.test(T.TOOLS.comm_market.d));
  /* ⑥ 2회차: 이름이 같은 구(강서구) → 후보를 붙여 되묻기(화면은 44건인데 AI 는 '확인하지 못했어요') */
  const E6 = { sggList: [{ code: '11500', name: '강서구', sido: '서울특별시', short: '서울' }, { code: '26440', name: '강서구', sido: '부산광역시', short: '부산' }, { code: '11680', name: '강남구', sido: '서울특별시', short: '서울' }], G: { extract: () => null } };
  const am = await T.TOOLS.region_stats.run({ topic: 'jacc', region: '강서구' }, E6);
  check('⑥ 같은 이름 구: 서울·부산 강서구 후보로 되묻기', am.why === 'need' && am.ask && am.ask.opts.join() === '서울 강서구,부산 강서구', am);
  check('⑥ 하나뿐인 이름은 후보 없이(지어내지 않음)', !(await T.TOOLS.region_stats.run({ topic: 'jacc', region: '없는구' }, E6)).ask);
  check('⑦ 공급 도구 설명에 미분양 많은 구', /미분양 많은 구/.test(T.TOOLS.supply_info.d));
  console.log(`stats-consist-1226: ${pass} 통과 · ${fail} 실패`);
  process.exit(fail ? 1 : 0);
})();
