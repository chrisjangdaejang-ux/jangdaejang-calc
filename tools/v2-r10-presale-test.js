/* v2 10회차 분양권 반례(qa0110·qa0210·qa0410·qa0810): '분양권 최근 1년 실제 거래, 기존 아파트 매매와 분리해서' + ChatGPT HOLD #919(1차 7건 · 2차 12건)
   원칙: 질문 낱말로 조회를 막거나 결과를 빼지 않음. AI 가 실제로 부른 종류마다 이름·지역·기간을 붙여 따로 보여 주고(asst-tables), 못 받은 종류를 다른 종류로 대신하지 않고, 범위가 다른 건수를 더하지 않음 */
require('./cond-obey.js').wire(require('../assets/llm-gateway.js'));   // 돌려준 호출은 안내대로 고쳐 다시 부르는 가짜 AI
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
const nzS = v => String(v).replace(/\s+/g, '');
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
    t(M.seen.some(s => s[0] === 'area_trades' && s[1].kind === 'apt') && !outsOf(M.bodies).some(z => z.why === 'use_tool' || (z.value && z.value.scope_note)), 'AI 가 고른 기존 아파트 조회를 막지도, 섞지 말라고 잘못 지시하지도 않음', M.seen);
    t(outsOf(M.bodies).some(z => z.value && /나눠 말하고/.test(z.value.kinds_note || '')), '두 번째 종류 결과에 나눠 말하라는 안내', outsOf(M.bodies).map(z => z.value && z.value.kinds_note));
    t(x.hy.tradeTables.length === 2 && /분양권/.test(x.hy.tradeTables[0].cap) && /아파트 기간별/.test(x.hy.tradeTables[1].cap), "'분리해서' — 분양권 표와 기존 아파트 표를 따로", x.hy.tradeTables.map(g => g.cap));
    t(/달서구 분양권·입주권 최근 1년\(2025\.12\.19~2026\.12\.18 계약\) 거래는 166건이고, 거래가 가운데값은 5억 8,521만 원/.test(x.hy.t) && /달서구 월성동 아파트 최근 1년\(2025\.12\.25~2026\.12\.24 계약\) 거래는 707건/.test(x.hy.t), '핵심 줄도 종류마다 이름·지역·기간을 붙여 따로', x.hy.t); }
  /* 분양권만 부른 답: 첫 문단에 핵심 숫자(원래 고친 것 유지) */
  { const M = mk([{ calls: [['area_trades', { kind: 'presale', deal: 'sale', region: '대구 달서구', dong: '월성동', months: 12 }]] }, { final: '분양권 거래를 나눠 볼게요.' }], res); const x = await M.ask('대구 달서구 월성동 분양권 최근 1년 실거래');
    t(/166건/.test(x.hy.t) && /5억 8,521만 원/.test(x.hy.t) && x.hy.tradeTables.length === 1, '분양권만 부른 답 — 핵심 숫자 보완·표 하나', x.hy.t); }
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
  /* ===== 2차 HOLD 12건(같은 조회 P·A, 같은 끝 글 — 질문만 다름) ===== */
  { const P = { kind: 'presale', deal: 'sale', region: '대구 달서구', dong: '월성동', months: 12 }, A = Object.assign({}, P, { kind: 'apt' }), END = '조회한 자료를 알려 드릴게요.', LOC = '대구 달서구 월성동 ';
    const go = async (q, calls, finals, rs) => { const M = mk([{ calls }].concat([].concat(finals).map(f => ({ final: f }))), rs || res); const x = await M.ask(LOC + q); return { M, hy: x.hy, caps: (x.hy.tradeTables || []).map(g => g.cap).join(' | '), outs: outsOf(M.bodies) }; };
    const PA = [['area_trades', P], ['area_trades', A]], both = o => /분양권/.test(o.caps) && /아파트 기간별/.test(o.caps), noOrder = o => !o.outs.some(z => z.value && z.value.scope_note);
    /* ① 두 종류를 함께 원한 5건 — 두 표가 따로 */
    for (const q of ['분양권 실거래 보여주고 일반 아파트 실거래도 보여줘', '분양권에 더해 기존 아파트 실거래도 알려줘', '아파트 실거래 먼저 보여주고 분양권 실거래도 알려줘', '분양권 최근 1년 실거래와 일반 아파트 실거래를 보고 싶어', '분양권뿐만 아니라 준공 아파트 매매 실제 거래도 알려줘',
      '분양권 시세가 궁금해. 아 그리고 입주한 아파트도', '아파트랑 분양권 다 궁금해요']) { const o = await go(q, PA, END); t(both(o) && noOrder(o) && /166건/.test(o.hy.t) && /707건/.test(o.hy.t), `① 두 종류 표를 따로: ${q}`, o.caps); }
    /* ② 한 종류만 원한 3건 — AI 가 분양권만 부르거나, 확인용(show n)으로 부르거나, 답에 분양권 값만 쓰면 기존 매매 표 없음 */
    for (const q of ['분양권만 최근 1년 실거래, 면적별로 각각 보여줘', '입주권만 최근 1년과 3개월 비교해서 보여줘', '분양권과 입주권 각각 최근 거래만 알려줘']) {
      const o1 = await go(q, [['area_trades', P]], END), o2 = await go(q, [['area_trades', P], ['area_trades', Object.assign({}, A, { show: 'n' })]], END), o3 = await go(q, PA, '분양권·입주권은 최근 1년 166건이고 가운데값은 5억 8,521만 원이에요.');
      [['분양권만 부름', o1], ['확인용 표시(show n)', o2], ['답이 분양권 값만 씀', o3]].forEach(([k, o]) => t(/분양권/.test(o.caps) && !/아파트 기간별/.test(o.caps) && !/707건/.test(o.hy.t), `② 기존 매매 표 없음(${k}): ${q}`, [o.caps, o.hy.t]));
      const o4 = await go(q, PA, END); t(both(o4) && /달서구 분양권·입주권/.test(o4.hy.t) && /월성동 아파트/.test(o4.hy.t), `② AI 가 둘 다 부르고 아무 표시도 없으면 섞지 않고 이름을 붙여 따로(질문 낱말로 지우지 않음): ${q}`, o4.caps); }
    /* ③ 명시적 제외 2건 — 잘못된 지시 없음, 아파트 결과 그대로 */
    for (const q of ['분양권을 뺀 기존 아파트 매매 실거래 알려줘', '분양권은 관심 없고 기존 아파트 매매만 알려줘']) { const o = await go(q, [['area_trades', A]], END); t(/아파트 기간별/.test(o.caps) && !/분양권/.test(o.caps) && noOrder(o) && !o.outs.some(z => /섞지 말/.test(JSON.stringify(z.value || {}))), `③ 아파트 결과 그대로·잘못된 지시 없음: ${q}`, [o.caps, o.outs]); }
    /* ④-1 범위가 다른 건수 합산 — 다시 쓰게 하고, 그래도 남으면 그 문장만 뺌 */
    { const SUM = '분양권과 기존 아파트를 합해 873건이에요. 기존 아파트 707건, 분양권 166건입니다.';
      const o = await go('분양권만 알려줘', PA, SUM); const fx = o.M.bodies.filter(b => b.fix);
      t(fx.length === 1 && /더하면 안 돼요/.test(fx[0].fix.prev), '④ 합산 문장 → 이유를 알려 한 번 다시 쓰게', fx.map(b => b.fix)); t(!/873/.test(o.hy.t) && /707건/.test(o.hy.t) && /166건/.test(o.hy.t), '④ 다시 써도 남으면 합산 문장만 뺌(각각의 값은 유지)', o.hy.t);
      const o2 = await go('분양권만 알려줘', PA, [SUM, '분양권은 달서구 전체 최근 1년 166건이에요.']); t(!/873/.test(o2.hy.t) && /달서구 전체 최근 1년 166건/.test(o2.hy.t) && !/아파트 기간별/.test(o2.caps), '④ 고쳐 쓴 답은 그대로', o2.hy.t);
      const o3 = await go('둘 다 알려줘', PA, '모두 873건이에요.'); t(!/873/.test(o3.hy.t) && o3.hy.t.trim() && both(o3), '④ 합산 문장뿐이면 따로 보여 준다는 말로', o3.hy.t); }
    /* ④-2 분양권 조회 실패 → 기존 아파트 표로 대신하지 않음, 확인 못 했다는 말은 남김 */
    { const rf = c => c.args.kind === 'presale' ? { ok: false, why: 'nomatch', value: { head: '목록을 찾지 못했어요' } } : APT;
      for (const f of ['분양권 자료는 확인하지 못했어요.', '분양권 실거래 자료를 확인할 수 없어요.', '분양권 거래는 자료에서 찾지 못했어요.']) for (const calls of [PA, PA.slice().reverse()]) { const o = await go('분양권만 최근 1년 실거래 알려줘', calls, f, rf);
        t(!(o.hy.tradeTables || []).length && !/707|4억 1,000/.test(o.hy.t) && nzS(o.hy.t).indexOf(nzS(f)) >= 0 && !(o.hy.asOf || []).some(a => /12\.25/.test(a)), `④ 실패한 분양권을 아파트 표로 대신하지 않음: ${f}`, o.hy); }
      const o = await go('분양권이랑 기존 아파트 둘 다 알려줘', PA, '분양권 자료는 확인하지 못했어요. 기존 아파트는 월성동 최근 1년 707건, 가운데값 4억 1,000만 원이에요.', rf);
      t(/아파트 기간별/.test(o.caps) && /분양권 자료는 확인하지 못했어요/.test(o.hy.t), '④ 대조: 답이 아파트 값을 그 이름으로 썼으면 아파트 표는 붙음(옳은 답을 막지 않음)', [o.caps, o.hy.t]);
      const o1 = await go('분양권 시세 얼마야', PA, '분양권 자료는 확인하지 못했어요.', rf); t(!/707|4억 1,000/.test(o1.hy.t) && !(o1.hy.tradeTables || []).length, "④ '시세' 질문에도 아파트 핵심 줄을 끼워 넣지 않음", o1.hy.t); }
  }
  /* ===== 3차 HOLD: 숫자의 주인 = 조회 ID ===== */
  { const P = { kind: 'presale', deal: 'sale', region: '대구 달서구', dong: '월성동', months: 12 }, A = Object.assign({}, P, { kind: 'apt' }), PA = [['area_trades', P], ['area_trades', A]], Q = '대구 달서구 월성동 분양권 최근 1년 거래만 알려줘', FAILP = c => c.args.kind === 'presale' ? { ok: false, why: 'nodata' } : APT;
    const go = async (q, calls, finals, rs) => { const M = mk([{ calls }].concat([].concat(finals).map(f => ({ final: f }))), rs || res); const x = await M.ask(q); return { hy: x.hy, t: x.hy.t, caps: (x.hy.tradeTables || []).map(g => g.cap).join(' | '), n: (x.hy.tradeTables || []).length, fix: M.bodies.filter(b => b.fix).map(b => b.fix.prev) }; };
    for (const f of ['분양권은 최근 1년 707건이에요.', '분양권 가운데값은 4억 1,000만 원이에요.', '월성동 분양권을 봤어요. 최근 1년 707건입니다.']) { const o = await go(Q, PA, f, FAILP);
      t(!/707|4억 1,000/.test(o.t) && /분양권·입주권 실거래는 확인하지 못했어요/.test(o.t) && !o.n && o.fix.length === 1, `⑤ 분양권 실패 + 아파트 숫자 → 확인 못 함: ${f}`, o); }
    { const o = await go(Q, PA, '분양권 최근 1년 707건입니다.'); t(!/707/.test(o.t) && /166건/.test(o.t) && /분양권/.test(o.caps) && !/아파트 기간별/.test(o.caps), '⑤ 분양권 성공 166건인데 707건이라 쓰면 바로잡음', o); }
    { const o = await go(Q, PA, ['분양권 최근 1년 707건입니다.', '분양권 최근 1년 166건이에요.']); t(/최근 1년 166건이에요/.test(o.t) && !/아파트 기간별/.test(o.caps), '⑤ 다시 쓴 답이 맞으면 그대로', o); }
    for (const f of ['분양권 최근 1년 166건이에요.', '분양권은 166건이고 기존 아파트는 707건이에요.', '기존 아파트 707건, 분양권 166건입니다.', '기존 아파트는 분양권보다 많은 707건이에요.', '**기존 아파트**\n- 최근 1년 707건\n\n**분양권**\n- 최근 1년 166건', '아파트 분양권은 166건이에요.']) { const o = await go(Q, PA, f); t(!o.fix.length && o.t.indexOf(f.split('\n')[0]) >= 0, `⑤ 대조: 옳은 문장은 막지 않음: ${f.replace(/\n/g, ' ')}`, o); }
    /* 같은 종류 · 다른 기간·지역 */
    const T = (place, lab, sp, n, med) => ({ ok: true, value: { head: `${place} · 아파트` }, asOf: `${lab} ${sp} 계약`, tradeTables: [{ cap: `${place} · 아파트 기간별 거래 수·중간값`, head: ['기간(계약일)', '거래 수', '거래가 중간값'], rows: [[`${lab}\n${sp}`, `${n}건`, `${med}억 원\n${n}건 기준`]], months: [12] }] });
    const R = c => /서초/.test(c.args.region) ? (c.args.months === 9 ? { ok: false, why: 'nomatch' } : T('서초구', '최근 1년', '2025.12.25~2026.12.24', 88, 21)) : c.args.months === 3 ? T('강남구', '최근 3개월', '2026.09.25~2026.12.24', 33, 26) : T('강남구', '최근 1년', '2025.12.25~2026.12.24', 101, 25);
    const C = (region, months) => ['area_trades', { kind: 'apt', deal: 'sale', region, months }], G12 = C('서울 강남구', 12), G3 = C('서울 강남구', 3), S12 = C('서울 서초구', 12), S9 = C('서울 서초구', 9);
    { const o = await go('서울 강남구 아파트 최근 1년과 3개월 거래 비교', [G12, G3], '강남구 아파트는 최근 1년 101건, 최근 3개월 33건이에요.', R); t(o.n === 2 && /101건/.test(o.t) && /33건/.test(o.t), '⑤ 같은 종류라도 기간이 다르면 표 둘', o); }
    { const o = await go('서울 강남구 아파트 최근 1년과 3개월 거래 비교', [G12, G3], '강남구 아파트는 최근 3개월 33건이에요.', R); t(o.n === 1 && /3개월/.test(o.hy.tradeTables[0].rows[0][0]), '⑤ 답이 쓴 기간의 표만', o); }
    const TB = require('../assets/asst-tables.js'), X = c => ({ tool: c[0], args: c[1], r: R({ args: c[1] }) }), TV = { tool: 'trade_volume', args: { kind: 'apt' }, r: { ok: true, value: { head: '3,210건' } } };
    t(TB.pick([X(G12), X(S12)], '강남구 101건, 서초구 88건이에요.').show.length === 2, '⑤ 지역이 다르면 다른 조회');
    t(TB.misattributed('서초구 아파트는 최근 1년 101건이에요.', [X(G12), X(S12)]).length === 1 && !TB.misattributed('강남구 101건, 서초구 88건', [X(G12), X(S12)]).length, '⑤ 다른 지역 숫자를 제 것처럼 쓰면 걸림');
    { const L = [X(G12), X(S9)]; t(TB.failedQueries(L).length === 1 && !TB.pick(L, '서초구 자료는 확인하지 못했어요.').show.length && TB.misattributed('서초구 아파트 101건이에요.', L)[0].none, '⑤ 서초구 실패를 강남구 성공으로 상쇄하지 않음'); }
    t(!TB.failedQueries([X(S9), X(S9)].map((x, i) => i ? Object.assign({}, x, { r: X(S12).r }) : x)).length, '⑤ 같은 조건을 다시 불러 받으면 실패가 풀림');
    t(TB.pick([X(G12), X(G12)], '').show.length === 1, '⑤ 같은 조회는 한 번만');
    { const same = [{ tool: 'area_trades', args: P, r: PRE }, { tool: 'area_trades', args: A, r: JSON.parse(JSON.stringify(APT).replace(/707건/g, '166건')) }]; t(!TB.misattributed('분양권은 166건이에요.', same).length, '⑤ 두 조회의 건수가 우연히 같아도 옳은 문장은 통과'); }
    t(TB.misattributed('분양권은 3,210건이에요.', [{ tool: 'area_trades', args: P, r: PRE }, TV]).length === 1, '⑤ 거래량 도구의 아파트 건수를 분양권으로 써도 걸림');
  }
  /* 합산 판정 단위 시험: 더해도 되는 경우는 막지 않음 */
  { const TB = require('../assets/asst-tables.js'), g = (cap, sp, n) => ({ ok: true, value: {}, tradeTables: [{ cap: cap + ' 기간별 거래 수·중간값', head: ['기간', '거래 수', '중간값'], rows: [['최근 1년\n' + sp, n + '건', '1억 원']], months: [12] }] }), S1 = '2025.12.25~2026.12.24', x = (kind, r) => ({ tool: 'area_trades', args: { kind }, r });
    const bad = (a, b, txt) => TB.mixedSums(txt || '합치면 30건이에요', [a, b]).length;
    t(!bad(x('apt', g('강남구 · 아파트', S1, 10)), x('apt', g('서초구 · 아파트', S1, 20))), '같은 종류·같은 기간·다른 구 합산은 허용');
    t(!bad(x('apt', g('강남구 · 아파트', S1, 10)), x('presale', g('강남구 · 분양권·입주권', S1, 20))), '같은 지역·같은 기간의 종류 합산은 허용');
    t(bad(x('apt', g('강남구 역삼동 · 아파트', S1, 10)), x('apt', g('강남구 · 아파트', S1, 20))) === 1, '구와 그 안의 동은 겹쳐서 합산 막음');
    t(bad(x('apt', g('강남구 · 아파트', S1, 10)), x('apt', g('서초구 · 아파트', '2025.12.19~2026.12.18', 20))) === 1, '계약 기간이 다르면 합산 막음');
    t(!bad(x('apt', g('강남구 역삼동 · 아파트', S1, 30)), x('apt', g('강남구 · 아파트', S1, 20)), '역삼동은 30건이에요'), '도구에 있는 건수는 걸지 않음'); }
  console.log(`v2-r10-presale: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
})();
