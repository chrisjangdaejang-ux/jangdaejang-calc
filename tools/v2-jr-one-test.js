/* 10회차 c0-3: 지역 전세가율은 한 정의로 — 시세 카드(market_lookup)도 region_lease 와 같은 계산(asst-view leaseStats — 같은 건물·평형 짝)을 먼저 씀(값이 없을 때만 예전 색인 값) */
const runner = require('./assistant-eval/run.js'), AV = require('../assets/asst-view.js');
(async () => {
  let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
  const L0 = AV.leaseStats; let seen = null;
  AV.leaseStats = async (kind, a) => { seen = [kind, a.region]; return { mode: 'stat', empty: false, o: { ratio: 58.7, rb: 24 } }; };
  const r = await runner.converse(['송파구 아파트 전세 시세'], runner.envOf(), null), a = r.text.slice(r.per.at(-1).start);
  t(seen && seen[0] === 'apt' && /송파/.test(seen[1]) && /전세가율\(같은 건물 짝\)\s*58\.7%/.test(a) && /같은 건물·평형 매매·전세 짝 24곳/.test(a), '시세 카드 전세가율 = region_lease 계산(58.7%·짝 24곳)', { seen, a: a.slice(0, 400) });
  AV.leaseStats = async () => ({ mode: 'stat', empty: true, o: {} });
  const r2 = await runner.converse(['송파구 아파트 전세 시세'], runner.envOf(), null), a2 = r2.text.slice(r2.per.at(-1).start);
  t(/전세가율\(같은 단지·평형 짝\)\s*\d/.test(a2), '같은 건물 짝 값이 없으면 예전 값(같은 단지·평형 짝)', a2.slice(0, 300));
  AV.leaseStats = L0;
  console.log(`v2-jr-one: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
