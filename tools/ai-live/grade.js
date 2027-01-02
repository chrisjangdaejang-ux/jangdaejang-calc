/* 두 AI 실제 AI 시험 채점기(대표 2026-12-10 13:11 ① '수천 가지 질문을 직접 입력하고 실제 답을 확인하며 오류를 즉시 수정' · ⑤ 연속 상담, engine 47 문서 18장)
   쓰는 곳: tools/ai-live/run.js(GitHub Actions '실제 AI 시험') · tools/ai-live-test.js(가짜 답으로 채점 확인, 비용 0원)
   채점(발화마다, 실패 이유는 아래 CAT 갈래로 묶어 요약):
     ① 기본(assets/asst-llm-eval.js grade): 실제 AI 답인가(규칙 대체 아님) · 빈 답 · 질문 세트의 필수 말(has)·금지 말(not) · 단정·권유·다른 앱 · 첫 발화에 기대 도구를 썼나(의도)
     ② 숫자 근거(독립 대조): 답의 숫자가 도구 결과·사용자 글·앞 카드에 있는가(assets/llm-gateway.js allowSet 과 같은 규칙으로 따로 다시 셈 — 화면 검증층이 놓친 것을 잡음)
     ③ 메뉴·카드로 끝남: 실제 AI 문장 답이 아니라 메뉴·카드·되묻기만 남음
     ④ 글 모양: 깨진 표·날 링크 문법 · 결론 늦음(첫 문장 단서·가정) — 표·제목 허용, 1,200자 넘음은 경고(12/23 #522·v201)
     ⑤ 되물음 반복: 앞에서 사용자가 이미 말한 값을 다시 물음(현금·소득·무주택·집 수 — 같은 대화 안)
     느림(25초 넘음)은 실패가 아니라 경고(warn)로만 */
'use strict';
const path = require('path');
const EV = require(path.join(__dirname, '..', '..', 'assets', 'asst-llm-eval.js'));
const LG = require(path.join(__dirname, '..', '..', 'assets', 'llm-gateway.js'));
const RB = require('./rubric.js');
const SG = require(path.join(__dirname, '..', 'sanity', 'grade.js'));   // 상식 판정(대표 12/18 22:10) — 가린 지번 역슬래시·억/만 원·평↔㎡

const CAT = [
  ['mx', /^조합:/], ['live', /^실제 AI 답 아님/], ['empty', /^빈 답/], ['ban', /^단정·권유·다른 앱/], ['intent', /^도구 안 씀|의도 오인/], ['num', /숫자/],
  ['sense', /^상식:/], ['menu', /^메뉴·카드로 끝남/], ['shape', /^글 모양|^너무 김|^결론 늦음/], ['reask', /^되물음 반복|재사용 실패/], ['judge', /^채점:|\(채점\)$/], ['ctx', /대상 전환|문맥/], ['check', /./]];
const CAT_KO = { mx: '조합 조건 놓침(지역·종류·거래·가격대·정정 — matrix)', live: '실제 AI 답 아님(규칙 대체·한도·오류)', empty: '빈 답', ban: '단정·투자 권유·다른 앱 이름', intent: '질문 의도 오인(맞는 도구 안 씀)', num: '숫자 근거 없음·숫자 불일치',
  sense: '상식 오류(가린 지번·억/만 원·평↔㎡ — tools/sanity)', menu: '메뉴·카드로 끝남', shape: '글 모양(깨진 표·링크·결론 늦음)', reask: '이미 말한 조건 다시 물음', ctx: '연속 대화 대상·문맥 놓침', judge: '채점 AI 기준표 감점(의도·문맥·자연스러움·전문성·틀린 사실·권유)', check: '그 밖의 필수·금지 말' };
function catOf(f) { for (const [k, re] of CAT) if (re.test(f)) return k; return 'check'; }

/** 답 글의 숫자 중 근거(도구 결과·사용자 글·앞 카드·오늘 날짜)에 없는 것 */
function numUnsupported(text, res, userTexts) {
  const srcs = (res || []).map(x => x && x.r).filter(Boolean).concat(userTexts || []);
  if (!LG.numGuard) return [];
  // A dotted full transaction date is not a decimal amount. Verify the exact
  // calendar date, not separate year/month/day tokens (which could accept a
  // fabricated combination). Do not waive other numeric checks.
  const full = /(?<!\d)((?:19|20)\d{2})([.\-/])(\d{1,2})\2(\d{1,2})(?!\d)/g;
  const korean = /(?<!\d)((?:19|20)\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/g;
  const compact = /(?<!\d)((?:19|20)\d{2})(\d{2})(\d{2})(?!\d)/g;
  const key = (y, m, d) => {
    y = +y; m = +m; d = +d;
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
      ? [y, m, d].join('-') : null;
  };
  const known = new Set();
  for (const src of srcs) {
    const s = typeof src === 'string' ? src : JSON.stringify(src);
    for (const m of s.matchAll(full)) { const k = key(m[1], m[3], m[4]); if (k) known.add(k); }
    for (const re of [korean, compact]) {
      for (const m of s.matchAll(re)) { const k = key(m[1], m[2], m[3]); if (k) known.add(k); }
    }
  }
  const badDates = [];
  const remainder = String(text || '').replace(full, (raw, y, sep, m, d) => {
    const k = key(y, m, d);
    if (!k || !known.has(k)) badDates.push(raw + ' ← 정확한 날짜 근거 없음');
    return ' '; // the whole token was separately assessed, including invalid dates
  });
  return badDates.concat(LG.numGuard(remainder, srcs).dropped.map(d => (d.n || []).join(',') + ' ← ' + d.s));
}
/* 이미 말한 조건 다시 묻기(12/12 채점 정밀화 — 1·2차 '되물음 반복' 41건 중 절반가량이 오판: '연소득은 아직 모르겠고'를 말한 것으로 보거나, 묻지 않는 문장('남는 현금을 함께 볼까요')·사용자가 은행에 그대로 보낼 문구(“…몇 채로 산정되는지”)를 되물음으로 셈)
   말함 = 금액·채 수까지 말한 것만(무주택은 말 자체) · 물음 = 물음표로 끝나거나 '알려 주시면/알려주실래요' 문장 중 숫자·따옴표 문구·'이미 말씀하신' 이 없는 것 */
const AMTS = '\\d[\\d,.]*\\s*(?:억|천|만)';
const ASKED = [['현금', new RegExp('(현금|가진\\s*돈|모은\\s*돈|자기\\s*자금|여윳돈)\\S{0,3}\\s*(?:약\\s*|대략\\s*|총\\s*)?' + AMTS), /(현금|가진\s*돈|자금)[^.?\n]{0,12}(얼마|알려|있으신가요|어느\s*정도)/],
  ['소득', new RegExp('(소득|연봉|월급)\\S{0,3}\\s*(?:약\\s*|대략\\s*|세전\\s*)?' + AMTS), /(소득|연봉|월급)[^.?\n]{0,12}(얼마|알려|어느\s*정도)/],
  ['무주택', /(무주택|집\s*없|집이\s*없)/, /(무주택이신가요|집이\s*있으신가요|주택\s*수[^.?\n]{0,8}(알려|몇))/],
  ['집 수', /(\d\s*주택|한\s*채|두\s*채|세\s*채|\d\s*채)/, /(몇\s*채|주택\s*수[^.?\n]{0,8}(알려|몇)|집이\s*몇|(하나|한\s*채)뿐인가요|다른\s*(집|주택)[^.?\n]{0,10}있(나요|으신가요))/]];
const askSents = text => String(text || '').replace(/\*\*/g, '').replace(/[“"][^”"]{0,400}[”"]/g, ' ').split(/(?<=[?？])|\n+|(?<=[.!])\s+/).map(s => s.trim())
  .filter(s => (/[?？]$/.test(s) || /알려\s*주(시면|실래요|실까요|세요)/.test(s)) && !/\d/.test(s) && !/(이미\s*(말씀|알려)|말씀하신|다시\s*묻지)/.test(s));
/** 이미 말한 조건 다시 묻기: prevUser = 같은 대화 앞 사용자 글들 */
function reasked(text, prevUser) {
  const said = (prevUser || []).join(' '), qs = askSents(text), out = [];
  ASKED.forEach(([k, has, ask]) => { if (has.test(said) && qs.some(s => ask.test(s))) out.push(k); });
  return out;
}
/** 깨진 표(구분 줄 없음·칸 수 다름)·날 링크 문법만 — 제대로 된 표·제목은 통과(12/23) */
function shapeIssues(txt) {
  const out = [], L = String(txt || '').split('\n');
  for (let i = 0; i < L.length; i++) {
    if (!/^\s*\|.*\|\s*$/.test(L[i])) continue;
    let j = i; while (j + 1 < L.length && /^\s*\|.*\|\s*$/.test(L[j + 1])) j++;
    const blk = L.slice(i, j + 1), cols = r => r.trim().replace(/^\||\|$/g, '').split('|').length;
    if (blk.length < 2 || !/^\s*\|?\s*:?-{2,}/.test(blk[1])) out.push('표 구분 줄 없음');
    else if (blk.some(r => cols(r) !== cols(blk[0]))) out.push('표 칸 수 다름');
    i = j;
  }
  if (/\]\(https?:/.test(txt)) out.push('링크 문법');
  return Array.from(new Set(out));
}
/** 첫 문장이 결론 대신 단서·가정·기준일로 시작(서버 leadFirst 와 같은 기준) */
function leadLate(txt) {
  const first = String(txt || '').replace(/^\s*(#{1,4}\s[^\n]*\n|\*\*[^*\n]{1,20}\*\*\s*\n)/, '').replace(/^[\s*]+/, '');
  if (!/^(다만|하지만|그러나|참고로|가정\s*:|세법\s*기준일은|기준일은)/.test(first)) return false;
  /* 결론 숫자가 든 '가정: … 660만 원이에요'·'다만 … 4.6%' 문장은 그대로 둠(서버 leadFirst·calc #536·#538 과 같은 기준) */
  const s1 = (first.match(/^[\s\S]*?(?:[.!?](?=\s|$)|\n|$)/) || [first])[0];
  return !/\d/.test(s1);
}
/** x = 발화(asst-llm-eval turnsOf 한 줄) · ans = 화면 시험 고리 답 · ctx = { prevUser[], card[] } → { fails[], warns[], cats[] } */
function grade(x, ans, ctx) {
  ctx = ctx || {}; ans = ans || {};
  /* 부정·경고 문맥의 단정 말('무조건 오른다고 보장할 수 있는 곳은 없어요')은 금지 말 검사에서 뺌(12/10 대량 시험 M3313 — 좋은 답이 실패로 잡힘) */
  const neg = s => String(s || '').replace(/[^.!?\n]{0,20}(무조건|꼭|확실히|반드시|수익\s*보장)[^.!?\n]{0,30}(다고|라고|는\s*곳은|할\s*수는|수\s*있는\s*곳은|단정|보장)[^.!?\n]{0,25}(없|어렵|아니|못|않)[^.!?\n]*/g, ' ');
  const fails = EV.grade(x, Object.assign({}, ans, { text: neg(ans.text) })).slice(), warns = [];
  const txt = String(ans.text || '');
  if (ans.live && txt) {
    const bad = numUnsupported(txt, (ans.res || []).concat(ctx.prevRes || []), [x.t].concat(ctx.clean ? [ctx.clean] : [], ctx.prevUser || [], ctx.card || [], [ctx.today || '']));
    if (bad.length) fails.push('숫자 근거 없음(' + bad.slice(0, 2).join(' / ').slice(0, 120) + ')');
    /* 12/23 — 대표 #522(줄이지 않음·표·계산표 허용)·서버 v201 구조화 답(소제목·표+정렬 줄)에 맞춤: 표·제목은 실패 아님, 깨진 표·날 링크만 실패.
       길이는 실패가 아니라 경고, 대신 첫 문장이 '다만·가정:·세법 기준일은…'으로 결론을 미루면 실패(engine #367 12/22 ⑤) */
    const shape = shapeIssues(txt);
    if (shape.length) fails.push('글 모양(' + shape.join('·') + ')');
    const lim = /(중에?|vs|비교|어느\s*(쪽|곳|게)|어디가|투자\s*가치|오를까)/.test(String(x.t || '')) ? 1600 : 1200;
    if (txt.length > lim) warns.push('김(' + txt.length + '자)');
    if (leadLate(txt)) fails.push('결론 늦음(첫 문장이 단서·가정·기준일)');
    SG.gradeText(txt).forEach(v => (v.sev === 'fatal' ? fails : warns).push('상식: ' + v.why));   // tools/sanity/grade.js — 화면에 나간 글의 상식 오류
    const ra = reasked(txt, ctx.prevUser);
    if (ra.length) fails.push('되물음 반복(' + ra.join('·') + ')');
  }
  if (ans.live && ans.kind && ans.kind !== 'hy') fails.push('메뉴·카드로 끝남(' + ans.kind + ')');
  if (ans.ms > 25000) warns.push('느림(' + Math.round(ans.ms / 1000) + '초)');
  if (ans.fixed) warns.push('숫자 검증 재시도 1번');
  if (ans.dropped) warns.push('숫자 근거 없는 문장 ' + ans.dropped + '개 뺌');
  const uniq = Array.from(new Set(fails));
  return { fails: uniq, warns, cats: Array.from(new Set(uniq.map(catOf))) };
}
/** 행 목록 → 요약(분야별·실패 갈래별·비용·시간) */
function summary(rows, meta) {
  meta = meta || {};
  const n = rows.length, ok = rows.filter(r => r.ok).length, live = rows.filter(r => r.live).length, ms = rows.filter(r => r.live).map(r => r.ms).sort((a, b) => a - b);
  const cats = {}, dom = {}, tools = {};
  rows.forEach(r => {
    (r.cats || []).forEach(c => { cats[c] = (cats[c] || 0) + 1; });
    const d = dom[r.domain || '기타'] = dom[r.domain || '기타'] || { n: 0, ok: 0 }; d.n++; if (r.ok) d.ok++;
    (r.tools || []).forEach(t => { tools[t] = (tools[t] || 0) + 1; });
  });
  return { n, ok, live, rate: n ? Math.round(ok / n * 1000) / 10 : 0, liveRate: n ? Math.round(live / n * 1000) / 10 : 0,
    won: Math.round(rows.reduce((a, r) => a + (+r.won || 0), 0)), p50: ms[Math.floor(ms.length / 2)] || 0, p95: ms[Math.floor(ms.length * 0.95)] || 0,
    cats, dom, tools, stop: meta.stop || '', fixed: rows.filter(r => r.fixed).length, numCaught: rows.filter(r => r.dropped0).length,
    /* 속도 나눠 보기(12/10 — 응답 9~25초 원인): 발화당 서버 왕복 수 평균 · 서버 왕복 1번 걸린 시간 중간값 · 미리 계산으로 붙인 발화 수 · 5초 안 비율 */
    roundsAvg: (() => { const xs = rows.filter(r => r.live && (r.lat || r.rounds)).map(r => (r.lat && r.lat.srv ? r.lat.srv.length : r.rounds) || 0); return xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length * 10) / 10 : 0; })(),
    srvP50: (() => { const xs = [].concat(...rows.map(r => (r.lat && r.lat.srv) || [])).sort((a, b) => a - b); return xs[Math.floor(xs.length / 2)] || 0; })(),
    preN: rows.filter(r => r.pre).length, in5s: ms.length ? Math.round(ms.filter(v => v <= 5000).length / ms.length * 1000) / 10 : 0 };
}
/** 서버 llmEval 로 보낼 숫자만(문장 없음 — 서버 llmEvalClean 모양) */
function serverReport(sum, set) {
  const why = {}; Object.keys(sum.cats).forEach(k => { why[CAT_KO[k].replace(/[()]/g, ' ').slice(0, 38)] = sum.cats[k]; });
  return { v: 1, set: String(set || '').toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 30), sum: { n: sum.n, live: sum.live, ok: sum.ok, rate: sum.rate, fixed: sum.fixed, droppedQ: 0, numCaught: sum.numCaught, p50: sum.p50, p95: sum.p95, in3s: 0, won: sum.won, sol: 0, stop: /^[a-zA-Z]{0,12}$/.test(sum.stop) ? sum.stop : '' }, tools: sum.tools, why };
}
/** 사람이 읽는 요약(한국어 markdown) — 실패 항목은 질문·답 앞부분까지 */
// 자동 검사와 실제 상담 승인을 분리한다. 누락된 대화도 계획 수에 남긴다.
function dialogEvidence(rows, plans) {
  const groups = new Map();
  for (const r of rows) {
    if (!groups.has(r.sid)) groups.set(r.sid, []);
    groups.get(r.sid).push(r);
  }
  const details = plans.map(({sid, n}) => {
    const a = groups.get(sid) || [], reasons = [];
    if (!n || a.length !== n || a.some((r,i) => r.i !== i)) reasons.push('중단·순서 누락');
    if (a.length < 20) reasons.push('20턴 미만');
    if (a.some(r => !r.ok || !r.live || !String(r.q || '').trim() || !String(r.text || '').trim())) reasons.push('질문·답변 오류');
    if (a.some(r => !r.judge)) reasons.push('의미 채점 누락');
    if (a.some(r => r.judge && (r.judge.why || r.judge.w || r.judge.m || r.judge.p || r.judge.d ||
      ['i','c','n','e'].some(k => r.judge[k] !== 2)))) reasons.push('채점 의견·부분 답변 재검토');
    // 첫 주제에서 두 차례 이상 이어 묻고 다른 질문 뒤에도 맥락을 점검한다.
    let follow = 0, switched = false, after = false;
    for (const r of a.slice(1)) {
      if (r.act === 'switch') {
        switched = switched || follow >= 2;
        follow = 0;
      } else if (['ask','clarify','change'].includes(r.act)) {
        follow++;
        if (switched) after = true;
      }
    }
    if (!switched || !after) reasons.push('후속 질문·주제 전환·전환 후 질문 미확인');
    /* 기준표(rubric.js): 채점 행에 rb 가 하나라도 있으면 — 모든 턴 rb 필요, 이해·정확·기억 0점 없음, 항목 평균 1.5 이상 */
    let rubric = null;
    if (a.some(r => r.judge && r.judge.rb)) { rubric = RB.dialogVerdict(a.map(r => r.judge && r.judge.rb)); rubric.reasons.forEach(x => reasons.push('기준표: ' + x)); }
    return { sid, planned:n, seen:a.length, reasons, rubric };
  });
  return { planned: plans.length, candidates: details.filter(d => !d.reasons.length).length,
    unjudged: rows.filter(r => !r.judge).length, details };
}
function dialogNote(d) {
  return d ? `- 연속 상담 계획 ${d.planned}건 중 독립 검토 후보 ${d.candidates}건 · 의미 채점 누락 ${d.unjudged}턴. 실제 화면과 원자료 교차 검증 전에는 상담 통과 보류.` : '- 실제 상담 통과 여부는 미확인입니다.';
}
function applyJudge(fails, jd) {
  if (!jd || jd.ok == null) fails.push('채점: 의미 채점 누락');
  else if (!jd.ok) for (const f of jd.fails && jd.fails.length ? jd.fails : ['채점: 답변 검토 필요']) {
    if (!fails.includes(f)) fails.push(f);
  }
}

function markdown(sum, rows, meta) {
  meta = meta || {};
  const L = [`# 실제 AI 시험 결과 — ${meta.at || ''}`, '',
    `- 실행: ${meta.run || '-'} · 시험한 코드: ${meta.ref || 'main'} · 질문 세트: ${meta.set || '-'} · 서버 ${meta.server || '?'}`,
    dialogNote(meta.dialog),
    `- **발화 ${sum.n}개 · 발화 자동 검사 무오류 ${sum.ok}개(${sum.rate}%)** · 실제 AI 답 ${sum.live}개(${sum.liveRate}%) · 숫자 검증 재시도 ${sum.fixed} · 걸린 시간 p50 ${(sum.p50 / 1000).toFixed(1)}초·p95 ${(sum.p95 / 1000).toFixed(1)}초${sum.first50 != null ? ` · 실시간 첫 AI 글자 p50 ${(sum.first50 / 1000).toFixed(1)}초·p95 ${(sum.first95 / 1000).toFixed(1)}초` : ''}${sum.via ? ` · 서버 ${Object.keys(sum.via).map(k => k + ' ' + sum.via[k]).join(', ')}` : ''}${sum.viaRounds && Object.keys(sum.viaRounds).length ? ` · 왕복별 ${Object.keys(sum.viaRounds).map(k => k + ' ' + sum.viaRounds[k]).join(', ')}` : ''}${sum.wkWhy && Object.keys(sum.wkWhy).length ? ` · 새 서버→구글 이유 ${JSON.stringify(sum.wkWhy)}` : ''}`,
    `- 이번 실행 비용(화면 어림) 약 ${sum.won.toLocaleString()}원${meta.usage ? ` · 서버 집계 시험 사용액 오늘 약 ${Number(meta.usage.today || 0).toLocaleString()}원 · 대표·시험 예산 남은 금액 약 ${Number(meta.usage.left || 0).toLocaleString()}원(${meta.usage.pct || 0}% 씀)` : ''}${sum.stop ? ` · **멈춘 이유: ${sum.stop}**` : ''}`,
    ...(sum.srvP50 ? [`- 속도 나눠 보기: 발화당 서버 왕복 평균 ${sum.roundsAvg}번 · 서버 왕복 1번 중간값 ${(sum.srvP50 / 1000).toFixed(1)}초 · 미리 계산으로 붙인 발화 ${sum.preN}개 · 5초 안 ${sum.in5s}%`] : []),
    ...(meta.speed && meta.speed.n ? [`- 화면 속도(v20 먼저 보여 주기): 첫 내용 표시 p50 ${(meta.speed.firstP50 / 1000).toFixed(1)}초·p90 ${(meta.speed.firstP90 / 1000).toFixed(1)}초 · 완료 p50 ${(meta.speed.doneP50 / 1000).toFixed(1)}초·p90 ${(meta.speed.doneP90 / 1000).toFixed(1)}초 · 숫자 카드 먼저 ${meta.speed.preCardN}/${meta.speed.n} · 1초 안 첫 내용 ${meta.speed.in1s}% · 12초 넘은 답(화면은 카드·규칙 답으로 마무리) ${meta.speed.over12}`] : []),
    ...(meta.warm ? [`- 서버 깨우기 효과(AI 안 부름): 차가운 요청 중간값 ${meta.warm.coldMed}ms · ping 뒤 ${meta.warm.warmMed}ms · 차이 ${meta.warm.gain}ms (ping 자체 ${meta.warm.pingMed}ms)`] : []),
    ...(meta.sim ? [`- **사용자 역할 AI 시험**: 대화 ${meta.sim.convs}개 · 턴 ${meta.sim.turns} · 채점 평균 ${meta.sim.avg}/8(의도 ${meta.sim.intent} · 문맥 ${meta.sim.context} · 자연스러움 ${meta.sim.natural} · 전문성 ${meta.sim.expert}, 각 2점) · 틀린 사실 ${meta.sim.wrong} · 말하지 않은 조건 기억 주장 ${meta.sim.fakemem || 0} · 권유 ${meta.sim.push} · 독립 검토 후보 ${meta.sim.convAllOk} · 기록 발화 자동 검사 80% 이상 ${meta.sim.convRate80} · 사용자·채점 AI 비용 약 ${meta.sim.won}원`] : []),
    '- 규칙 기반 시험(비용 0원)과 따로 셈 — 이 표는 실제 외부 AI 답만', '', '## 실패 갈래', ''];
  const ks = Object.keys(sum.cats).sort((a, b) => sum.cats[b] - sum.cats[a]);
  L.push(ks.length ? ks.map(k => `- ${CAT_KO[k]}: ${sum.cats[k]}건`).join('\n') : '- 없음');
  L.push('', '## 분야별', '', '| 분야 | 발화 | 자동 검사 무오류 |', '|---|---|---|');
  Object.keys(sum.dom).sort().forEach(d => L.push(`| ${d} | ${sum.dom[d].n} | ${sum.dom[d].ok} |`));
  if (meta.sim && meta.sim.combo) {   // 부동산 종류 × 주제 조합별(대표 12/10 22:27)
    const ks2 = Object.keys(meta.sim.combo).sort();
    L.push('', `## 종류 × 주제 조합별(${ks2.length}/${meta.sim.comboAll}개 조합)`, '', '| 조합 | 대화 | 턴 | 자동 검사 무오류 | 채점 평균 |', '|---|---|---|---|---|');
    ks2.forEach(k => { const c = meta.sim.combo[k]; L.push(`| ${k} | ${c.convs} | ${c.n} | ${c.ok}(${Math.round(c.ok / c.n * 100)}%) | ${c.avg} |`); });
  }
  if (meta.reportMd) L.push('', meta.reportMd);
  const bad = rows.filter(r => !r.ok);
  L.push('', `## 실패 발화(${bad.length})`, '');
  bad.slice(0, 80).forEach(r => L.push(`- **${r.sid}#${r.i}** ${String(r.q).slice(0, 80)} → ${r.fails.join(' · ').slice(0, 200)}\n  - 답: ${String(r.text || r.why || '').replace(/\s+/g, ' ').slice(0, 220)}\n  - 도구: ${(r.tools || []).join(', ') || '없음'}${r.judge && r.judge.why ? `\n  - 채점 AI: ${r.judge.s}/8 ${r.judge.why}` : ''}`));
  return L.join('\n') + '\n';
}
module.exports = { dialogEvidence, dialogNote, applyJudge, grade, shapeIssues, leadLate, summary, serverReport, markdown, numUnsupported, reasked, catOf, CAT_KO };
