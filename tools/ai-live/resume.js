/* 멈춘 상담형 시험(사용자 역할 AI)을 멈춘 턴부터 이어 하기 — engine #367 대표 12/29 '중복 시험은 줄이고 아직 시험하지 못한 질문부터 이어서'.
   쓰는 법: only="luna;resume=2026-12-29/52354666153" (이어 한 결과가 또 멈추면 뒤에 + 로: resume=2026-12-29/첫실행+2026-12-29/둘째실행)
   첫 실행의 계획(대화 번호·턴 수·시드·조합·페르소나·말투)을 그대로 되살리고, 이미 물은 턴은 다시 묻지 않음. 앞 대화는 결과 파일의 질문·답·도구 결과로 채움.
   한계: 결과 파일은 지번·연락처를 가렸고 도구 결과를 줄여 담아, 앞 대화가 글자까지 똑같지는 않음. 아직 안 물은 턴의 질문 글은 원래 없던 것이라 새로 만들어짐. */
'use strict';
const RE = /^\d{4}-\d{2}-\d{2}\/\d{6,15}$/;
const RAW = 'https://raw.githubusercontent.com/chrisjangdaejang-ux/jangdaejang-calc/ai-live-results/runs/';
function parse(s) { const L = String(s || '').split('+').map(x => x.trim()).filter(Boolean); return L.length && L.length <= 12 && L.every(x => RE.test(x)) && new Set(L).size === L.length ? L : null; }
async function load(ids, fetchF) {
  const F = fetchF || fetch, out = [];
  for (const id of ids) { const r = await F(RAW + id + '.json'); if (!r || !r.ok) throw new Error('resume:load:' + id); const j = await r.json(); if (!j || !Array.isArray(j.rows)) throw new Error('resume:bad:' + id); out.push(j); }
  return out;
}
/** 결과들 → { plan:[{ sid, T, n, rows }], prior, planned, left } · n = 원래 대화 차례(시드 번호). 턴은 0부터 빠짐없이 이어진 데까지만 인정, 같은 턴이 두 번이면 먼저 것 */
function planOf(results) {
  const D = (((results[0] || {}).meta || {}).dialog || {}).details || []; if (!D.length) throw new Error('resume:noplan');
  const by = {}; results.forEach(r => r.rows.forEach(x => { const b = by[x.sid] = by[x.sid] || {}; if (!b[x.i]) b[x.i] = x; }));
  const plan = D.map(d => { const m = /^S(\d+)-/.exec(String(d.sid)); if (!m || !(+d.planned > 0)) throw new Error('resume:plan:' + d.sid); const rows = []; while (rows.length < +d.planned && (by[d.sid] || {})[rows.length]) rows.push(by[d.sid][rows.length]); return { sid: d.sid, T: +d.planned, n: +m[1] - 1, rows }; });
  const planned = plan.reduce((a, p) => a + p.T, 0), prior = plan.reduce((a, p) => a + p.rows.length, 0);
  return { plan, planned, prior, left: planned - prior };
}
/** 남은 턴 목록 [{ sid, from, to }] (0부터) */
const leftOf = plan => plan.filter(p => p.rows.length < p.T).map(p => ({ sid: p.sid, from: p.rows.length, to: p.T - 1 }));
const clipBot = s0 => (s0.length > 200 ? s0.slice(0, 140) + ' … ' + s0.slice(-57) : s0);   // run.js·화면 asst-card turnsOf 와 같은 모양
/** 이미 한 턴들 → 이어 갈 때 필요한 앞 대화 상태(run.js worker 의 변수와 같은 모양) */
function stateOf(rows) {
  const s = { hist: [], prevUser: [], prevClean: [], prevRes: [], simHist: [] };
  rows.forEach(r => { const text = String(r.text || '');
    s.simHist.push({ r: 'u', t: r.q }, { r: 'b', t: (text || '(답 없음: ' + (r.why || '') + ')').slice(0, 900) });
    s.hist.push({ r: 'u', t: r.q }); s.prevUser.push(r.q); s.prevClean.push(r.qc || r.q); if (text) s.hist.push({ r: 'b', t: clipBot(text.replace(/\*\*/g, '')) });
    (r.res || []).forEach(z => { let v = z && z.r; if (typeof v === 'string') { try { v = JSON.parse(v); } catch (e) { v = null; } } if (v && v.ok) s.prevRes.push(Object.assign({}, z, { r: v })); }); });
  s.prevRes = s.prevRes.slice(-30); return s;
}
module.exports = { parse, load, planOf, leftOf, stateOf, RAW };
