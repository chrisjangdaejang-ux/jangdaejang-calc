/* v2 price_check 아파트 — #746 뒤(12/26): ① 면적을 말하지 않으면 화면·내 집과 같은 기본 평형(84㎡대 우선 — ask-core pickBand), 가장 작은 평형(59㎡대)이 아님
   ② 말한 평형대가 단지에 없으면(bandMiss) 그 사실과 '단지·면적 확인' 안내를 AI 에게(value.band_miss·use) */
const AT = require('../assets/assistant-tools.js'), M = require('../assets/mine-core.js'), A = require('../assets/ask-core.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
const months = ['202606', '202607', '202608', '202609', '202610', '202611'];
const tr = (p, a) => [[20261110, a, 5, p, 0], [20261020, a, 7, p - 500, 0], [20260915, a, 3, p - 800, 0], [20260810, a, 9, p - 1000, 0]];
const U = (band, area, n, p, apt) => ['99992', '가동', apt || '시험단지', band, area, n, [0, p, p, p, p, p, p], 0, '1', 0, 0, tr(p, area)];
const units = [U('59㎡대', 59.9, 10, 30000), U('84㎡대', 84.9, 60, 40000), U('114㎡대', 114.8, 20, 52000), U('74㎡대', 74.5, 30, 35000, '옆단지')];
const E = { M, A, months, loadUnits: async () => units };
(async () => {
  const d = { code: '99992', dong: '가동', apt: '시험단지', jibun: '1' };
  let o = await AT.TOOLS.price_check.run({ danji: d, price: 45000 }, E);
  t(o.ok && o.value.band === '84㎡대' && Math.abs(o.value.area - 84.9) < 0.2, '면적 없음 → 84㎡대(가장 작은 59㎡대 아님)', o.value);
  o = await AT.TOOLS.price_check.run({ danji: { code: '99992', dong: '가동', apt: '옆단지', jibun: '1' }, price: 45000, area: 84 }, E);
  t(o.ok && o.value.band_miss && o.value.band_miss.want === '84㎡대' && /단지·면적을 확인/.test(o.value.use || ''), '84㎡를 물었는데 74㎡대만 있는 단지 → band_miss + 확인 안내', o.value);
  console.log(`v2-pcheck-band: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
})();
