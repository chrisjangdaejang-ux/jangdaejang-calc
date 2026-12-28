/* 물은 거래 종류 지키기(12/26 P0 '은마 아파트 요즘 전세 거래 얼마에 돼?'에 매매 34억·16건, 이어 '전세 계약 몇 건?'에 매매 16건을 전세라고 답함)
   ① recent_trades: 같은 평형 전세·월세 실제 계약 통계(구 전월세 자료 마지막 계약일부터 3개월·1년, 신규·갱신, 마지막 계약) → jeonseHead·wolseHead
   ② v2 화면: 전세·월세를 물었는데 도구 표가 매매 거래 표뿐이면 붙이지 않음 */
const AT = require('../assets/assistant-tools.js'), M = require('../assets/mine-core.js'), A = require('../assets/ask-core.js'), V2 = require('../assets/assistant-v2.js'), LLM = require('../assets/llm-gateway.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 500)); } };
const months = ['202609', '202610', '202611', '202612'];
const pu = ['99991', '가동', '시험아파트', '84㎡대', 84, 9, [2, 300000, 310000, 320000, 330000], 0, '1', 0, 0, [[20261120, 84, 5, 330000, 0], [20261010, 84, 3, 320000, 0], [20260930, 84, 8, 310000, 0]]];
const rent = { m0: 202601, to: '202612', last: '20261224', rlast: '20261224', units: [['가동', '시험아파트', '84㎡대', '1', 0, 0, 0, [0, 70000], 0, 0,
  [[20261001, 84, 8, 60000, 0, 1], [20250920, 84, 5, 78000, 0, 0], [20260601, 84, 5, 80000, 0, 0], [20260301, 84, 2, 76000, 0, 0], [20260921, 84, 9, 40000, 110, 0]], {}]] };
const E = { M, A, months, dataAt: 'x', sggName: () => '시험구', loadUnits: async () => [pu], loadRent: async () => rent, loadAux: async () => null };
(async () => {
  const o = await AT.TOOLS.recent_trades.run({ danji: { code: '99991', dong: '가동', apt: '시험아파트', jibun: '1' }, area: 84 }, E), v = (o && o.value) || {};
  t(/전세 최근 1년\(2025\.12\.25~2026\.12\.24 계약\) 신규 계약 2건/.test(v.jeonseHead || '') && /최근 3개월은 (거래가 없어|신규 계약이 없어\(갱신 \d+건\))/.test(v.jeonseHead || ''), '전세 기간 = 구 전월세 계약 마지막 날(rlast 12.24)부터, 3개월 신규 0건이면 1년(기간 공통 규칙)', v.jeonseHead);
  t(/신규 계약 2건 가운데값 7억 8,000만 원/.test(v.jeonseHead || '') && /갱신 포함 3건 7억 6,000만 원\(참고\)/.test(v.jeonseHead || '') && /마지막 전세 계약 2026\.10\.01 6억 원\(갱신\)/.test(v.jeonseHead || ''), '전세 대표값 = 신규 계약(rep-core rentRep · 지도와 같음), 갱신 포함은 참고 · 마지막 계약', v.jeonseHead);
  t(/월세 최근 1년\(2025\.12\.25~2026\.12\.24 계약\) 신규 계약 1건 가운데값 보증금 4억 원 · 월 110만 원/.test(v.wolseHead || '') && /마지막 월세 계약 2026\.09\.21/.test(v.wolseHead || ''), '월세 따로(3개월 0건·마지막 계약)', v.wolseHead);
  t(/전세를 물으면 jeonseHead/.test(v.use || ''), 'AI 에게 물은 거래 종류의 첫 줄을 쓰라고', v.use);
  /* ② v2 화면 표 */
  const sale = { cap: '가동 시험아파트 · 84㎡대 아파트 기간별 거래 수·중간값', head: ['기간(계약일)', '거래 수', '거래가 중간값'], rows: [['최근 1개월', '1건', '33억']] };
  const TL = { NAMES: ['recent_trades'], TOOLS: { recent_trades: AT.TOOLS.recent_trades }, run: async () => ({ ok: true, value: { head: 'h', jeonseHead: 'j' }, tradeTables: [sale] }) };
  let k = 0; const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true };
    if (!k++) return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: [{ call_id: 'c0', name: 'recent_trades', arguments: JSON.stringify({ danji: { code: '99991', dong: '가동', apt: '시험아파트' } }) }] };
    return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: '전세 답' }; } });
  const r = await V2.create({ gw, E: {}, TL }).handle('시험아파트 요즘 전세 거래 얼마에 돼?', null, { turns: [] });
  t(r && r.msgs && !(r.msgs[0].hy.tradeTables || []).length, '전세 질문에 매매 거래 표를 붙이지 않음', r && r.msgs && r.msgs[0].hy.tradeTables);
  k = 0; const r2 = await V2.create({ gw, E: {}, TL }).handle('시험아파트 매매 시세', null, { turns: [] });
  t(r2 && r2.msgs && (r2.msgs[0].hy.tradeTables || []).length === 1, '매매 질문에는 그대로', r2 && r2.msgs && r2.msgs[0].hy.tradeTables);
  console.log(`v2-rent: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);   // 응답 시간 재기 타이머가 남아 끝나지 않으므로 직접 끝냄
})();
