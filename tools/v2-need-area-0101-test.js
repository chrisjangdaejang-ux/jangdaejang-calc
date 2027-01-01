/* 내 비서 v2 — 매물 가격 확인에서 '면적을 먼저 물어요(need area)'가 지역 가운데값 비교로 바뀌지 않는지. 실행: node tools/v2-need-area-0101-test.js
   1/1 #1022 ChatGPT HOLD: price_check 가 건물을 찾고 면적만 모를 때 { ok:false, why:'need', need:['area'], value.bldg } 를 돌려주는데,
   assistant-v2 의 '건물을 특정하지 못하면 같은 지역 가운데값과 견줌' 분기가 그것을 ok:true 지역 비교(예: 현대판테온I +361.5%)로 바꿔 질문이 사라졌음.
   고침: need area + bldg 면 그 분기를 건너뜀. 건물을 못 찾은 경우(notfound)의 지역 참고는 그대로.
   실제 assistant-v2.create().handle() · 실제 price_check(asst-tool-check) · 실제 check-core. LLM 만 스텁(도구를 한 번 부르고 결과를 그대로 받음),
   area_trades 는 성공(지역 가운데값 있음)·실패 두 가지 모의. 건물 거래 줄은 tools/check-area-guess-0101-cases.json(공개 자료) 과 범어 더 리브스퀘어. */
'use strict';
const CK = require('../assets/check-core.js'), X = require('../assets/asst-tool-check.js'), V = require('../assets/assistant-v2.js');
let ok = 0, bad = 0;
const check = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) ok++; else { bad++; console.log('✗', name, '\n   받음', g, '\n   기대', w); } };
const LIV = { d: '범어동', n: '범어 더 리브스퀘어', by: 2020, a: 52.2, t: [[20261127, 49.74, 7, 15000, 0, 1], [20260403, 52.17, 11, 19700, 0, 0], [20260205, 52.17, 8, 19800, 0, 0], [20251102, 52.17, 7, 16000, 0, 0], [20250526, 52.17, 6, 13370, 0, 1], [20250417, 52.17, 12, 19000, 0, 0], [20250120, 38.67, 15, 21000, 1, 1], [20240423, 52.17, 11, 20000, 0, 1], [20240215, 52.17, 14, 19800, 0, 1]] };
const CASES = [{ nm: LIV.n, isO: true, code: '27260', region: '대구 수성구', vto: '202612', price: 20700, floor: 7, u: LIV }]
  .concat(require('./check-area-guess-0101-cases.json').filter(c => c.isO).map(c => Object.assign({ code: { '대치 클래시아': '11680', '파밀리에 펄시티': '26350', '현대판테온I오피스텔': '41135' }[c.nm], region: { '대치 클래시아': '서울 강남구', '파밀리에 펄시티': '부산 해운대구', '현대판테온I오피스텔': '경기 성남시 분당구' }[c.nm] }, c)));

async function one(c, areaOk, area, name) {
  const doc = { to: c.vto, units: [c.u] };
  const a = Object.assign({ kind: 'offi', region: c.region, code: c.code, dong: c.u.d, name: name || c.u.n, price: c.price, floor: c.floor }, area ? { area } : {});
  const E = { CK, loadAux: async p => (/^offi\//.test(p) ? doc : null), today: '2027-01-01' };
  const TL = { TOOLS: { price_check: X.DEFS.price_check, area_trades: { args: {} } }, NAMES: ['price_check', 'area_trades'],
    run: async (call, e) => call.tool === 'price_check' ? X.DEFS.price_check.run(call.args, e) : areaOk ? { ok: true, tradeTables: [{ sum: { med: 23150, n: 110 } }], asOf: '2026년 동 실거래(시험 모의)', value: { rows: [] } } : { ok: false, why: 'nodata' } };
  let got = null;
  const gw = { chat: async (_, run) => { got = await run('price_check', a); return { ok: true, text: '확인했어요.', results: [{ tool: 'price_check', args: a, r: got }], won: 0 }; } };
  await V.create({ E, TL, gw, facts: false }).handle(`${c.region} ${c.u.d} 오피스텔 ${c.u.n} ${c.floor}층 ${c.price}만원`, null, {});
  return got;
}
(async () => {
  for (const c of CASES) {
    for (const areaOk of [true, false]) {
      const r = await one(c, areaOk);
      check(`${c.nm} · 지역 값 ${areaOk ? '있음' : '없음'}: 면적을 물음(지역 비교로 안 바뀜)`, r && [r.ok, r.why, r.need, !!(r.value && r.value.fallback)], [false, 'need', ['area'], false]);
      check(`${c.nm} · 지역 값 ${areaOk ? '있음' : '없음'}: 후보 면적·질문 전달`, !!(r && r.value && Array.isArray(r.value.areas) && r.value.areas.length >= 2 && r.ask && /다른 면적/.test(r.ask.t)), true);
    }
    const rA = await one(c, true, c.real || 52.17);
    check(`${c.nm} · 면적을 말하면 그 건물 거래로 판정(ok)`, !!(rA && rA.ok && !(rA.value && rA.value.fallback)), true);
  }
  /* 건물을 못 찾으면(notfound) 지역 참고는 예전처럼 */
  const rN = await one(CASES[0], true, 0, '없는건물이름테스트');
  check('건물을 못 찾으면 지역 가운데값 참고(fallback area) 그대로', !!(rN && rN.ok && rN.value && rN.value.fallback === 'area'), true);
  console.log(`v2-need-area-0101: ${ok}/${ok + bad} 통과`);
  if (bad) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });
