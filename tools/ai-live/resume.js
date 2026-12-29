/* 멈춘 상담형 시험(사용자 역할 AI)을 멈춘 턴부터 이어 하기 — engine #367 대표 12/29 '중복 시험은 줄이고 아직 시험하지 못한 질문부터 이어서'.
   쓰는 법: only="luna;resume=2026-12-29/52354666153" (이어 한 결과가 또 멈추면 뒤에 + 로: resume=2026-12-29/첫실행+2026-12-29/둘째실행)
   첫 실행의 계획(대화 번호·턴 수·시드·조합·페르소나·말투)을 그대로 되살리고, 이미 물은 턴은 다시 묻지 않음. 앞 대화는 결과 파일의 질문·답·도구 결과로 채움.
   한계: 결과 파일은 지번·연락처를 가렸고 도구 결과를 줄여 담아, 앞 대화가 글자까지 똑같지는 않음. 아직 안 물은 턴의 질문 글은 원래 없던 것이라 새로 만들어짐. */
'use strict';
const RE = /^\d{4}-\d{2}-\d{2}\/\d{6,15}$/;
const RAW = 'https://raw.githubusercontent.com/chrisjangdaejang-ux/jangdaejang-calc/ai-live-results/runs/';
/** 번호 목록 — 하나라도 비었거나 모양이 틀리거나 겹치면 null(끝에 + 만 남은 것도) */
function parse(s) { const L = String(s == null ? '' : s).split('+'); return L.length <= 12 && L.every(x => RE.test(x)) && new Set(L).size === L.length ? L : null; }
async function load(ids, fetchF) {
  const F = fetchF || fetch, out = [];
  for (const id of ids) { const r = await F(RAW + id + '.json'); if (!r || !r.ok) throw new Error('resume:load:' + id); const j = await r.json(); if (!j || !Array.isArray(j.rows)) throw new Error('resume:bad:' + id); out.push(j); }
  return out;
}
/* 답을 아예 못 받은 턴(서버 한도·끊김) — 대화 끝에 있으면 아직 시험하지 못한 것 */
const blank = r => !r.live && !String(r.text || '').trim();
/* 대화 끝의 답 없는 턴을 뺌 — 계획·남은 턴·결과 요약이 모두 이 한 곳을 씀(12/29 ChatGPT #945: 요약만 '남은 0'이라 하던 것) */
const answered = rows => { const a = rows.slice(); while (a.length && blank(a[a.length - 1])) a.pop(); return a; };
/* 대화 중간의 답 없는 턴 — 뒤 대화가 이미 이어져 다시 끼워 물을 수 없음. 했다고 세지 않고 따로 적음 */
const midBlank = plan => [].concat(...plan.map(p => answered(p.rows).filter(blank).map(r => p.sid + '#' + r.i)));
/** 결과들 → { plan:[{ sid, T, n, rows }], prior, planned, left } · n = 원래 대화 차례(시드 번호).
    하나라도 어긋나면 오류(AI 를 부르기 전 — 12/29 ChatGPT #945): ① 뒤 파일은 바로 앞까지의 실행을 이어 한 것이어야 함(meta.resume.of) · 파일의 실행 번호가 주소와 같아야 함
    ② 모든 줄의 대화 번호·턴 범위·시드·조합이 계획과 같음 ③ 같은 턴이 두 번 없음 ④ 중간에 빠진 턴이 없음. o.combo(n, 자리, 날짜) = 그 차례의 조합 이름 하나 · o.eng = 지금 시험할 답 방식(v2 — 옛 결과에 없으면 v1). 다르면 이어 붙이지 않음 */
function planOf(results, ids, o) {
  const bad = (k, x) => { throw new Error('resume:' + k + (x ? ':' + x : '')); }, D = (((results[0] || {}).meta || {}).dialog || {}).details || []; if (!D.length) bad('noplan');
  if (!Array.isArray(ids) || ids.length !== results.length) bad('ids');
  results.forEach((r, k) => { if (String((r.meta || {}).run || '') !== 'Actions ' + ids[k].split('/')[1]) bad('run', ids[k]); const of = ((r.meta || {}).resume || {}).of; if (k ? !Array.isArray(of) || of.join('+') !== ids.slice(0, k).join('+') : of) bad('lineage', ids[k]); });
  if (o && o.cohort) results.forEach((r, k) => { const b = (r.meta || {}).basis; if (b ? b.cohort !== o.cohort : o.eng !== 'v1') bad('cohort', ids[k]); if (o.sig !== undefined && b && (!o.sig || b.sig !== o.sig)) bad('code', ids[k]); if (b && o.cohort === '고객' && b.customer !== '같음') bad('customer', ids[k]); });   // 고객 성적과 배포 전 후보·옛 답을 섞지 않음 · 무엇을 쟀는지 적히지 않은 옛 결과(12/29 전)는 이어 붙이지 않음
  const day = ids[0].slice(0, 10), P = new Map(D.map((d, at) => { const m = /^S(\d+)-P\d+$/.exec(String(d.sid)), T = +d.planned; if (!m || !Number.isInteger(T) || T < 1 || T > 60) bad('plan', d.sid); return [d.sid, { sid: d.sid, T, n: +m[1] - 1, at, by: new Map() }]; })); if (P.size !== D.length) bad('plan', '겹침');
  results.forEach(r => r.rows.forEach(x => { const p = P.get(x.sid), at = x.sid + '#' + x.i; if (!p) bad('sid', at); if (!Number.isInteger(x.i) || x.i < 0 || x.i >= p.T) bad('range', at);
    if (x.seed !== day + '#' + p.n) bad('seed', at); if (o && o.combo && x.combo !== o.combo(p.n, p.at, day)) bad('combo', at); if (o && o.eng && (x.eng || (blank(x) ? o.eng : 'v1')) !== o.eng) bad('engine', at); if (o && o.model && !blank(x) && x.model !== o.model) bad('model', at);   /* 답이 있는 줄은 고객 모델 이름이 정확히 적혀 있어야 함 */   /* 답을 못 받아 방식 표시도 없는 줄(시간 초과·화면 오류)은 옛 답으로 보지 않음 — 답이 있는데 표시가 없으면 옛 결과(v1) */
    const was = p.by.get(x.i); if (was && !blank(was)) bad('dup', at); p.by.set(x.i, x); }));
  const plan = [...P.values()].map(p => { const rows = [...p.by.values()].sort((a, b) => a.i - b.i); rows.forEach((x, k) => { if (x.i !== k) bad('gap', p.sid + '#' + k); });
    return { sid: p.sid, T: p.T, n: p.n, rows: answered(rows) }; });
  const planned = plan.reduce((a, p) => a + p.T, 0), prior = plan.reduce((a, p) => a + p.rows.length, 0);
  return { plan, planned, prior, left: planned - prior };
}
/** 남은 턴 목록 [{ sid, from, to }] (0부터) */
const leftOf = plan => plan.map(p => ({ sid: p.sid, from: answered(p.rows).length, to: p.T - 1 })).filter(z => z.from <= z.to);
const clipBot = s0 => (s0.length > 200 ? s0.slice(0, 140) + ' … ' + s0.slice(-57) : s0);   // run.js·화면 asst-card turnsOf 와 같은 모양
/** 이미 한 턴들 → 이어 갈 때 필요한 앞 대화 상태(run.js worker 의 변수와 같은 모양) */
function stateOf(rows) {
  const s = { hist: [], prevUser: [], prevClean: [], prevRes: [], simHist: [] };
  rows.forEach(r => { const text = String(r.text || '');
    s.simHist.push({ r: 'u', t: r.q }, { r: 'b', t: (text || '(답 없음: ' + (r.why || '') + ')').slice(0, 3600) });
    s.hist.push({ r: 'u', t: r.q }); s.prevUser.push(r.q); s.prevClean.push(r.qc || r.q); if (text) s.hist.push({ r: 'b', t: clipBot(text.replace(/\*\*/g, '')) });
    (r.res || []).forEach(z => { let v = z && z.r; if (typeof v === 'string') { try { v = JSON.parse(v); } catch (e) { v = null; } } if (v && v.ok) s.prevRes.push(Object.assign({}, z, { r: v })); }); });
  s.prevRes = s.prevRes.slice(-30); return s;
}
module.exports = { parse, load, planOf, leftOf, midBlank, blank, stateOf, RAW };
