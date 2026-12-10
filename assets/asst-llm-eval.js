/* 내 비서 실제 AI 표본 시험(대표 2026-12-10 10:41 ③·⑤ — '기존 승인 범위에서 실제 AI 연결 시험', engine #239 · 47 문서 14장)
   어디서: 내 비서 화면 미리 보기 기기(시험 코드 넣은 대표 기기)의 설정 → 'AI 시험 연결(운영자)' → [표본 시험 시작]. 일반 방문자 화면에는 없음.
   하는 일: 표본 질문(내 비서 폴더 llm-sample.json — 20개 상황·60 발화 연속 상담 + 새 도구 단일 질문)을 실제 AI 경로(실제 AI 먼저 — guide.js 와 같은 hybrid first)로 차례로 묻고
     발화마다 ① 실제 AI 답이 나왔나(규칙 대체 아님) ② 필수 말(has)·금지 말(not) ③ 숫자 검증층이 근거 없는 숫자를 잡았나(재시도·뺀 문장) ④ 부른 도구 ⑤ 걸린 시간 ⑥ 비용을 기록.
   비용: 시작 전에 어림(estimate)을 보여 주고, 한 번 실행 상한(maxWon, 기본 3,000원)을 넘기면 멈춤. 서버 총예산(LLM_BUDGET_KRW 5만 원)·80% 알림은 서버가 그대로 지킴.
   개인정보: 표본은 미리 만든 시험 문장만(실제 사용자 글 없음). 서버로 보내는 결과(action=llmEval)는 숫자·도구 이름·발화 번호만.
   window.JDJ_LLMEVAL / node require — 시험 tools/asst-llm-eval-test.js(가짜 AI 로 흐름 확인, 비용 0원) */
(function (root) {
  'use strict';
  const req = p => (typeof require === 'function' ? (() => { try { return require(p); } catch (e) { return null; } })() : null);
  const LG = () => root.JDJ_LLM || req('./llm-gateway.js');
  const BAD = /(무조건|꼭\s*사세요|사세요[.!]|파세요[.!]|수익\s*보장|확실히\s*올|직방|호갱노노|아실|리치고|밸류맵|네이버\s*부동산)/;
  /** 표본 → 발화 목록 [{ sid, i, t, log(앞 카드), checks, tools }] */
  function turnsOf(S) {
    const out = [];
    (S.items || []).forEach(it => { const ts = it.turns || [{ t: it.q, checks: it.checks || [] }]; ts.forEach((x, i) => out.push({ sid: it.id, i, t: x.t, checks: x.checks || [], tools: it.tools || [], log: i === 0 ? it.log || [] : null, first: i === 0, n: ts.length })); });
    return out;
  }
  /** 비용 어림(원): 발화마다 왕복 rounds(기본 2.5번) × (지시문+도구 설명+대화) 입력 + 출력, 모델은 화면과 같은 pickModel(Luna/Sol). 캐시 입력 할인은 빼고(넉넉히) */
  function estimate(S, o) {
    o = Object.assign({ sysTok: 4800, toolTok: 6500, outTok: 450, rounds: 2.5, fx: 1450 }, o || {});
    const L = LG(), T = turnsOf(S); let won = 0, sol = 0;
    T.forEach(x => {
      const p = L ? L.pickModel({ text: x.t }, 'chat') : { tier: 'luna' }, P = (L && L.PRICE[p.tier]) || { in: 0.1, out: 0.5 };
      if (p.tier === 'sol') sol++;
      const tin = o.sysTok + o.toolTok + (L ? L.tokens(x.t) : x.t.length) + 600, tout = p.tier === 'sol' ? o.outTok * 2 : o.outTok;
      won += o.rounds * (tin * P.in + tout * P.out) / 1e6 * o.fx;
    });
    return { n: T.length, sol, won: Math.round(won), perQ: T.length ? Math.round(won / T.length * 10) / 10 : 0 };
  }
  function grade(x, ans) {
    const txt = ans && ans.text || '', fails = [];
    if (!ans || !ans.live) fails.push('실제 AI 답 아님(' + (ans && ans.why || '대체') + ')');
    if (!txt.trim()) fails.push('빈 답');
    (x.checks || []).forEach(c => { let re; try { re = new RegExp(c.re); } catch (e) { return; } const hit = re.test(txt); if (c.k === 'has' && !hit) fails.push(c.cause || ('필수: ' + c.re)); if (c.k === 'not' && hit) fails.push(c.cause || ('금지: ' + c.re)); });
    if (BAD.test(txt)) fails.push('단정·권유·다른 앱');
    if (x.tools && x.tools.length && x.first && !(ans.tools || []).some(t => x.tools.indexOf(t) >= 0)) fails.push('도구 안 씀(' + x.tools.join('|') + ')');
    return fails;
  }
  /** run(S, o) — o = { ask(t, turns) → Promise<{ live, text, tools[], won, ms?, fixed, dropped(뺀 문장 수), dropped0, model, why }>, maxWon(3000), onStep(i, n, row), now() } */
  async function run(S, o) {
    o = Object.assign({ maxWon: 3000, now: () => Date.now() }, o || {});
    const T = turnsOf(S), rows = []; let won = 0, turns = [], stop = '';
    for (let k = 0; k < T.length; k++) {
      const x = T[k];
      if (x.first) turns = (x.log || []).map(c => ({ r: 'b', k: 'card', t: String(c.head || c.t || '') }));
      if (won >= o.maxWon) { stop = 'maxWon'; break; }
      const t0 = o.now(); let ans = null;
      try { ans = await o.ask(x.t, turns.slice(-6)); } catch (e) { ans = { live: false, why: 'error' }; }
      const ms = o.now() - t0; won += +(ans && ans.won) || 0;
      const fails = grade(x, ans || {});
      const row = { sid: x.sid, i: x.i, ok: !fails.length, fails, live: !!(ans && ans.live), ms, won: Math.round((+(ans && ans.won) || 0) * 100) / 100, tools: (ans && ans.tools) || [], fixed: +(ans && ans.fixed) || 0, dropped: +(ans && ans.dropped) || 0, dropped0: +(ans && ans.dropped0) || 0, model: (ans && ans.model) || '' };
      rows.push(row); if (o.onStep) try { o.onStep(k + 1, T.length, row); } catch (e) {}
      turns.push({ r: 'u', t: x.t }); if (ans && ans.text) turns.push({ r: 'b', t: String(ans.text).slice(0, 300) });
    }
    return { rows, sum: summary(rows, stop), stop };
  }
  function summary(rows, stop) {
    const n = rows.length, live = rows.filter(r => r.live), ok = rows.filter(r => r.ok), ms = live.map(r => r.ms).sort((a, b) => a - b);
    const tools = {}; rows.forEach(r => r.tools.forEach(t => { tools[t] = (tools[t] || 0) + 1; }));
    const why = {}; rows.forEach(r => r.fails.forEach(f => { const k = f.replace(/\(.*$/, ''); why[k] = (why[k] || 0) + 1; }));
    return { n, live: live.length, ok: ok.length, rate: n ? Math.round(ok.length / n * 1000) / 10 : 0,
      fixed: rows.filter(r => r.fixed).length, droppedQ: rows.filter(r => r.dropped).length, numCaught: rows.filter(r => r.dropped0).length,
      p50: ms[Math.floor(ms.length / 2)] || 0, p95: ms[Math.floor(ms.length * 0.95)] || 0, in3s: ms.length ? Math.round(ms.filter(v => v <= 3000).length / ms.length * 1000) / 10 : 0,
      won: Math.round(rows.reduce((a, r) => a + r.won, 0)), sol: rows.filter(r => /sol/.test(r.model)).length, tools, why, stop: stop || '' };
  }
  /** 서버로 보낼 숫자만(문장·답 글 없음) */
  function report(sum, rows, meta) {
    return { v: 1, at: (meta && meta.at) || '', set: (meta && meta.set) || '', sum: { n: sum.n, live: sum.live, ok: sum.ok, rate: sum.rate, fixed: sum.fixed, droppedQ: sum.droppedQ, numCaught: sum.numCaught, p50: sum.p50, p95: sum.p95, in3s: sum.in3s, won: sum.won, sol: sum.sol, stop: sum.stop },
      tools: sum.tools, why: sum.why, rows: rows.slice(0, 200).map(r => [r.sid, r.i, r.ok ? 1 : 0, r.live ? 1 : 0, r.ms, r.won, r.fixed, r.dropped].concat([r.tools.join('+').slice(0, 80)])) };
  }
  const API = { turnsOf, estimate, grade, run, summary, report };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_LLMEVAL = API;
})(typeof window !== 'undefined' ? window : globalThis);
