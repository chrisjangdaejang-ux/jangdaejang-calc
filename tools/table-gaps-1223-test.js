/* engine #333 매트릭스 4회차 '표 없는 턴 33개' 원인별 고침 — 자료·계산이 있는데 표가 없던 것
   ① 주택 외(오피스텔·상가·건물·토지) 취득세 계산표 ② 땅 면적 + 용도지역 → 최대 규모 계산표 ③ 동에 거래가 없으면 시·군·구 전체 + 그렇다고 밝힘(area_trades) · 실행: node tools/table-gaps-1223-test.js */
'use strict';
require('../assets/zone-ord-data.js');
const AT = require('../assets/assistant-tools.js'), T = require('../tax/tax-engine.js'), RT = require('../assets/asst-rule-tools.js'), G = require('../assets/guide-core.js'), fs = require('fs'), path = require('path');
let fail = 0, n = 0; const check = (k, ok, x) => { n++; if (!ok) { fail++; console.log('✗ ' + k, x !== undefined ? JSON.stringify(x).slice(0, 500) : ''); } else console.log('✓ ' + k); };
const E = { T, today: '2026-12-23', ADJ: { isAdjusted: () => false } };
(async () => {
  for (const [kind, price, tot] of [['offi', 20000, 920], ['building', 300000, 13800], ['comm', 50000, 2300], ['land', 30000, 1380]]) {
    const r = await AT.run({ id: 'x', tool: 'acq_tax', args: { price, kind, houses: 1 } }, E), cv = r.value && r.value.calcView;
    const sum = cv ? cv.rows.slice(0, 3).reduce((a, x) => a + parseInt(String(x.value).replace(/[^\d]/g, '')), 0) : 0;
    check(`① ${kind} ${price}만 원 취득세 계산표: 취득세+지방교육세+농특세 = 합계 ${tot}만 원(엔진 값)`, r.ok && cv && r.value.total === tot && sum === tot && cv.result.value === AT.won(tot), cv);
  }
  const T2 = RT.make({ G });
  for (const [q, base, gfa] of [['부산 해운대구 계획관리지역 땅 300평에 건물 얼마나 지을 수 있어?', '396.7㎡(120평)', '991.7㎡(300평)'], ['제주 계획관리지역 1000㎡ 땅에 몇 평까지 지을 수 있어?', null, null]]) {
    const r = await T2.run('info', q), cv = r && r.value && r.value.calcView;
    check(`② "${q.slice(0, 24)}…" → 최대 규모 계산표(바닥·연면적·층수 어림)`, cv && cv.rows.length === 3 && (!base || (cv.rows[0].value === base && cv.result.value === gfa)), cv);
  }
  const cg = await AT.run({ id: 'x', tool: 'transfer_tax', args: { acq: '2021-12-23', acqp: 50000, salep: 60000, hh: 1, kind: 'comm', sale_date: '2026-12-23' } }, Object.assign({}, E, { ADJ: { isAdjusted: () => false, info: () => null } }));
  check('④ 상가 양도세 계산표: 차익·장특공·과표·산출세액·지방세·합계(엔진 값 1,676만 원)', cg.ok && cg.value.total === 1676 && cg.value.calcView && cg.value.calcView.rows.length === 7 && cg.value.calcView.result.value === AT.won(1676), cg.value && cg.value.calcView);
  const RS = fs.readFileSync(path.join(__dirname, '..', 'assets', 'asst-rule-tools.js'), 'utf8');
  check('⑤ 계산기 도구 설명: 취득세·양도세·대출 한도 금액은 계산표 도구(acq_tax·transfer_tax·loan_limit)로', /취득세·양도세·대출 한도 금액은 계산표가 나오는 acq_tax·transfer_tax·loan_limit 로/.test(RS));
  const o2 = await AT.run({ id: 'x', tool: 'acq_tax', args: { price: 18000, kind: 'offi' } }, E), h2 = await AT.run({ id: 'x', tool: 'acq_tax', args: { price: 60000 } }, E);
  check('⑥ 주택 외 취득세는 집 수(houses) 없이도 계산표 · 주택은 집 수를 물음(지어내지 않음)', o2.ok && o2.value.total === 828 && o2.value.calcView && !h2.ok && h2.need[0] === 'houses');
  const HS = fs.readFileSync(path.join(__dirname, '..', 'assets', 'assistant-hybrid.js'), 'utf8');
  check('⑦ 취득세·양도세 질문엔 계산기 카드를 미리 붙이지 않음(AI 가 계산표 도구를 부르게)', /if \(!follow && !\/\(취득세\|양도세\|양도소득세\)\/\.test\(t\)\) qs\.splice\(1, 0, \['calc_card', t\]\)/.test(HS));
  check('⑧ 주택 외 kind 를 넣은 acq_tax 는 규칙 안내로 바꾸지 않음(계산표 유지) — 주택 세율로 부를 때만 바꿈', /nonRes\(t\) && !\(g\.args && \/\^\(offi\|comm\|building\|land\|farmland\)\$\/\.test/.test(HS));
  check('⑨ 주택 외 취득세는 집 수 근거가 없어도 되묻지 않음(houses 를 miss 에서 뺌)', /if \(name === 'acq_tax' && \/\^\(offi\|comm\|building\|land\|farmland\)\$\/\.test\(String\(\(args && args\.kind\) \|\| ''\)\)\) \{ g\.miss = \(g\.miss \|\| \[\]\)\.filter\(k => k !== 'houses'\)/.test(HS));
  const AS = fs.readFileSync(path.join(__dirname, '..', 'assets', 'assistant-tools.js'), 'utf8');
  check('③ area_trades: 동 거래가 없으면 시·군·구 전체로 + "최근 신고된 거래가 없어" 밝힘', /if \(\(!G0 \|\| !G0\.length\) && a\.dong\)/.test(AS) && /최근 신고된 거래가 없어/.test(AS));
  console.log(`\n${n - fail}/${n} 통과`); process.exit(fail ? 1 : 0);
})();
