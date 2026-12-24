/* 분양권·입주권(presale_deal): 단지 이름 없이 물으면 되묻기만 하지 않고 그 동(없으면 구) 단지를 최근 거래 순으로 + 거래 수·첫/마지막 계약일(3차 매트릭스 · 대표 12/24 22:05)
   자료: tools/fixtures/presale-cands — jangdaejang-data silv/11350/index.json 2026-12-24 일부. 실행: node tools/presale-cands-test.js */
'use strict';
const T = require('../assets/asst-tool-market.js'), IXF = require('./fixtures/presale-cands/silv-11350-index.json');
let fail = 0, n = 0; const check = (k, ok, x) => { n++; if (!ok) { fail++; console.log('✗ ' + k, x !== undefined ? JSON.stringify(x).slice(0, 500) : ''); } else console.log('✓ ' + k); };
const E = { ix: { sgg: { '11350': { name: '노원구', sido: '서울특별시' } }, sido: [{ short: '서울', name: '서울특별시' }] }, loadAux: async p => (p === 'silv/11350/index' ? IXF : null) };
(async () => {
  const r1 = await T.presaleDeal({ region: '서울 노원구 월계동' }, E), c1 = r1.value.cands;
  check('지역 글 안의 동(월계동) 단지만 · 최근 거래 순 · 거래 수·마지막 계약일', r1.why === 'need' && c1.length >= 1 && c1.every(x => x.dong === '월계동') && c1.every((x, i) => !i || c1[i - 1].last >= x.last) && /^\d{4}\.\d{2}\.\d{2}$/.test(c1[0].last) && r1.basis[0].indexOf(c1[0].name) >= 0, r1.value);
  const r2 = await T.presaleDeal({ region: '노원구', dong: '없는동' }, E);
  check('그 동에 거래가 없으면 구 전체로 넓히고 밝힘', /없는동에는 공개된 분양권·입주권 거래가 없어 노원구 전체/.test(r2.value.head) && r2.value.cands.length >= 1, r2.value);
  console.log(`\n${n - fail}/${n} 통과`); process.exit(fail ? 1 : 0);
})();
