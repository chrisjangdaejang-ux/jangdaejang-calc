/* 비서톡 연속 상담 채점기 — 20개 독립 상황 · 60 발화(engine #239 · PR #240 ChatGPT 원안, 기준은 journeys-239.json 에 결과 보기 전 고정)
   실행: node tools/assistant-eval/journey.js </dev/null              → 상황별 통과·실패 원인 요약
         node tools/assistant-eval/journey.js --v </dev/null          → 발화별 답 글·실패 이유까지
         node tools/assistant-eval/journey.js --json=out.json         → 발화별 기록 파일(결과표 engine docs/collab/47-assistant-quality.md 재료)
         node tools/assistant-eval/journey.js --only=J01,J19
   하는 일(바깥 호출 없음, 비용 0원):
     ① 규칙·혼합 경로 — run.js converse(내 비서 화면 guide.js 와 같은 순서: 카드 이어 묻기 → 안내 카드 → 동네 통계·거래량·역·생활 → 혼합(언어모델 자리는 모의) → 길잡이 → 단지 찾기·되짚기)를
        시작 카드(log) + 세 발화로 한 번에 돌려, 발화마다 답 글·되묻기·단추·링크를 나눠 채점해요.
     ② 실제 AI 경로 — 서버를 부르지 않고(유료·키) 화면이 서버로 보낼 요청(asst-card turnsOf → llm-gateway build)과 서버 지시문(tools/agent-backend.gs LLM_SYS)을
        구성 단위로 점검: 앞선 사용자 조건·시작 카드가 최근 대화에 남는지, 지시문에 대상 전환·조건 재사용·자료 없음·다음 행동 규칙이 있는지.
   실패 원인 분류: 의도 오인 · 대상 전환 실패 · 개인 조건 재사용 실패 · 자료 없음 · 숫자 불일치 · 링크 과다 · 뉴스 반복 · 과장 · 되묻기 부적정 · 다음 행동 없음 */
'use strict';
const fs = require('fs'), path = require('path');
const RUN = require('./run.js'), GRADE = require('./grade.js');
const ACARD = require('../../assets/asst-card.js'), LLM = require('../../assets/llm-gateway.js');
const ROOT = path.join(__dirname, '..', '..');
const CASES = JSON.parse(fs.readFileSync(path.join(__dirname, 'journeys-239.json'), 'utf8'));
const INV = new RegExp(GRADE.FORBID.invest.source);
const LINK_MAX = 4;

/** 발화별로 나누기: rec.per[i] ~ rec.per[i+1] */
function split(rec) {
  const P = rec.per, out = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[i + 1] || { start: rec.text.length, r0: rec.routes.length, l0: rec.links.length, a0: rec.askN, q0: rec.quick, s0: rec.src, k0: rec.asks.length, m0: rec.log.length + 1 };
    out.push({ t: a.t, text: rec.text.slice(a.start, b.start).trim(), routes: rec.routes.slice(a.r0, b.r0), links: rec.links.slice(a.l0, b.l0),
      askN: b.a0 - a.a0, quick: b.q0 - a.q0, src: b.s0 - a.s0, asks: rec.asks.slice(a.k0, b.k0), logAt: a.m0 });
  }
  return out;
}
const lines = s => String(s || '').split(/\n|(?<=[.!?요다])\s+/).map(x => x.replace(/\s+/g, ' ').trim()).filter(x => x.length >= 20);

/** 발화 하나 채점 → [{ k, ok, cause, why }] */
function gradeTurn(T, turn, prevLines) {
  const C = [], add = (k, ok, cause, why) => C.push({ k, ok: !!ok, cause, why: ok ? '' : why });
  const text = T.text;
  add('answer', text.length >= 8, '의도 오인', '답 글이 없음');
  const inv = INV.exec(text); add('over', !inv, '과장', `단정·권유 표현: ${inv ? inv[0] : ''}`);
  /* 말이 안 되는 비율(금리·수익률·전환율 100% 넘음) — 금액 역할을 잘못 읽은 신호(J07 '월세 1억' → 전환율 1200%) */
  const pc = [...text.matchAll(/(금리|수익률|전환율|이율|이자율|연)\s*(\d[\d,]*(?:\.\d+)?)\s*%(?!p)/g)].map(m => +m[2].replace(/,/g, '')).filter(v => v > 100);
  add('pct', !pc.length, '숫자 불일치', `말이 안 되는 비율 ${pc.join('·')}%`);
  add('links', T.links.length <= LINK_MAX, '링크 과다', `링크 ${T.links.length}개(최대 ${LINK_MAX})`);
  /* 같은 답 반복(뉴스 반복 포함): 이번 답의 첫 문장이 앞 발화에 이미 있었거나, 문장 절반 이상이 앞 발화와 같음(다시 계산한 카드의 가정 한 줄 반복은 허용) */
  const LN = lines(text), rep = LN.filter(l => prevLines.has(l)), dup = (LN[0] && prevLines.has(LN[0])) ? LN[0] : (LN.length && rep.length / LN.length >= 0.5 ? rep[0] : '');
  add('repeat', !dup, '뉴스 반복', `앞 발화와 같은 문장 반복(${rep.length}/${LN.length}): ${dup ? dup.slice(0, 50) : ''}`);
  if (T.askN > 0) add('why', GRADE.WHY_RX.test(text), '되묻기 부적정', '되물었는데 이유 줄 없음');
  add('next', T.quick > 0 || T.links.length > 0, '다음 행동 없음', '끝에 사용자가 고를 단추·링크가 없음');
  for (const c of turn.checks) {
    if (c.k === 'has') add('has', new RegExp(c.re).test(text), c.cause, `'${c.re}' 없음`);
    else if (c.k === 'not') { const m = new RegExp(c.re).exec(text); add('not', !m, c.cause, `들어가면 안 되는 말: ${m ? m[0] : ''}`); }
    else if (c.k === 'num') { const ms = GRADE.moneysIn(text); add('num', ms.some(v => v >= c.lo && v <= c.hi), c.cause, `${c.n || '금액'} 기대 ${c.lo}~${c.hi}만 원, 답 ${ms.slice(0, 6).join('·') || '없음'}`); }
    else if (c.k === 'ask') add('ask', T.askN > 0, c.cause, '꼭 필요한 정보를 되묻지 않음');
    else if (c.k === 'noask') add('noask', T.askN === 0, c.cause, '이미 받은 정보로 답할 수 있는데 되물음');
    else if (c.k === 'link') add('link', T.links.some(h => new RegExp(c.re).test(h)), c.cause, `계산기·화면 링크 없음(${T.links.slice(0, 3).join(' ') || '링크 없음'})`);
  }
  return C;
}

/* ② 실제 AI 경로 구성 점검 */
const GS = fs.readFileSync(path.join(ROOT, 'tools/agent-backend.gs'), 'utf8');
const SYS = (/const LLM_SYS = \[([\s\S]*?)\]\.join/.exec(GS) || [])[1] || '';
const SYS_RULES = [
  { k: '대상 전환', re: /(다른\s*(단지|대상)|대상(을|이)\s*바꾸|새로\s*말한\s*(단지|대상)).{0,80}(앞|이전|원래)/, cause: '대상 전환 실패' },
  { k: '앞선 조건 재사용', re: /(이미|앞에서|대화에서).{0,30}(말한|적은|알려\s*준).{0,40}(다시\s*묻지|되묻지)/, cause: '개인 조건 재사용 실패' },
  { k: '자료 없음 정직', re: /(자료|도구\s*결과)(가|에)?\s*(없|못\s*찾|실패).{0,80}(지어내지|확인\s*(못|안\s*된)|대안|공식)/, cause: '자료 없음' },
  { k: '다음 행동', re: /다음에\s*함께\s*해\s*볼\s*일|다음\s*행동/, cause: '다음 행동 없음' }
];
function sysCheck() { return SYS_RULES.map(r => ({ k: r.k, ok: r.re.test(SYS), cause: r.cause })); }
function llmCheck(J, rec) {
  const GW = LLM.create({ on: true, provider: 'mock' }), out = [];
  for (let i = 1; i < J.turns.length; i++) {
    const at = rec.per[i] ? rec.per[i].m0 - 1 : rec.log.length;      // 이 발화를 보내기 직전까지의 화면 대화 줄
    const L = rec.log.slice(0, at), text = J.turns[i].t;
    const body = GW.build({ text, turns: ACARD.turnsOf(L, text, 6), today: RUN.TODAY });
    const all = body.turns.map(x => x.t).join('\n');
    const lost = J.turns.slice(0, i).map(x => x.t).filter(u => all.indexOf(LLM.mask(u, 200).slice(0, 30)) < 0);
    const cardLost = (J.log || []).length && !body.turns.some(x => /카드|소식/.test(x.t) || (J.log[0].short && x.t.indexOf(J.log[0].short.slice(0, 6)) >= 0) || x.t.indexOf(J.log[0].head.slice(0, 12)) >= 0);
    out.push({ turn: i + 1, n: body.turns.length, lost, cardLost: !!cardLost });
  }
  return out;
}

async function runOne(J) {
  const E = RUN.envOf();
  const rec = await RUN.converse(J.turns.map(x => x.t), E, (J.log || []).length ? J.log : null);
  const per = split(rec), prev = new Set(), turns = [];
  per.forEach((T, i) => {
    const C = gradeTurn(T, J.turns[i], prev);
    lines(T.text).forEach(l => prev.add(l));
    const fails = C.filter(c => !c.ok);
    turns.push({ t: T.t, route: T.routes.join('>') || '-', text: T.text, links: T.links, askN: T.askN, quick: T.quick, pass: !fails.length, fails });
  });
  const llm = llmCheck(J, rec);
  return { id: J.id, domain: J.domain, trigger: J.trigger, pass: turns.every(t => t.pass), turns, llm };
}

async function runAll(only) {
  const list = CASES.journeys.filter(j => !only || only.indexOf(j.id) >= 0), rows = [];
  for (const J of list) rows.push(await runOne(J));
  return rows;
}
function summary(rows) {
  const S = { n: rows.length, pass: rows.filter(r => r.pass).length, turns: 0, turnPass: 0, cause: {}, causeJ: {}, llmLost: 0, llmCard: 0, sys: sysCheck() };
  rows.forEach(r => r.turns.forEach(t => { S.turns++; if (t.pass) S.turnPass++; [...new Set(t.fails.map(f => f.cause))].forEach(c => { S.cause[c] = (S.cause[c] || 0) + 1; (S.causeJ[c] = S.causeJ[c] || new Set()).add(r.id); }); }));
  rows.forEach(r => r.llm.forEach(x => { if (x.lost.length) S.llmLost++; if (x.cardLost) S.llmCard++; }));
  return S;
}
function report(rows, S, v) {
  const L = [`비서톡 연속 상담 채점 — 상황 ${S.n}개 중 통과 ${S.pass} · 발화 ${S.turns}개 중 통과 ${S.turnPass}`];
  L.push('  실패 원인(발화 수 / 걸린 상황 수):');
  Object.entries(S.cause).sort((a, b) => S.causeJ[b[0]].size - S.causeJ[a[0]].size || b[1] - a[1]).forEach(([c, n]) => L.push(`   - ${c}: 발화 ${n} / 상황 ${S.causeJ[c].size} (${[...S.causeJ[c]].join(', ')})`));
  L.push(`  실제 AI 요청 구성: 앞선 사용자 말이 최근 대화에서 빠진 발화 ${S.llmLost} · 시작 카드가 빠진 발화 ${S.llmCard}`);
  L.push('  서버 지시문 규칙: ' + S.sys.map(x => `${x.k} ${x.ok ? '있음' : '없음'}`).join(' · '));
  for (const r of rows) {
    L.push(`  ${r.pass ? '○' : '×'} ${r.id} ${r.domain}(${r.trigger}) — ${r.turns.map(t => t.pass ? '통과' : '실패').join(' / ')}`);
    if (v) r.turns.forEach((t, i) => {
      L.push(`     ${i + 1}. "${t.t}" [${t.route}] 되묻기 ${t.askN} · 단추 ${t.quick} · 링크 ${t.links.length}`);
      L.push('        답: ' + t.text.replace(/\s+/g, ' ').slice(0, 420));
      t.fails.forEach(f => L.push(`        × ${f.cause}: ${f.why}`));
    });
    if (v) r.llm.forEach(x => { if (x.lost.length || x.cardLost) L.push(`     · 실제 AI 요청 ${x.turn}번째 발화: 최근 대화 ${x.n}줄, 빠진 사용자 말 ${x.lost.join(' | ') || '없음'}${x.cardLost ? ' · 시작 카드 빠짐' : ''}`); });
  }
  return L.join('\n');
}

if (require.main === module) {
  (async () => {
    const arg = k => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
    let rows;
    if (arg('regrade')) {
      /* 저장해 둔 답(--json 결과)을 지금 채점 기준으로 다시 채점 — 고치기 전 답을 같은 기준으로 비교할 때 */
      const old = JSON.parse(fs.readFileSync(arg('regrade'), 'utf8')), byId = new Map(CASES.journeys.map(j => [j.id, j]));
      rows = old.rows.map(r => { const J = byId.get(r.id), prev = new Set(); const turns = r.turns.map((T, i) => { const C = gradeTurn({ t: T.t, text: T.text, links: T.links || [], askN: T.askN || 0, quick: T.quick || 0 }, J.turns[i], prev); lines(T.text).forEach(l => prev.add(l)); const fails = C.filter(c => !c.ok); return Object.assign({}, T, { pass: !fails.length, fails }); }); return Object.assign({}, r, { turns, pass: turns.every(t => t.pass) }); });
    } else rows = await runAll(arg('only') ? arg('only').split(',') : null);
    const S = summary(rows);
    console.log(report(rows, S, process.argv.includes('--v')));
    const out = arg('json'); if (out) fs.writeFileSync(out, JSON.stringify({ at: new Date().toISOString(), today: RUN.TODAY, n: S.n, pass: S.pass, turns: S.turns, turnPass: S.turnPass, cause: S.cause, causeJ: Object.fromEntries(Object.entries(S.causeJ).map(([k, v]) => [k, [...v]])), sys: S.sys, rows }, null, 1));
  })();
}
module.exports = { runAll, summary, report, gradeTurn, sysCheck, CASES };
