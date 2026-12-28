/* 등기부·계약서 분석 의도 → 답 안 [등기부등본 올리기 (사진·PDF)] 단추(누르면 📎 첨부 창) + 안내 한 줄 — 대표 12/28 14:49 실사용 '첨부 공간이 없네?' (v1·v2 공용 asst-view.docAsk) */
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
const AV = require('../assets/asst-view.js');
(async () => {
  globalThis.JDJ_ATTACH = { on: () => true, open: () => {} };
  { const m = { hy: { t: '등기부등본을 올리거나 붙여 주시면 확인해 드릴게요.' } }; t(AV.docAsk(m, '등기부등본 분석하려고 해') && m.hy.quick[0][0] === '^attach' && m.hy.quick[0][1] === '등기부등본 올리기 (사진·PDF)', "'등기부등본 분석하려고 해' → 맨 앞 [등기부등본 올리기 (사진·PDF)]", m.hy);
    t(/📎 단추로 올려 주세요/.test(m.hy.t) && /이 기기 안에서만 읽고, 집예보 서버를 포함해 어디에도 보내거나 저장하지 않아요/.test(m.hy.t), '안내 한 줄(📎·이 기기 안에서만 — 처리방침 문구와 같은 뜻)', m.hy.t);
    const P = AV.docAsk(m, '등기부등본 분석하려고 해'); t(m.hy.quick.filter(x => x[0] === '^attach').length === 1 && (m.hy.t.match(/📎/g) || []).length === 1, '두 번 불러도 단추·안내 한 번', m.hy); void P; }
  { const m = { hy: { t: '네', quick: [['~a', '가']] } }; AV.docAsk(m, '전세 계약서 특약 괜찮은지 봐 줘'); t(m.hy.quick[0][1] === '계약서 올리기 (사진·PDF)' && m.hy.quick[1][1] === '가', "계약서 → [계약서 올리기], 기존 단추는 뒤에", m.hy.quick); }
  for (const q of ['등기 수수료 얼마야?', '오피스텔 취득세 얼마야?', '계약서 쓸 때 중개수수료는?']) { const m = { hy: { t: '답' } }; t(!AV.docAsk(m, q) && !m.hy.quick, `서류 분석 의도가 아니면 단추 없음: ${q}`, m.hy); }
  globalThis.JDJ_ATTACH = { on: () => false }; { const m = { hy: { t: '답' } }; t(!AV.docAsk(m, '등기부등본 분석하려고 해'), '첨부가 꺼진 화면에서는 단추를 내지 않음'); }
  globalThis.JDJ_ATTACH = { on: () => true, open: () => {} };
  /* v2 실제 답 경로 */
  { const M = mk([{ final: '등기부등본을 올리거나 내용을 붙여 주시면 갑구·을구를 쉬운 말로 정리해 드릴게요.' }]); const x = await M.ask('등기부등본 분석하려고 해');
    t(x.hy && x.hy.quick && x.hy.quick[0][0] === '^attach' && /📎/.test(x.hy.t), 'v2 답: [등기부등본 올리기] 단추 + 📎 안내', x.hy); }
  /* 화면: 단추를 그리고 누르면 첨부 창 */
  { const H = fs.readFileSync(path.join(__dirname, '..', 'assistant', 'index.html'), 'utf8'), HY = fs.readFileSync(path.join(__dirname, '..', 'assets', 'assistant-hybrid.js'), 'utf8');
    t(/qv\[0\] === '\^attach' \? '<button type="button" data-attach="1">📎 '/.test(H), '화면: ^attach 단추를 data-attach 로 그림');
    t(/closest\('\[data-attach\]'\)[^\n]*JDJ_ATTACH\.open\(\)/.test(H), '화면: 누르면 JDJ_ATTACH.open()(입력칸 📎 와 같은 창)');
    t(/V\.docAsk\(msg, t, /.test(HY), 'v1(assistant-hybrid) 답에도 같은 함수'); }
  delete globalThis.JDJ_ATTACH;
  console.log(`asst-attach-btn: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
})();
