/* v1 후보 이어 묻기(12/26 운영 20턴 시험): node tools/v1-cand-test.js — '그 중 전세가율 낮은 곳'(조건표에 표 값 순위) · '거기 실거래'(후보 동·평형) */
'use strict';
const HY = require('../assets/assistant-hybrid.js'), T = require('../tax/tax-engine.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x !== undefined ? JSON.stringify(x).slice(0, 600) : ''); } };
(async () => {
  const items = [{ apt: '대림', dong: '좌동', code: '26350', area: 59.9, price: 45000, jr_pct: 60.2, trades6: 9 }, { apt: '대동타운', dong: '좌동', code: '26350', area: 59.4, price: 42000, jr_pct: 54, trades6: 16 }, { apt: '두산1차', dong: '반여동', code: '26350', area: 59.8, price: 39000, jr_pct: 55 }];
  const reqs = []; const calls = [];
  let step = 0;
  const gw = { cfg: { on: true, provider: 'server' }, state: { srvLive: true }, adapter: () => ({ ready: () => true }), plan: async () => ({ ok: false }),
    chat: async (req, run) => { reqs.push(req);
      if (step === 0) { const r = { ok: true, value: { head: '후보', items } }; return { ok: true, text: '해운대구 5억 이하 후보예요.', live: true, rounds: 1, results: [{ tool: 'budget_search', args: {}, r }] }; }
      const seen = {}; const run2 = async (n, a) => { seen[n] = a; return { ok: false, why: 'nodata' }; };
      calls.push(seen); return { ok: true, text: '대동타운 최근 거래예요.', live: true, rounds: 1, results: [] }; } };
  const E = { T, today: '2026-12-26' };
  const H = HY.create({ gw, E });
  await H.handle('부산 해운대구 아파트 5억 이하로 추천해줘', null, { first: 1, live: true, turns: [] });
  step = 1;
  await H.handle('그 중에 전세가율 낮은 곳은?', null, { first: 1, live: true, turns: [{ r: 'u', t: '부산 해운대구 아파트 5억 이하로 추천해줘' }, { r: 'b', t: '해운대구 5억 이하 후보예요.' }] });
  const ct = String((reqs[1] || {}).ctab || '');
  t(/후보 전세가율 낮은 순\(표와 같은 값[^)]*\): 대동타운 54% < 두산1차 55% < 대림 60\.2%/.test(ct), '다음 턴 조건표에 표 값 그대로 전세가율 순위', ct.slice(0, 400));
  t(/대동타운\(좌동 · 전용 59\.4㎡/.test(ct), '후보 이름·동·전용면적', ct.slice(0, 300));
  t(/거래 많은 순\(표와 같은 값\): 대동타운 16건 > 대림 9건/.test(ct), '후보 6개월 거래 많은 순', ct.slice(0, 500));
  console.log(`v1-cand: ${ok} ok, ${bad} fail`);
  if (bad) process.exit(1);
})();
