/* 동(법정동)까지 말한 조건 검색 회귀 — 대표 12/24 실패 사례 '상계동에서 5억원으로 투자하면 좋을 아파트는?' → AI 가 '상계동 5억 이하 후보 자료가 없다'고 답함.
   원인: budget_search 가 동 이름만이면 지역을 못 찾고(되물음), '노원구 상계동'이면 구 전체(월계동까지)를 보여 줌.
   고침: 행정안전부 법정동 목록(assets/bjd.json)으로 동 → 시·군·구, 단지를 그 동으로 거름 · 결과에 3.3㎡당·전세가율·전세·갭(단지 자료 전세가율로 어림)·code
         · 예산 안 단지가 없으면 그 동 가장 낮은 최근 거래(cheapest)로 '자료 없음' 대신 · 같은 이름 동이 여러 곳이면 되물음.
   자료: tools/fixtures/dong-search/ — jangdaejang-data 2026-12-24 공개 단지 파일 일부(서울 노원구·부산 해운대구). 실행: node tools/dong-search-test.js */
'use strict';
const fs = require('fs'), path = require('path');
const FX = p => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'dong-search', p), 'utf8'));
const TL = require('../assets/assistant-tools.js'), M = require('../assets/mine-core.js'), G = require('../assets/guide-core.js');
let fail = 0, n = 0; const check = (k, ok, x) => { n++; if (!ok) { fail++; console.log('✗ ' + k, x !== undefined ? JSON.stringify(x).slice(0, 600) : ''); } else console.log('✓ ' + k); };
const ix = FX('index.json'), S = { s00: FX('s00.json'), s01: FX('s01.json') };
const E = { ix, M, G, months: ix.months, today: '2026-12-24', loadSido: async s => (S[s] || { units: [] }).units, loadNR: async () => null, loadAux: async () => null };
/* 전세가율·갭은 어림값이 아니라 지도 카드와 같은 계산(최근 매매·신규 전세 계약): 견본 단지마다 매매 3건·신규 전세 3건을 만들어 줌. 전세는 매매의 70%(짝수 번째)·50%(홀수 번째) */
const P0 = u => { const s = u[6] || [], c = M.counts(u[7]); for (let i = s.length - 1; i >= 0; i--) if ((c[i] || 0) > 0 && s[i] > 0) return M.toPrice(s[i], u[4]); return 0; }, KEY = u => [u[0], u[1], u[2], u[3]].join('|'), WANT = new Map(), SU = new Map(), RU = new Map();
S.s00.units.forEach((u, i) => { const p = P0(u); if (!p || !u[8]) return; const j = Math.round(p * (i % 2 ? 0.5 : 0.7)), v = u.slice(); v[11] = [1, 5, 9].map(d => ['202612' + String(d).padStart(2, '0'), u[4], 3, p]); WANT.set(KEY(u), [p - j, Math.round(j / p * 100), p, j]); (SU.get(u[0]) || SU.set(u[0], []).get(u[0])).push(v); (RU.get(u[0]) || RU.set(u[0], []).get(u[0])).push([u[1], u[2], u[3], u[8], u[4], 3, 0, [], [], [], [2, 6, 9].map(d => ['202612' + String(d).padStart(2, '0'), u[4], 3, j, 0, 0])]); });
const ER = Object.assign({}, E, { loadNR: async (f, c) => (f === 'rent' && RU.has(c) ? { to: '202612', units: RU.get(c) } : null), loadUnits: async c => SU.get(c) || [] });
const call = a => TL.run({ id: 'b', tool: 'budget_search', args: a }, E);
(async () => {
  const r = await call({ deal: 'sale', max: 50000, region: '상계동', n: 'all' });
  check('상계동 5억(동 이름만): 노원구 상계동 단지만 후보로', r.ok && /상계동/.test(r.value.head) && r.value.items.length >= 5 && r.value.items.every(x => x.dong === '상계동' && x.gu === '노원구' && x.price <= 50000), r.value && r.value.items && r.value.items.map(x => [x.dong, x.apt, x.price]));
  const r2 = await call({ deal: 'sale', max: 50000, region: '노원구 상계동', n: 'all' });
  check("'노원구 상계동'도 같은 후보(구 전체·월계동 섞이지 않음)", r2.ok && JSON.stringify(r2.value.items.map(x => x.apt)) === JSON.stringify(r.value.items.map(x => x.apt)));
  /* 값이 단지 파일 그대로인지: 같은 평형의 마지막 거래 달 평당가 → 총액(mine-core toPrice) */
  const months = ix.months, last = months.length - 1, bad = [];
  const rj = await TL.run({ id: 'b', tool: 'budget_search', args: { deal: 'sale', max: 50000, region: '상계동', n: 'all' } }, ER), wrong = rj.value.items.filter(x => { const w = WANT.get([x.code, x.dong, x.apt, x.band].join('|')); return !w || JSON.stringify(w) !== JSON.stringify([x.gap_real, Math.round(x.jr_pct), x.sale_med, x.jeonse_med]); });
  check('후보의 전세가율·매매-전세 차이 = 실제 매매와 신규 전세 계약에서 따로 센 값', rj.value.items.length >= 5 && !wrong.length, wrong.slice(0, 2)); check('전월세 자료가 없으면 어림한 차이·전세가율을 내지 않음', r.value.items.every(x => x.gap_real === undefined && x.gap_est === undefined && x.jr_pct === undefined), r.value.items[0]);
  for (const it of r.value.items) {
    const u = S.s00.units.find(x => x[0] === it.code && x[1] === it.dong && x[2] === it.apt && x[3] === it.band); if (!u) { bad.push([it.apt, 'nounit']); continue; }
    const s = u[6] || [], c = M.counts(u[7]); let li = -1; for (let i = s.length - 1; i >= 0; i--) if ((c[i] || 0) > 0 && s[i] > 0) { li = i; break; }
    if (M.toPrice(s[li], u[4]) !== it.price || months[li] !== it.at) bad.push([it.apt, it.price, M.toPrice(s[li], u[4])]);
  }
  check('후보 가격·달 = 공개 단지 파일 값 그대로(지도·단지 순위와 같은 파일)', !bad.length, bad.slice(0, 4));
  check('결과 칸: code·3.3㎡당·전세가율·갭·세대수·준공 (AI 가 단지 시세 도구로 이어 부를 수 있게)', r.value.items.every(x => /^\d{5}$/.test(x.code) && x.ppy > 0) && rj.value.items.some(x => x.jr_pct > 0 && x.gap_real > 0) && r.value.items.some(x => x.hh > 0 && x.built > 0));
  const lo = await call({ deal: 'sale', max: 15000, region: '상계동' });
  check("예산 안 단지가 없으면 '자료 없음' 대신 그 동 가장 낮은 최근 거래(cheapest)", !lo.ok && lo.why === 'nomatch' && lo.value.cheapest.length >= 1 && lo.value.cheapest_items[0].price > 15000, lo.value);
  const jd = await call({ deal: 'sale', max: 30000, region: '부산 해운대구 좌동', n: 'all' });
  check('부산 해운대구 좌동 3억: 좌동 단지만', jd.ok && jd.value.items.every(x => x.dong === '좌동' && x.price <= 30000) && jd.value.items.length >= 3, jd.value && jd.value.head);
  const am = await call({ deal: 'sale', max: 30000, region: '중동' });
  check("같은 이름 동(중동)은 시·군·구를 되물음", !am.ok && am.why === 'need' && /여러 지역/.test(am.ask.t), am);
  const jr = await TL.run({ id: 'b', tool: 'budget_search', args: { deal: 'sale', max: 50000, region: '상계동', n: 'all', jr_min: 60 } }, ER);
  check('전세가율 범위(jr_min 60%)로 거르기', jr.ok && jr.value.items.length >= 1 && jr.value.items.every(x => x.jr_pct >= 60) && jr.value.items.length < rj.value.items.length);
  /* ChatGPT 12/24 12:33 반례: 말한 시·도와 동이 안 맞으면 다른 지역으로 바꾸지 않고 되물음 */
  for (const q of ['부산 상계동', '부산 대치동', '부산광역시 상계동']) {
    const x = await call({ deal: 'sale', max: 50000, region: q, n: 'all' });
    check(`'${q}': 서울 단지로 바꾸지 않고 지역 되물음`, !x.ok && x.why === 'need' && /찾지 못했어요/.test(x.ask.t) && !(x.value && x.value.items), x);
  }
  const ss = await call({ deal: 'sale', max: 50000, region: '서울 상계동', n: 'all' });
  check("'서울 상계동'(시·도+동 일치)은 상계동 후보 그대로", ss.ok && JSON.stringify(ss.value.items.map(x => x.apt)) === JSON.stringify(r.value.items.map(x => x.apt)));
  const hs = await call({ deal: 'sale', max: 30000, region: '해운대구 상계동' });
  check("'해운대구 상계동'(구와 동 불일치)도 되물음", !hs.ok && hs.why === 'need' && /찾지 못했어요/.test(hs.ask.t), hs);
  /* 전월세도 같은 교집합 검증(12/24 독립 검토 반례 — 전월세 경로는 교집합이 없어도 원래 지역·역 검색으로 진행) */
  { const w1 = await call({ deal: 'wolse', rent_max: 100, region: '부산 상계동' }), w2 = await call({ deal: 'jeonse', max: 20000, region: '부산 대치동', kind: 'villa' }), w3 = await call({ deal: 'jeonse', max: 30000, region: '서울 노원구 상계동' });
    check("전월세: '부산 상계동 월세 100만 원 이하'·'부산 대치동 빌라 전세 2억'은 되물음(다른 지역 결과 없음)", w1.ok === false && w1.why === 'need' && /찾지 못했어요/.test(w1.ask.t) && w2.ok === false && w2.why === 'need' && /찾지 못했어요/.test(w2.ask.t), [w1, w2]);
    check("전월세: '서울 노원구 상계동 전세 3억'은 되묻지 않고 노원구 상계동으로 찾음", !(w3.ok === false && w3.why === 'need') && /노원구/.test(JSON.stringify(w3.value || {})) && /상계동/.test(JSON.stringify(w3.value || {})), w3); }
  console.log(`\n${n - fail}/${n} 통과`); process.exit(fail ? 1 : 0);
})();
