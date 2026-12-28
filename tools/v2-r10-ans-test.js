/* v2 10회차 '답 구성' 반례 고정(대표 12/28 — 숫자는 집예보 도구 값, 답 모양은 일반 AI처럼)
   ① 다시 묻기·재시도 때 쓰는 중 글을 지우고 '확인 중' 표시(qb06-2·m05-3·m08-4·m11-3·c2-3 — 반쪽 답이 최종 답처럼 남던 것) */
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
  /* ① 재시도·다시 묻기: 두 번째 시도 전에 말풍선 쓰는 중 글을 비우고 '확인하고 있어요' 단계 문구 */
  { const ev = []; globalThis.JDJ_ASTREAM_VIEW = (tx, o) => ev.push(['view', tx, o && o.reset ? 1 : 0]); globalThis.JDJ_ASTAGE = s => ev.push(['stage', s]);
    try { const M = mk([{ fail: 'error' }, { final: '관평동 구분상가는 한 호실 기준이에요.' }]);
      const x = await M.ask('관평동 구분상가 한 호실 시세');
      t(x.hy && /한 호실/.test(x.hy.t), '재시도 뒤 답', x.hy);
      const iS = ev.findIndex(e => e[0] === 'stage');
      t(iS >= 0 && /확인하고 있어요/.test(ev[iS][1]), "두 번째 시도에 '확인하고 있어요' 단계 문구", ev);
      t(ev.some((e, i) => e[0] === 'view' && e[2] === 1 && i <= iS), '두 번째 시도 전에 쓰는 중 글 비움(reset)', ev);
      const ev0 = ev.length; const M2 = mk([{ final: '한 번에 답해요.' }]); await M2.ask('대전 유성구 아파트 시세'); t(!ev.slice(ev0).some(e => e[0] === 'stage'), '첫 시도만이면 단계 문구를 바꾸지 않음', ev.slice(ev0));
    } finally { delete globalThis.JDJ_ASTREAM_VIEW; delete globalThis.JDJ_ASTAGE; } }
  console.log(`v2-r10-ans: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
})();
