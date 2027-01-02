/* 실행 결과 보고(대표 12/15): ① 규칙 경로 답 vs 실제 AI 답 ② 분류별(종류×주제 · 기준표 항목) 정확도 ③ 오류 유형 묶음 ④ 회귀 재생 결과(기존 기능 오류 발생 목록) ⑤ 비용.
   AI 호출 없음 — 결과 행(rows)·재생 행(regRows)만 읽음. 같은 내용을 기계가 읽는 JSON(summary.json)으로도 냄. */
'use strict';
const RB = require('./rubric.js'), RG = require('./regress.js');
const pct = (a, b) => b ? Math.round(a / b * 1000) / 10 : null, won = x => Math.round((+x || 0) * 10) / 10;

/** 규칙 경로 vs 실제 AI: 실제 AI = live 이고 kind 가 hy(문장 답) · 나머지(규칙 대체·카드·메뉴·오류)는 규칙 경로 */
function ruleVsAi(rows) {
  const isAi = r => r.live && (!r.kind || r.kind === 'hy'), ai = rows.filter(isAi), rule = rows.filter(r => !isAi(r)), why = {};
  rule.forEach(r => { const k = r.live ? '카드·메뉴(' + (r.kind || '?') + ')' : '규칙 대체·오류(' + String(r.why || '이유 없음').replace(/^chat:/, '').slice(0, 20) + ')'; why[k] = (why[k] || 0) + 1; });
  return { total: rows.length, ai: ai.length, aiOk: ai.filter(r => r.ok).length, aiRate: pct(ai.filter(r => r.ok).length, ai.length), rule: rule.length, ruleOk: rule.filter(r => r.ok).length, ruleWhy: why };
}
/** 종류×주제 조합별 + 기준표 항목별 */
function categories(rows) {
  const by = {};
  rows.forEach(r => { if (!r.combo) return; const c = by[r.combo] = by[r.combo] || { n: 0, ok: 0, convs: new Set(), q: [] }; c.n++; if (r.ok) c.ok++; c.convs.add(r.sid); if (r.judge && r.judge.rb) { const t = RB.turnScore(r.judge.rb); if (t && t.avg != null) c.q.push(t.avg); } });
  const combo = {}; Object.keys(by).sort().forEach(k => { const c = by[k]; combo[k] = { convs: c.convs.size, n: c.n, ok: c.ok, rate: pct(c.ok, c.n), rubric: c.q.length ? Math.round(c.q.reduce((a, b) => a + b, 0) / c.q.length * 100) / 100 : null }; });
  const kind = {}, topic = {};
  Object.keys(combo).forEach(k => { const [a, b] = k.split('×'), c = combo[k]; [[kind, a], [topic, b]].forEach(([m, key]) => { const x = m[key] = m[key] || { n: 0, ok: 0 }; x.n += c.n; x.ok += c.ok; }); });
  [kind, topic].forEach(m => Object.keys(m).forEach(k => { m[k].rate = pct(m[k].ok, m[k].n); }));
  return { combo, kind, topic, items: RB.itemTable(rows) };
}
/* 오류 유형: 실패 문구·채점 의견을 유형으로 묶음(앞에서 먼저 맞는 것 하나 — 한 턴이 여러 유형이면 각각 셈) */
const CLUSTERS = [
  ['질문 이해 실패(종류·지역·대상 오인)', /(기준표 질문 이해|의도 오인|의도 벗어남|도구 안 씀|종류|지역을 .{0,6}(오인|잘못)|단지 이름|엉뚱)/],
  ['숫자·계산 오류', /(기준표 수치|숫자|사실·숫자 틀림|계산|틀린 사실|전문성·정확성|가격 종류 섞|참고에 숫자)/],
  ['앞 대화 기억·정정 반영 실패', /(기준표 이전 대화|앞 문맥|되물음|말하지 않은 조건|정정|이미 말한|재사용|대상 전환|문맥)/],
  ['자료 있는데 없다고 하거나 조회 안 함', /(자료 없음으로 끝냄|일반 지식 안 답함|없다고|기준표 내부 데이터)/],
  ['규칙·메뉴·카드로 대체(실제 AI 답 아님)', /(실제 AI 답 아님|메뉴·카드|빈 답)/],
  ['제안·마무리·권유 문제', /(단정|권유|추천|제안|과장)/],
  ['개인정보·광고', /(개인정보|광고|홍보)/],
  ['표현·모양(자연스러움·길이·표)', /(글 모양|너무 김|부자연|자연스)/],
  ['등록 사례 위반(회귀)', /등록 사례/]];
function clusterOf(s) { for (const [k, re] of CLUSTERS) if (re.test(s)) return k; return '기타'; }
function errorTypes(rows) {
  const out = {}, ex = {};
  rows.filter(r => !r.ok).forEach(r => { const ks = new Set((r.fails || []).map(clusterOf)); if (!ks.size && r.judge && r.judge.why) ks.add(clusterOf(r.judge.why)); ks.forEach(k => { out[k] = (out[k] || 0) + 1; (ex[k] = ex[k] || []).length < 3 && ex[k].push(`${r.sid || r.id}#${r.i == null ? '' : r.i}`); }); });
  return Object.keys(out).sort((a, b) => out[b] - out[a]).map(k => ({ type: k, n: out[k], examples: ex[k] }));
}
/** 전체 요약 객체(JSON 로 저장) */
function build(o) {
  const rows = o.rows || [], reg = o.regRows || [], rs = RG.summarize(reg), cost = o.cost || {};
  const dialogs = (o.dialog && o.dialog.planned) || new Set(rows.map(r => r.sid)).size;
  const verdicts = o.verdicts || {}, vs = Object.values(verdicts);
  return { v: 1, at: o.at || '', run: o.run || '', ref: o.ref || '', seeds: o.seeds || [], ruleVsAi: ruleVsAi(rows), categories: categories(rows), errorTypes: errorTypes(rows),
    rubric: { dialogs: vs.length, pass: vs.filter(x => x.pass).length, mustItems: RB.MUST, avgMin: RB.AVG_MIN, avgAll: (() => { const a = vs.map(x => x.avg).filter(x => x != null); return a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length * 100) / 100 : null; })() },
    regress: Object.assign({ cases: reg.map(r => ({ id: r.id, status: r.status, ok: !!r.ok, inconclusive: !!r.inconclusive, regression: !!r.regression, fails: (r.fails || []).slice(0, 3) })) }, rs),
    cost: { total: won(cost.total), assistantAndSystem: won(cost.assistant), userRole: won(cost.user), judge: won(cost.judge), regress: won(rs.won), dialogs, perDialog: dialogs ? won((+cost.total || 0) / dialogs) : null, perTurn: rows.length ? won((+cost.total || 0) / rows.length) : null } };
}
/** 사람이 읽는 한국어 markdown */
function markdown(S) {
  const L = [], p = x => x == null ? '-' : x + '%';
  L.push('## 이번 실행 보고(기준표·회귀·유형)', '');
  const a = S.ruleVsAi;
  L.push(`### ① 답 경로: 규칙 경로 vs 실제 AI`, `- 실제 AI 답 ${a.ai}개(자동 검사 무오류 ${a.aiOk} · ${p(a.aiRate)}) · 규칙 경로·카드·메뉴·오류 ${a.rule}개(무오류 ${a.ruleOk})${Object.keys(a.ruleWhy).length ? ' — ' + Object.entries(a.ruleWhy).map(([k, v]) => `${k} ${v}`).join(', ') : ''}`, '');
  const c = S.categories;
  L.push('### ② 분류별 정확도', '');
  L.push('| 기준표 항목 | 해당 턴 | 평균(0~2) | 만점(2점) 비율 | 0점 턴 |', '|---|---|---|---|---|');
  RB.KEYS.forEach(k => { const t = c.items[k]; L.push(`| ${RB.KO[k]} | ${t.n} | ${t.avg == null ? '-' : t.avg} | ${p(t.accuracy)} | ${t.zero} |`); });
  if (Object.keys(c.kind).length) { L.push('', '| 부동산 종류 | 턴 | 무오류 |', '|---|---|---|'); Object.keys(c.kind).sort().forEach(k => L.push(`| ${k} | ${c.kind[k].n} | ${c.kind[k].ok}(${p(c.kind[k].rate)}) |`));
    L.push('', '| 주제 | 턴 | 무오류 |', '|---|---|---|'); Object.keys(c.topic).sort().forEach(k => L.push(`| ${k} | ${c.topic[k].n} | ${c.topic[k].ok}(${p(c.topic[k].rate)}) |`));
    const worst = Object.entries(c.combo).filter(([, v]) => v.n >= 4).sort((x, y) => x[1].rate - y[1].rate).slice(0, 8);
    if (worst.length) { L.push('', '낮은 조합(종류×주제, 턴 4개 이상) 하위 8:'); worst.forEach(([k, v]) => L.push(`- ${k}: 무오류 ${v.ok}/${v.n}(${p(v.rate)}) · 기준표 평균 ${v.rubric == null ? '-' : v.rubric}`)); } }
  const r = S.rubric; L.push('', `- 대화 합격(이해·정확·기억에 0점 없음 + 항목 평균 ≥ ${r.avgMin}): ${r.pass}/${r.dialogs}개 · 항목 평균 ${r.avgAll == null ? '-' : r.avgAll}`, '');
  L.push('### ③ 오류 유형(채점 의견·실패 문구 묶음)', '');
  L.push(S.errorTypes.length ? S.errorTypes.map(e => `- ${e.type}: ${e.n}턴 (예: ${e.examples.join(', ')})`).join('\n') : '- 없음', '');
  const g = S.regress; L.push('### ④ 회귀 재생(영구 등록부)', '');
  if (!g.n) L.push('- 이번 실행은 회귀 재생을 하지 않았어요(regress=1 이 아니거나 예산 부족).');
  else { L.push(`- 재생 ${g.n}건: 통과 ${g.pass} · 실패 ${g.fail} · 판정 불가(서버·실제 AI 아님) ${g.inconclusive} · 비용 약 ${g.won}원`);
    if (g.regressed.length) L.push(`- **기존 기능 오류 발생(이미 고친 것이 다시 실패) ${g.regressed.length}건: ${g.regressed.join(', ')}**`); else L.push('- 기존 기능 오류 발생: 없음');
    if (g.stillOpen.length) L.push(`- 아직 못 고친 사례 계속 실패: ${g.stillOpen.join(', ')}`);
    if (g.fixedNow.length) L.push(`- 이번에 처음 통과(open → fixed 로 바꿀 후보): ${g.fixedNow.join(', ')}`);
    if ((g.manualOk || []).length) L.push(`- 자동으로는 통과했지만 의미 판정 대기(독립 확인 전 fixed 금지): ${g.manualOk.join(', ')}`);
    g.cases.filter(x => !x.ok && !x.inconclusive).forEach(x => L.push(`  - ${x.id}(${x.status}): ${x.fails.join(' | ').slice(0, 200)}`)); }
  const k = S.cost; L.push('', '### ⑤ 비용', `- 이번 실행 약 ${k.total}원(비서 답 ${k.assistantAndSystem} · 사용자 역할 ${k.userRole} · 채점 ${k.judge}) · 대화당 약 ${k.perDialog == null ? '-' : k.perDialog}원 · 턴당 약 ${k.perTurn == null ? '-' : k.perTurn}원 · 회귀 재생 ${k.regress}원(별도)`);
  if (S.seeds && S.seeds.length) L.push('', `- 다시 만들기: 다양성 시드(날짜#번호) — ${S.seeds.slice(0, 12).join(', ')}${S.seeds.length > 12 ? ' …(전체는 summary.json)' : ''} → \`--seed=<시드>\``);
  return L.join('\n') + '\n';
}
module.exports = { ruleVsAi, categories, errorTypes, clusterOf, CLUSTERS, build, markdown };
