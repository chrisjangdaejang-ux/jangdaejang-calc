/* engine #551 1번(ChatGPT 12/26 특별공급 901공고 전수 반례) — cy_special 공고 식별 회귀 시험. 실행: node tools/cy-special-551-test.js
   ① 공고번호가 있으면 그 공고 하나만(지역을 함께 줘도 다른 공고 안 섞임) ② 없는 번호는 비슷한 공고로 바꾸지 않음
   ③ 번호와 이름·지역이 안 맞으면 확인 문장 ④ 번호 없이 이름+지역은 AND, 시·도 이름 맞춤(서울특별시=서울=서울시) ⑤ 몇 곳 중 몇 곳 */
'use strict';
const CY = require('../assets/asst-tool-cy.js');
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, got === undefined ? '' : JSON.stringify(got).slice(0, 400)); } };
const ty = (s, r) => ({ '084.9500A': { new: { sup: s, req: r } } });
const SP = { updated: '2026-12-26',
  meta: { '2026000560': { n: '해링턴 플레이스 문래', pb: '20261110', ad: '서울특별시 영등포구 문래동' }, '2026000501': { n: '롯데캐슬 아트팰리스', pb: '20261201', ad: '서울특별시 서초구 서초동' },
    '2026000502': { n: '서울 그린 자이', pb: '20261202', ad: '서울특별시 강서구 마곡동' }, '2026000503': { n: '부산 문래 리버뷰', pb: '20261203', ad: '부산광역시 해운대구 우동' },
    '2026000504': { n: 'A', pb: '20261204', ad: '서울특별시 노원구' }, '2026000505': { n: 'B', pb: '20261205', ad: '서울특별시 도봉구' }, '2026000506': { n: 'C', pb: '20261206', ad: '서울특별시 강북구' }, '2026000507': { n: 'D', pb: '20261207', ad: '서울특별시 중구' } },
  rows: { '2026000560': ty(117, 625), '2026000501': ty(100, 3807), '2026000502': ty(10, 20), '2026000503': ty(5, 5), '2026000504': ty(1, 1), '2026000505': ty(1, 1), '2026000506': ty(1, 1), '2026000507': ty(1, 1) } };
const E = { today: '2026-12-27', loadAux: async p => (p === 'chungyak/special' ? SP : null) };
const R = a => CY.DEFS.cy_special.run(a, E);
(async () => {
  for (const rg of [undefined, '서울특별시', '서울', '서울시', '영등포구', '서울 영등포구']) {
    const r = await R({ no: '2026000560', region: rg });
    check(`① 번호 + 지역 ${rg || '(없음)'} → 문래 하나만 · 117세대 625건 5.34:1`, r.ok && r.value.items.length === 1 && r.value.items[0].no === '2026000560' && r.value.items[0].all.sup === 117 && r.value.items[0].all.req === 625 && r.value.items[0].all.rate === 5.34 && !r.value.conflict, r.value);
  }
  const nf = await R({ no: '2026999999', region: '서울특별시' });
  check('② 없는 번호 + 지역 → 다른 공고로 안 바꿈(notfound)', !nf.ok && nf.why === 'notfound' && /바꿔 보여 드리지 않아요/.test(nf.value.msg), nf);
  const c1 = await R({ no: '2026000560', region: '부산' });
  check('③ 번호와 지역이 다르면 번호 공고 + 확인 문장', c1.ok && c1.value.items.length === 1 && c1.value.items[0].no === '2026000560' && /지역 '부산'/.test(c1.value.conflict), c1.value);
  const c2 = await R({ no: '2026000560', name: '롯데캐슬' });
  check('③ 번호와 단지 이름이 다르면 확인 문장', c2.ok && c2.value.items[0].no === '2026000560' && /단지 이름 '롯데캐슬'/.test(c2.value.conflict), c2.value);
  const a1 = await R({ name: '문래', region: '서울' });
  check('④ 이름 + 지역은 AND(부산 문래 리버뷰 안 섞임)', a1.ok && a1.value.items.map(x => x.no).join() === '2026000560', a1.value.items.map(x => x.no));
  const a2 = await R({ name: '문래', region: '대구' });
  check('④ 이름은 있는데 지역이 다르면 확인 문장', !a2.ok && /'대구'에는 없어요/.test(a2.value.msg), a2);
  const a6 = await R({ region: '대구' });
  check("④ '대구'가 해운대구에 걸리지 않음(낱말 앞부분만)", !a6.ok, a6.value);
  const a3 = await R({ region: '부산광역시 해운대구' });
  check('④ 시·도 전체 이름 + 구', a3.ok && a3.value.items.map(x => x.no).join() === '2026000503', a3.value.items.map(x => x.no));
  const a4 = await R({ region: '서울' });
  check('⑤ 서울 7곳 중 최근 5곳 · 몇 곳 중 몇 곳인지', a4.ok && a4.value.found === 7 && a4.value.shown === 5 && /7곳 중/.test(a4.value.more), a4.value);
  const a5 = await R({ name: '문래' });
  check('④ 이름만이면 두 곳 다(서로 다른 지역)', a5.ok && a5.value.found === 2, a5.value);
  console.log(`cy_special 공고 식별(engine #551 1번): ${pass}개 통과, ${fail}개 실패`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('시험 오류', e); process.exit(1); });
