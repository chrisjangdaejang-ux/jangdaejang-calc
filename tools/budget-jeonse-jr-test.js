/* 전세 후보 전세가율(메인 12/26): 같은 단지·같은 평형 매매·전세를 같은 기간으로 — 공용 price-sheet jrCalc(지도 카드·내 집·recent_trades 와 같은 함수)
   시·군·구 시세 파일(개별 매매 거래)이 있을 때만 · 없으면 칸 없음(지어내지 않음) */
'use strict';
const fs = require('fs'), path = require('path');
const FX = p => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'asst-budget', p), 'utf8'));
const TL = require('../assets/assistant-tools.js'), M = require('../assets/mine-core.js'), PS = require('../assets/price-sheet.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x !== undefined ? JSON.stringify(x).slice(0, 500) : ''); } };
const ix = FX('index.json');
const base = { ix, M, loadSido: async s => FX(s + '.json').units, loadNR: async (f, c) => { try { return FX('rent/' + c + '.json'); } catch (e) { return null; } }, loadAux: async p => { try { return FX(p + '.json'); } catch (e) { return null; } } };
const A = { deal: 'jeonse', max: 150000, min: 100000, region: '강남구' };
(async () => {
  const r0 = await TL.run({ id: 'b', tool: 'budget_search', args: A }, base);
  const it0 = (r0.value || {}).items || [];
  t(r0.ok && it0.length && it0.every(i => i.jr_pct == null), '시세 파일이 없으면 전세가율 칸 없음(지어내지 않음)', it0.slice(0, 2));
  /* 첫 후보 단지·평형에 그 전세 계약과 같은 기간 매매 거래를 넣은 시세 파일 */
  const top = it0[0], rent = FX('rent/' + top.code + '.json').units.find(u => u[0] === top.dong && u[1] === top.apt && (u[3] || '') === (top.jibun || '') && u[2] === top.band);
  const dates = (rent[10] || []).filter(x => !(x[4] > 0)).map(x => +x[0]).sort((p, q) => q - p);
  const sido = FX('s00.json').units.filter(u => u[0] === top.code).map(u => u.slice());
  const ub = sido.find(u => u[1] === top.dong && u[2] === top.apt && String(u[8] || '') === String(top.jibun || '') && u[3] === top.band);
  ub[11] = dates.slice(0, 5).map(d => [d, +ub[4], 5, Math.round(top.price / 0.8), 0]);
  const E = Object.assign({}, base, { loadUnits: async c => c === top.code ? sido : null });
  const r1 = await TL.run({ id: 'b', tool: 'budget_search', args: A }, E);
  const it1 = ((r1.value || {}).items || []).find(i => i.apt === top.apt && i.band === top.band);
  const jc = PS.jrCalc(ub, sido, rent[10]);
  t(it1 && jc && it1.jr_pct === Math.round(jc.r * 1000) / 10 && /전세 가운데값 .* ÷ 매매 가운데값/.test(it1.jr_basis || ''), '전세가율 = 공용 jrCalc 값 그대로 + 근거 한 줄', { it1, jc });
  console.log(`budget-jeonse-jr: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
})();
