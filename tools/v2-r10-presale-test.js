/* v2 10회차 분양권 반례(qa0110·qa0210·qa0410·qa0810): '분양권 최근 1년 실제 거래, 기존 아파트 매매와 분리해서' → 분양권 자료로만 답하고 화면 표도 분양권 표 */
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
const outsOf = bodies => [].concat(...bodies.map(b => (b.items || []).filter(i => i.type === 'function_call_output').map(i => { try { return JSON.parse(i.output); } catch (e) { return {}; } })));
(async () => {
  const PRE = { ok: true, value: { head: '월성동에는 공개 자료에 최근 신고된 거래가 없어 대구 달서구 전체로 보여 드려요. 달서구 · 분양권·입주권 기간별 거래 수·중간값', rows: ['r'] }, asOf: '최근 1년 2025.12.19~2026.12.18 계약',
    tradeTables: [{ cap: '달서구 · 분양권·입주권 기간별 거래 수·중간값', head: ['기간(계약일)', '거래 수', '거래가 중간값', '전용 기준 3.3㎡당 중간값'], rows: [['최근 1년\n2025.12.19~2026.12.18', '166건\n직거래 27건 포함', '5억 8,521만 원\n166건 기준', '2,262만 원']], months: [12, 1, 3, 6], fold: 1 }] };
  const APT = { ok: true, value: { head: '달서구 월성동 · 아파트 기간별 거래 수·중간값', rows: ['r'] }, asOf: '최근 1년 2025.12.25~2026.12.24 계약',
    tradeTables: [{ cap: '달서구 월성동 · 아파트 기간별 거래 수·중간값', head: ['기간(계약일)', '거래 수', '거래가 중간값'], rows: [['최근 1년\n2025.12.25~2026.12.24', '707건', '4억 1,000만 원\n707건 기준']], months: [12], fold: 1 }] };
  const res = c => c.tool === 'area_trades' ? (c.args.kind === 'presale' ? PRE : APT) : { ok: false, why: 'nomatch' };
  const Q = '대구 달서구 월성동 아파트 분양권 최근 1년 실제 거래, 면적·날짜·가격을 기존 아파트 매매와 분리해서 보여줘.';
  { const M = mk([{ calls: [['area_trades', { kind: 'presale', deal: 'sale', region: '대구 달서구', dong: '월성동', months: 12 }]] }, { calls: [['area_trades', { kind: 'apt', deal: 'sale', region: '대구 달서구', dong: '월성동', months: 12 }]] }, { final: '월성동 분양권 실거래를 최근 1년 기준으로 확인해 기존 아파트 매매와 나눠 볼게요.\n\n분양권은 달서구 전체 자료예요.' }], res);
    const x = await M.ask(Q);
    t(!M.seen.some(s => s[0] === 'area_trades' && s[1].kind === 'apt'), '분양권 질문: 기존 아파트 매매(area_trades apt)는 조회하지 않음', M.seen);
    const o = outsOf(M.bodies).find(z => z.why === 'use_tool'); t(o && /분양권·입주권/.test(o.value.msg), "막은 호출에 '분양권 자료로 답' 안내", outsOf(M.bodies));
    t(x.hy && Array.isArray(x.hy.tradeTables) && /분양권/.test(x.hy.tradeTables[0].cap) && !x.hy.tradeTables.some(g => /아파트 기간별/.test(g.cap)), '화면 표 = 분양권 표', x.hy && x.hy.tradeTables);
    const p0 = String(x.hy.t).split(/\n\s*\n/).slice(0, 2).join(' ');
    t(/166건/.test(p0) && /5억 8,521만 원/.test(p0) && !/707건|4억 1,000만/.test(x.hy.t), '첫 문단에 분양권 맨 위 기간 줄(166건·5억 8,521만 원) — 기존 아파트 값 없음', x.hy.t); }
  { const M = mk([{ calls: [['area_trades', { kind: 'presale', deal: 'sale', region: '대구 달서구', months: 12 }], ['area_trades', { kind: 'apt', deal: 'sale', region: '대구 달서구', months: 12 }]] }, { final: '분양권과 기존 아파트를 비교했어요.' }], res);
    await M.ask('대구 달서구 분양권이랑 기존 아파트 매매 가격 비교해 줘');
    t(M.seen.some(s => s[0] === 'area_trades' && s[1].kind === 'apt'), '비교를 물으면 기존 아파트도 조회', M.seen); }
  { const M = mk([{ calls: [['area_trades', { kind: 'apt', deal: 'sale', region: '대구 달서구' }]] }, { final: '아파트 거래예요.' }], res); await M.ask('대구 달서구 아파트 최근 거래');
    t(M.seen.some(s => s[0] === 'area_trades' && s[1].kind === 'apt'), '분양권 말이 없으면 아파트 그대로', M.seen); }
  console.log(`v2-r10-presale: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
})();
