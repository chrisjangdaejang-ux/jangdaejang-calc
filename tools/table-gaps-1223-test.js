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
  const AS = fs.readFileSync(path.join(__dirname, '..', 'assets', 'assistant-tools.js'), 'utf8');
  check('③ area_trades: 동 거래가 없으면 시·군·구 전체로 + "최근 신고된 거래가 없어" 밝힘', /if \(\(!G0 \|\| !G0\.length\) && a\.dong\)/.test(AS) && /최근 신고된 거래가 없어/.test(AS));
  console.log(`\n${n - fail}/${n} 통과`); process.exit(fail ? 1 : 0);
})();
