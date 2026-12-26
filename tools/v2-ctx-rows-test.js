/* 순위 결과(nonres_rank rows)가 다음 턴 <직전 답의 집예보 자료>에 남는지 — 운영 v2 12/26 화순 10턴 '후보 상세 숫자가 없어 순위를 다시 제시할 수 없어요'·'각 거래가가 남아 있지 않아' */
const V2 = require('../assets/assistant-v2.js'), LLM = require('../assets/llm-gateway.js'), AT = require('../assets/assistant-tools.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 600)); } };
/* 가상 자료(실제 거래 아님) — 지번 가림 확인용 지번도 가상 */
const ROWS = ['1. 가상군 가상면 시험리 — 제1종근린생활 · 용도지역 제1종일반주거 — 대지 281㎡ · 건물(연면적) 131.9㎡ — 4,500만 원 (대지 3.3㎡당 53만 원) — 2026.01.23 계약 · 1984년 준공 — 현황: 대지 3.3㎡당 53만 원 / 확인할 점: 준공 30년 넘음',
  '2. 가상군 가상면 예시리 0-0 — 제2종근린생활 — 대지 747㎡ · 건물(연면적) 98㎡ — 1억 2,000만 원 (대지 3.3㎡당 53만 원) — 2026.09.23 계약 · 2014년 준공'];
const sent = []; let k = 0;
const TL = { NAMES: Object.keys(AT.TOOLS), TOOLS: AT.TOOLS, run: async c => ({ ok: true, value: { head: '화순군 꼬마빌딩 투자 검토 후보', rows: ROWS.slice() } }) };
const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true }; sent.push(JSON.parse(JSON.stringify(b)));
  if (k++ === 0) return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: [{ call_id: 'c1', name: 'nonres_rank', arguments: JSON.stringify({ region: '화순군', kind: 'building', kkoma: 'y', price_max: 30000 }) }] };
  return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: '화순군 후보예요. 1위 시험리 4,500만 원이에요.' }; } });
(async () => {
  const H = V2.create({ gw, E: {}, TL });
  const r1 = await H.handle('화순군 꼬마빌딩 3억 이하 추천', null, { turns: [] });
  const bot = r1.msgs[0].hy.t;
  await H.handle('연 5% 수익률이면 월 순수입은?', null, { turns: [{ r: 'u', t: '화순군 꼬마빌딩 3억 이하 추천' }, { r: 'b', t: bot }] });
  const s2 = JSON.stringify(sent[sent.length - 1]);
  t(/줄\(도구 값 — 순위·금액은 이대로\)/.test(s2) && /4,500만 원/.test(s2) && /1억 2,000만 원/.test(s2), '다음 턴 자료에 순위 줄(금액)', s2.slice(0, 400));
  t(!/0-0/.test(s2), '지번 모양은 가림', s2.match(/예시리[^|]{0,20}/));
  t(/price_max/.test(s2) && /kkoma/.test(s2), '조건(price_max·kkoma)도 이어짐');
  t(!/현황: 대지/.test(s2), '현황 꼬리는 빼서 짧게');
  console.log(`v2-ctx-rows: ${ok} ok, ${bad} fail`); if (bad) process.exit(1);
})();
