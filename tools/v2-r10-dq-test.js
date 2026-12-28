/* v2 10회차 대화 품질: DQ3 기준 문장·1위 심층(l002·l102·l152·l043·l120·r1-3) · DQ6 이어 묻기 단추(앞 말 종류) · DQ7 '전세 끼고' 전월세 바로가기(r3-3) */
const fs = require('fs'), path = require('path');
const V2 = require('../assets/assistant-v2.js'), LLM = require('../assets/llm-gateway.js'), AT = require('../assets/assistant-tools.js'), G = require('../assets/guide-core.js');
const IX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'gwangju-index.json'), 'utf8'));
const sggList = Object.keys(IX.sgg).map(c => { const g = IX.sgg[c], sd = IX.sido.find(x => x.name === g.sido) || {}; return { code: c, name: g.name, sido: g.sido, short: sd.short || '' }; })
  .concat([{ code: '28177', name: '미추홀구', sido: '인천광역시', short: '인천' }, { code: '27290', name: '달서구', sido: '대구광역시', short: '대구' }, { code: '30200', name: '유성구', sido: '대전광역시', short: '대전' }, { code: '50130', name: '서귀포시', sido: '제주특별자치도', short: '제주' }]);
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 700)); } };
/** 가짜 서버: script = 차례마다 { calls:[[이름, 인자]] } 또는 { final:'글' } 또는 { fail:'why' } */
function mkGw(script, log) { let k = 0;
  return LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true }; log.push(b);
    const s = script[Math.min(k++, script.length - 1)];
    if (s.fail) return { ok: false, why: s.fail };
    if (s.calls) return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: s.calls.map((c, i) => ({ call_id: `c${k}_${i}`, name: c[0], arguments: JSON.stringify(c[1]) })) };
    return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: s.final || '답이에요.' }; } }); }
function mk(script, res, o) { const seen = [], bodies = [];
  const TL = { NAMES: Object.keys(AT.TOOLS), TOOLS: AT.TOOLS, run: async c => { seen.push([c.tool, JSON.parse(JSON.stringify(c.args))]); return res ? res(c) : { ok: true, value: { head: 'ok', rows: ['1. 가'] } }; } };
  const E = { G, sggList, sidoList: IX.sido, today: '2026-12-28' };
  const A = V2.create(Object.assign({ gw: mkGw(script, bodies), E, TL, retryMs: 0 }, o || {}));
  return { A, seen, bodies, ask: async (q, info) => { const r = await A.handle(q, null, info || {}); return { r, hy: r && r.msgs && r.msgs[0] && r.msgs[0].hy, trace: r && r.trace }; } }; }
const AS = require('../assets/asst-style.js'), AV = require('../assets/asst-view.js');
(async () => {
  const ROW = '1. 강남구 자곡동 — 공장 · 용도지역 준주거 — 건물 90.8㎡ · 8층 — 8억 3,000만 원 (건물 3.3㎡당 3,020만 원) — 2026.11.05 계약 · 2017년 준공';
  const res = () => ({ ok: true, value: { head: '서울 강남구 ~40억 원 공장·창고 건물 3.3㎡당 가격 낮은 거래 5건', rows: [ROW, '2. 강남구 자곡동 — 공장 — 건물 62.8㎡ — 6억 3,500만 원 (건물 3.3㎡당 3,344만 원) — 2026.08.14 계약', '3. 강남구 신사동 — 창고시설 — 건물 108.9㎡ — 11억 1,635만 원 (건물 3.3㎡당 3,389만 원) — 2026.04.17 계약'], total: 5 } });
  { const M = mk([{ calls: [['nonres_rank', { kind: 'factory', region: '강남구', price_max: 400000, metric: 'value', n: 5 }]] }, { final: '강남구 공장·창고 최근 1년 거래는 5건이었어요.\n\n**1위 자세히**\n\n자곡동 첫 후보는 2017년 준공 공장이에요.' }], res);
    const x = await M.ask('사십 억으로 서울 강남구 공장 투자하면 괜찮을까?'), p0 = String(x.hy.t).split(/\n\s*\n/)[0];
    t(/3\.3㎡당 가격 낮은 순 기준으로 골랐어요/.test(p0) && !/낮은 거래 5건 조건/.test(x.hy.t), "기준 문장: '… 낮은 거래 5건 조건' → '… 낮은 순 기준으로 골랐어요'", p0);
    t(/특히 1위\(강남구 자곡동\)는 건물 90\.8㎡ · 8층 · 8억 3,000만 원 \(건물 3\.3㎡당 3,020만 원\) · 2026\.11\.05 계약 · 2017년 준공이에요\./.test(p0), '1위 심층 한 문장(도구 줄 값 그대로)을 첫 문단에', p0); }
  { const M = mk([{ calls: [['nonres_rank', { kind: 'factory', region: '강남구', price_max: 400000 }]] }, { final: '강남구 공장 거래는 5건이에요. 특히 1위 자곡동은 8억 3,000만 원, 건물 90.8㎡로 가장 저렴해요.' }], res);
    const x = await M.ask('사십 억으로 서울 강남구 공장 투자하면 괜찮을까?'); t(!/특히 1위\(/.test(x.hy.t), '이미 1위를 숫자로 설명했으면 붙이지 않음', x.hy.t); }
  /* DQ6: 이번 말에 종류가 없는 이어 묻기 — 앞 사용자 말의 종류로 이어 묻기 단추 */
  { const D = AS.dqFix('연간 임대수입 ÷ 매입가격 × 100이에요.', '연 수익률 계산식만 설명', [{ tool: 'calc_card', args: { q: 'x' }, r: { ok: true } }], { ctx: '광주광역시 용봉동 다가구 매매 4억 7천 이하' });
    t(D.quick && D.quick.length && /월세 수익률|최근 1년|전세 시세/.test(D.quick.map(x => x[1]).join(' ')), '앞 말이 다가구면 다가구 이어 묻기 단추', D);
    const D2 = AS.dqFix('계산할 수 없어요.', '면적당 가격, 면적 없으면 계산 안 해', [{ tool: 'calc_card', args: {}, r: { ok: false } }], { ctx: '동홍동 토지 매매 최근 2년 3억 이하' });
    t(D2.quick && /용도지역|개발 계획/.test(D2.quick.map(x => x[1]).join(' ')), '도구가 실패해도 앞 말이 토지면 토지 이어 묻기 단추', D2); }
  /* DQ7: '전세 끼고 사면 내 돈은 얼마 들어?' → 전월세 시세 바로가기도 */
  { const L = AV.shortcuts([{ tool: 'closing_costs', args: { price: 50000 }, r: { ok: true } }], '전세 끼고 사면 내 돈은 얼마 들어?', { G, sggList, sidoList: IX.sido });
    t(L.some(l => l.t === '전월세 시세' && /^jeonse\//.test(l.href)) && L.some(l => l.t === '취득세 계산기'), "'전세 끼고' 질문 → 전월세 시세 + 취득세 계산기", L);
    const L2 = AV.shortcuts([{ tool: 'acq_tax', args: { price: 50000 }, r: { ok: true } }], '5억 아파트 취득세 얼마야?', { G, sggList, sidoList: IX.sido });
    t(!L2.some(l => l.t === '전월세 시세'), '그냥 취득세 질문에는 전월세 바로가기 없음', L2); }
  console.log(`v2-r10-dq: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
})();
