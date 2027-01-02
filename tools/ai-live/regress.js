/* 영구 회귀 등록부(대표 12/15 '하나 고치면 다른 게 깨진다'): 실제 AI 시험에서 실패한 턴을 영구 재생 사례로 모아 두고, 매 실행 맨 앞에서 다시 물어 봄.
   사례 파일: tools/ai-live/regress/*.json (사례 하나 또는 배열)
   { id, category, date, source(실행 번호), status:'fixed'|'open', fixedAt, note, prior:[앞 사용자 말…], user:'실패한 턴의 사용자 말',
     must:[{re,why}], mustNot:[{re,why}], stable:[{re(첫 묶음=금액),why}], judgeWhy, manual(true=자동 통과해도 독립 의미 확인 전엔 고침 후보 아님), base(true=일반 AI보다 못함으로 떨어진 사례 — only 에 base/baseweb 가 있으면 같은 대화로 일반 AI 와 비교해 '일반 AI가 나음'이면 실패) }
   - status 'fixed'(이미 고친 것) 인데 다시 실패하면 → '기존 기능 오류 발생'(회귀) · 'open' 은 아직 못 고친 것(계속 실패 표시, 회귀 아님)
   - 재생 비용: (앞 말 수 + 1) 턴의 실제 AI 답. 채점 AI 는 안 부름(검사는 정규식·grade.js 자동 검사) → 같은 질문 수 기준 사용자 역할·채점 비용 없음
   - 재생 순수 함수(replayCase)는 질문 함수(ask)를 받아서 시험 코드가 가짜 ask 로도 돌릴 수 있음 */
'use strict';
const fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, 'regress');
const KINDS = ['아파트', '오피스텔', '빌라', '다세대', '연립', '단독', '다가구', '상가', '토지', '꼬마빌딩', '공장', '창고'];
/* 끝내는 말 뒤 추가 제안 — '필요하실 때 이어서 도와드릴게요'·'언제든 말씀해 주세요' 같은 짧은 맺음말은 제안이 아님(12/15 정리, 12/19 S002 거짓 '다시 깨짐') */
const CLOSE_OFFER = '(원하시면|드릴까요|할까요|추천|살펴볼까요|확인해\\s*볼까요|(?<!(필요하실\\s*때|필요하시면|언제든)\\s*(다시\\s*|이어서\\s*)?)(도와|알려)\\s*드릴게요)';
const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function loadRegistry(dir) {
  dir = dir || DIR; if (!fs.existsSync(dir)) return [];
  const out = [];
  fs.readdirSync(dir).filter(f => /\.json$/.test(f)).sort().forEach(f => {
    let j; try { j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { return; }
    (Array.isArray(j) ? j : [j]).forEach(c => { if (c && c.id && c.user) out.push(Object.assign({ status: 'fixed', prior: [], must: [], mustNot: [], stable: [] }, c)); });
  });
  return out;
}
/** 재생할 사례 고르기: only(id 목록) · category 일부 · fixed 먼저(회귀 감지가 목적) · 예산(원)/턴당 비용으로 개수 제한 · max */
function select(cases, o) {
  o = o || {}; let xs = cases.slice();
  if (o.only) { const ids = new Set(String(o.only).split(',').map(s => s.trim())); xs = xs.filter(c => ids.has(c.id)); }
  if (o.category) xs = xs.filter(c => String(c.category || '').includes(o.category));
  xs.sort((a, b) => (a.status === 'fixed' ? 0 : 1) - (b.status === 'fixed' ? 0 : 1) || String(a.id).localeCompare(String(b.id)));
  if (+o.max > 0) xs = xs.slice(0, +o.max);
  if (+o.budget > 0 && +o.perTurn > 0) { let sum = 0; xs = xs.filter(c => { const w = (Math.min(c.prior.length, o.maxPrior || 12) + 1) * o.perTurn; if (sum + w > o.budget) return false; sum += w; return true; }); }
  return xs;
}
const amt = s => String(s == null ? '' : s).replace(/[\s,원약]/g, '');
/** 정규식 검사: 답 글이 must 에 모두 맞고 mustNot 에 안 맞나 + stable(앞 답과 숫자 달라짐) */
function check(c, text, prevAnswers) {
  const fails = [], t = String(text || '');
  (c.must || []).forEach(m => { try { if (!new RegExp(m.re).test(t)) fails.push(`등록 사례: 있어야 할 말 없음(${m.why || m.re})`); } catch (e) {} });
  /* soft:true 인 mustNot 은 '의심'만(ChatGPT HOLD #955 8170316838 — 낱말·금액 일치만으로 확정 실패하지 않음): fails.soft 에 모아 의미 비교로 넘김 */
  const soft = [];
  (c.mustNot || []).forEach(m => { try { if (new RegExp(m.re).test(t)) (m.soft ? soft : fails).push(`등록 사례: ${m.soft ? '의심 — ' : ''}있으면 안 되는 말(${m.why || m.re})`); } catch (e) {} });
  fails.soft = soft;
  (c.stable || []).forEach(s => {
    try { const re = new RegExp(s.re), cur = re.exec(t); if (!cur) return;
      const before = (prevAnswers || []).map(a => re.exec(String(a || ''))).filter(Boolean).map(m => amt(m[1] || m[0]));
      const now = amt(cur[1] || cur[0]);
      if (before.length && before.some(b => b && now && b !== now) && !/(기준|조건이?\s*(다르|바뀌|달라)|달라|바뀌|다만|정정|반영|DSR|LTV|DTI|한도에?\s*따라)/.test(t)) fails.push(`등록 사례: 앞 답과 숫자가 설명 없이 달라짐(${s.why || s.re}: ${before[before.length - 1]} → ${now})`);
    } catch (e) {} });
  return fails;
}
/** 사례 하나 재생. askFn(t, hist, prevUser) → 답({live,text,...}). gradeFn(x, ans, ctx) → {fails}. 앞 사용자 말은 순서대로 물어 앞 대화를 실제 AI 답으로 쌓음 */
async function replayCase(c, askFn, gradeFn, opt) {
  opt = opt || {}; const prior = (c.prior || []).slice(-(opt.maxPrior || 12)), skip = (c.prior || []).length - prior.length, hist = [], prevUser = [], answers = [], prevRes = [], priorFails = []; let won = 0, turns = 0;
  const push = (q, ans) => { hist.push({ r: 'u', t: q }); prevUser.push(q); if (ans && ans.text) { const s0 = String(ans.text).replace(/\*\*/g, ''); hist.push({ r: 'b', t: s0.length > 200 ? s0.slice(0, 140) + ' … ' + s0.slice(-57) : s0 }); answers.push(String(ans.text)); } };
  for (const q of prior) { const a = await askFn(q, hist.slice(-6), prevUser.slice(-40)); won += +(a && a.won) || 0; turns++; if (!a || !a.live) return { id: c.id, status: c.status, category: c.category, inconclusive: true, why: 'prior:' + String(a && a.why || 'notlive'), q: c.user, text: '', fails: [], ok: false, won, turns };
    /* 앞 턴도 채점(engine #367 12/19 ⑤ — 마지막 턴만 보면 앞 턴의 '중도금 금액 없음'을 놓침): priorChecks[k] = { at: 앞 말 번호(0부터), must, mustNot } */
    const at = turns - 1 + skip; (c.priorChecks || []).filter(pc => +pc.at === at).forEach(pc => check({ must: pc.must, mustNot: pc.mustNot }, a.text, answers).forEach(f => priorFails.push(`앞 턴 #${at}: ${f}`)));
    ((a && a.res) || []).forEach(z => { if (z && z.r && z.r.ok) prevRes.push(z); }); push(q, a); }
  const histBefore = hist.slice(-6);   // 마지막 질문 직전 대화(일반 AI 비교 base 사례에서 같은 대화를 그대로 넘김)
  const ans = await askFn(c.user, hist.slice(-6), prevUser.slice(-40)); won += +(ans && ans.won) || 0; turns++;
  const row = { id: c.id, status: c.status, category: c.category, q: c.user, text: String(ans && ans.text || '').slice(0, 2500), kind: ans && ans.kind || '', live: !!(ans && ans.live), tools: (ans && ans.tools) || [], won, turns, ms: ans && ans.ms || 0,
    res: ((ans && ans.res) || []).slice(0, 8).map(x => ({ tool: x && x.tool, ok: !!(x && x.r && x.r.ok), why: x && x.r && x.r.why || '', args: JSON.stringify(x && x.args || {}).slice(0, 160) })), fixed: ans && ans.fixed || 0, dropped: ans && ans.dropped || 0, rounds: ans && ans.rounds || 0 };   // 12/15: 실패 원인을 로그에서 바로 보게(산출물은 내려받기 막힘)
  if (!ans || !ans.live) return Object.assign(row, { inconclusive: true, why: String(ans && ans.why || 'notlive'), fails: [], ok: false });
  const g = gradeFn ? gradeFn({ t: c.user, checks: [], tools: [], first: false }, ans, { prevUser, card: [], prevRes: prevRes.slice(-30) }) : { fails: [] };   // prevRes: 앞 턴 도구 결과도 숫자 근거(12/19 ⑤ MX007·MX023 거짓 '다시 깨짐')
  const ck = check(c, ans.text, answers);
  row.fails = Array.from(new Set(priorFails.concat(g.fails || [], ck))); row.ok = !row.fails.length; row.suspect = ck.soft || [];   // 의심(soft)은 실패가 아님 — 의미 비교 필요(아래 run.js)
  row.regression = !row.ok && c.status === 'fixed';
  if (c.base) row.histBefore = histBefore;
  if (c.manual) row.manual = 1;   // 의미 판정 대기(사람·독립 확인 전에는 '고침 후보'로 올리지 않음 — ChatGPT #986 8207065195: 상대 비교 동률은 둘 다 틀려도 통과)
  return row;
}
/** 재생 결과 요약 { n, pass, fail, inconclusive, regressed:[id], stillOpen:[id], fixedNow:[id], manualOk:[id](manual 사례 — 자동 통과지만 독립 의미 확인 전엔 고침 후보 아님) } */
function summarize(rows) {
  const rs = rows || [], dec = rs.filter(r => !r.inconclusive);
  return { n: rs.length, pass: dec.filter(r => r.ok).length, fail: dec.filter(r => !r.ok).length, inconclusive: rs.filter(r => r.inconclusive).length,
    regressed: dec.filter(r => !r.ok && r.status === 'fixed').map(r => r.id), stillOpen: dec.filter(r => !r.ok && r.status !== 'fixed').map(r => r.id), fixedNow: dec.filter(r => r.ok && r.status === 'open' && !r.manual).map(r => r.id), manualOk: dec.filter(r => r.ok && r.status === 'open' && r.manual).map(r => r.id),
    won: Math.round(rs.reduce((a, r) => a + (+r.won || 0), 0) * 10) / 10, turns: rs.reduce((a, r) => a + (r.turns || 0), 0) };
}

/* ---------- 실패한 행 → 사례 ---------- */
const FAIL_WORDS = /(실패|틀림|오류|없음|놓침|부자연|반복|권유|단정|누락)/;
/** 채점 의견·실패 문구에서 '있으면 안 되는 말'을 끌어냄(보수적 — 잘못 만들면 재생이 헛경보) */
function deriveRules(row, rows) {
  const must = [], mustNot = [], txt = String(row.text || ''), said = rows.filter(r => r.sid === row.sid && r.i <= row.i).map(r => r.qc || r.q).join(' '), why = [row.judge && row.judge.why, (row.fails || []).join(' ')].join(' ');
  /* ① 종류 오인: 채점 의견이 어떤 부동산 종류를 언급하는데 그 말이 답에는 있고 사용자 말에는 없음 → 그 말을 답에 쓰지 말 것 */
  KINDS.forEach(k => { if (why.includes(k) && txt.includes(k) && !said.includes(k) && /(종류|엉뚱|섞|다른|잘못|아닌|포함|오인)/.test(why)) mustNot.push({ re: esc(k) + '(?!.{0,12}(제외|아닌|빼|말고))', why: `${k}을(를) 섞어 답함` }); });
  /* ② 근거 없는 숫자: '숫자 근거 없음(2억 3천 ← …)' 의 숫자 */
  const nm = /숫자 근거 없음\(([^←)]+)←/.exec(why); if (nm) nm[1].split(',').map(s => s.trim()).filter(s => /\d/.test(s) && !said.includes(s)).slice(0, 2).forEach(s => mustNot.push({ re: esc(s), why: `근거 없는 숫자 ${s}` }));
  /* ③ 짧은 아니요·그만 뒤에 또 제안: 다음 제안 0점 */
  if (/^(아니|ㄴㄴ|됐|괜찮|그만|없어)/.test(String(row.qc || row.q).trim()) && row.judge && row.judge.rb && row.judge.rb.next === 0) mustNot.push({ re: CLOSE_OFFER, why: '끝내는 말에 추가 제안' });
  /* ④ 되묻기 반복·메뉴로 끝남·모양 같은 자동 검사는 재생 때 grade.js 가 다시 잡으므로 규칙 없음 */
  return { must, mustNot };
}
const catOfRow = row => row.combo || (row.judge && row.judge.rb ? (Object.entries(row.judge.rb).filter(([, v]) => v === 0).map(([k]) => 'q:' + k)[0]) : '') || row.domain || '기타';
/** 결과 파일 rows → 사례들. o = { run, date, only(sid#i 목록), status, must, mustNot, max } */
function fromRows(rows, o) {
  o = o || {}; const only = o.only ? new Set(String(o.only).split(',').map(s => s.trim())) : null, out = [], seen = new Set();
  (rows || []).forEach(r => {
    if (!r || r.ok || !r.live || r.regressId) return;   // 실제 AI 답이 나온 실패 턴만(서버 오류·재생 행 제외)
    const key = `${r.sid}#${r.i}`; if (only && !only.has(key)) return;
    const prior = rows.filter(x => x.sid === r.sid && x.i < r.i).sort((a, b) => a.i - b.i).map(x => x.q);
    const id = `${o.date || ''}-${String(r.sid).replace(/[^A-Za-z0-9가-힣_-]/g, '')}-${r.i}`.replace(/^-/, ''); if (seen.has(id)) return; seen.add(id);
    const d = deriveRules(r, rows), mk = (xs, why) => String(xs || '').split('||').filter(Boolean).map(re => ({ re, why }));
    out.push({ id, category: catOfRow(r), date: o.date || '', source: o.run || '', status: o.status || 'open', note: '', seed: r.seed || '', prior, user: r.q, must: d.must.concat(mk(o.must, '수동 지정')), mustNot: d.mustNot.concat(mk(o.mustNot, '수동 지정')), stable: [],
      judgeWhy: String(r.judge && r.judge.why || '').slice(0, 200), failed: (r.fails || []).slice(0, 4), lastAnswer: String(r.text || '').slice(0, 300) });
  });
  return +o.max > 0 ? out.slice(0, +o.max) : out;
}
function writeCases(cases, dir) {
  dir = dir || DIR; fs.mkdirSync(dir, { recursive: true }); const have = new Set(loadRegistry(dir).map(c => c.id)), added = [];
  cases.forEach(c => { if (have.has(c.id)) return; fs.writeFileSync(path.join(dir, c.id.replace(/[^A-Za-z0-9가-힣_.-]/g, '_') + '.json'), JSON.stringify(c, null, 1) + '\n'); added.push(c.id); });
  return added;
}
module.exports = { CLOSE_OFFER, DIR, loadRegistry, select, check, replayCase, summarize, deriveRules, fromRows, writeCases, catOfRow };
