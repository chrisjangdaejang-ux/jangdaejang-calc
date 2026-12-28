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
    /* 12/28 ChatGPT HOLD #919: 호출은 막지 않음(AI 가 고른 도구 그대로) — 대신 기존 아파트 결과에 '섞지 말라' 안내, 표·숫자 근거는 분양권만 */
    t(M.seen.some(s => s[0] === 'area_trades' && s[1].kind === 'apt') && !outsOf(M.bodies).some(z => z.why === 'use_tool'), '분양권 질문: AI 가 고른 기존 아파트 조회도 막지 않음(가로채기 없음)', M.seen);
    const o = outsOf(M.bodies).find(z => z.value && z.value.scope_note); t(o && /분양권·입주권 거래만/.test(o.value.scope_note), "기존 아파트 결과에 '분양권 자료로 답·섞지 말기' 안내", outsOf(M.bodies));
    t(x.trace && x.trace.tools.indexOf('area_trades') >= 0 && !(x.hy.links || []).some(l => /707/.test(l.t || '')), '이번 답 근거에서 기존 아파트 자료 뺌', x.trace);
    t(x.hy && Array.isArray(x.hy.tradeTables) && /분양권/.test(x.hy.tradeTables[0].cap) && !x.hy.tradeTables.some(g => /아파트 기간별/.test(g.cap)), '화면 표 = 분양권 표', x.hy && x.hy.tradeTables);
    const p0 = String(x.hy.t).split(/\n\s*\n/).slice(0, 2).join(' ');
    t(/166건/.test(p0) && /5억 8,521만 원/.test(p0) && !/707건|4억 1,000만/.test(x.hy.t), '첫 문단에 분양권 맨 위 기간 줄(166건·5억 8,521만 원) — 기존 아파트 값 없음', x.hy.t); }
  { const M = mk([{ calls: [['area_trades', { kind: 'presale', deal: 'sale', region: '대구 달서구', months: 12 }], ['area_trades', { kind: 'apt', deal: 'sale', region: '대구 달서구', months: 12 }]] }, { final: '분양권과 기존 아파트를 비교했어요.' }], res);
    await M.ask('대구 달서구 분양권이랑 기존 아파트 매매 가격 비교해 줘');
    t(M.seen.some(s => s[0] === 'area_trades' && s[1].kind === 'apt'), '비교를 물으면 기존 아파트도 조회', M.seen); }
  { const M = mk([{ calls: [['area_trades', { kind: 'apt', deal: 'sale', region: '대구 달서구' }]] }, { final: '아파트 거래예요.' }], res); await M.ask('대구 달서구 아파트 최근 거래');
    t(M.seen.some(s => s[0] === 'area_trades' && s[1].kind === 'apt'), '분양권 말이 없으면 아파트 그대로', M.seen); }
  /* ===== 12/28 ChatGPT 독립 QA HOLD #919 반례 7건 + 같은 계열(제외·말고·아닌·둘 다·각각·비교·함께, 매매·전세·거래량, 다른 지역) ===== */
  { const P = { kind: 'presale', deal: 'sale', region: '대구 달서구', dong: '월성동', months: 12 }, A = { kind: 'apt', deal: 'sale', region: '대구 달서구', dong: '월성동', months: 12 }, AR = Object.assign({}, A, { deal: 'rent' }), TV = { kind: 'apt', region: '대구 달서구', months: 12 };
    const res2 = c => c.tool === 'trade_volume' ? { ok: true, value: { head: '달서구 아파트 최근 1년 거래량 3,210건', rows: ['r'] } } : res(c);
    const CASES = [
      ['대구 달서구 월성동 분양권은 제외하고 일반 아파트 매매 최근 1년 실거래 보여줘', [['area_trades', A]], ['apt'], 'apt'],
      ['대구 달서구 월성동 입주권 말고 기존 아파트 최근 1년 매매 실거래 보여줘', [['area_trades', A]], ['apt'], 'apt'],
      ['대구 달서구 월성동 분양권과 기존 아파트 매매 최근 1년 거래를 각각 보여줘', [['area_trades', P], ['area_trades', A]], ['presale', 'apt'], 'both'],
      ['대구 달서구 월성동 분양권이랑 기존 아파트 매매 둘 다 보여줘', [['area_trades', P], ['area_trades', A]], ['presale', 'apt'], 'both'],
      ['대구 달서구 분양권 제외한 일반 아파트 매매 최근 1년 거래량 알려줘', [['trade_volume', TV]], ['apt'], ''],
      ['대구 달서구 월성동 분양권 말고 기존 아파트 전세 실거래 알려줘', [['area_trades', AR]], ['apt'], ''],
      ['대구 달서구 월성동 분양권이 아닌 준공 아파트 매매 가격 알려줘', [['area_trades', A]], ['apt'], 'apt'],
      /* 변형 */
      ['대구 달서구 월성동 분양권 빼고 아파트 매매만 최근 1년', [['area_trades', A]], ['apt'], 'apt'],
      ['대구 달서구 월성동 분양권·입주권 없이 일반 아파트 매매 실거래', [['area_trades', A]], ['apt'], 'apt'],
      ['대구 달서구 월성동 분양권하고 아파트 매매 함께 보여줘', [['area_trades', P], ['area_trades', A]], ['presale', 'apt'], 'both'],
      ['대구 달서구 월성동 아파트 매매와 분양권 거래 차이 알려줘', [['area_trades', A], ['area_trades', P]], ['presale', 'apt'], 'both'],
      ['대구 달서구 월성동 분양권 vs 기존 아파트 최근 1년', [['area_trades', P], ['area_trades', A]], ['presale', 'apt'], 'both'],
      ['그럼 분양권은 빼고 기존 아파트만 다시 보여줘', [['area_trades', A]], ['apt'], 'apt'],
      ['대구 달서구 월성동 분양권만 최근 1년 보여줘', [['area_trades', P]], ['presale'], 'presale']];
    for (const [q, calls, want, tb] of CASES) {
      const M = mk([{ calls }, { final: '조회한 자료를 알려 드릴게요.' }], res2);
      const x = await M.ask(q, /^그럼/.test(q) ? { turns: [{ r: 'u', t: '대구 달서구 월성동 분양권 최근 1년 실거래' }, { r: 'b', t: '분양권 166건이에요.' }] } : {});
      const kinds = M.seen.map(s => s[1].kind).filter(Boolean);
      t(want.every(k => kinds.indexOf(k) >= 0) && !outsOf(M.bodies).some(z => z.why === 'use_tool'), `호출 막지 않음(${want.join('+')}): ${q}`, { kinds, outs: outsOf(M.bodies).map(z => z.why || 'ok') });
      if (tb) { const caps = (x.hy.tradeTables || []).map(g => g.cap).join(' | ');
        const okT = tb === 'both' ? /분양권/.test(caps) && /아파트 기간별/.test(caps) : tb === 'apt' ? /아파트 기간별/.test(caps) && !/분양권/.test(caps) : /분양권/.test(caps) && !/아파트 기간별/.test(caps);
        t(okT, `표 = ${tb === 'both' ? '분양권·기존 아파트 두 표(제목에 지역·종류)' : tb === 'apt' ? '기존 아파트 표' : '분양권 표'}: ${q}`, caps); } } }
  console.log(`v2-r10-presale: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
})();
