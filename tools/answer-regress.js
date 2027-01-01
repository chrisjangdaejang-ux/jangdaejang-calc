/* AI 답 상설 회귀 판정(대표 12/22 22:08 ⑦ — 표 누락·불필요한 카드·틀린 수치·날짜 누락·정렬 오류·412px 화면 오류)
   입력: tools/asst-free-live.js 결과(운영 화면에서 실제 AI 답 + 화면 점검 ui) · 사례: tools/ai-live/regress/*.json(user 말이 같은 턴에 must·mustNot·ui 적용)
   사용: node tools/answer-regress.js 결과.json[,다른.json] [--strict]  → 실패 목록, 실패가 있으면 종료 코드 1
   모든 턴에 공통 검사: 경쟁사 이름 · 집예보 이름 미래 가격 · 출처 없는 지역 시세 문장 · 가로 넘침(412px) · 접힌 칸 · AI 연결 실패
   사례별(ui): table(표 있어야) · chart(그래프 있어야) · date(실제 날짜) · cards(규칙 카드 수 상한) · sort({col, dir} 표 열 숫자 순서)
   시험: tools/answer-regress-test.js(CI — 저장된 운영 답으로 판정, 일부러 틀린 답은 잡아냄) */
'use strict';
const fs = require('fs'), path = require('path');
const COMP = /(호갱노노|직방|다방|네이버\s*부동산|부동산\s*114|리치고|아실|밸류맵|디스코|KB\s*부동산|부동산플래닛|땅야|랜드북|피터팬|부동산지인)/;
const FUT = /(집예보[^.\n]{0,40}(오를|상승할|하락할|예측)|\d+(?:\.\d+)?\s*%\s*(?:오를|상승할|하락할)\s*(?:것|전망))/;
const DATE = /\d{4}년\s*\d{1,2}월(\s*\d{1,2}일)?|\d{4}\.\s?\d{1,2}(\.\s?\d{1,2})?/;
const PRICE = /[^.\n]*(시세|호가|땅값|지가|전세가|매매가|임대료|분양가)[^.\n]*\d[\d,.]*\s*(억|만\s*원|만원|천만)[^.\n]*/g;
const SRC = /(실거래|거래|신고|국토교통부|한국부동산원|집예보|공시|조사|통계|중간값|가운데|기준|R-ONE|청약홈)/;
const flat = s => String(s || '').replace(/\s+/g, '');
function loadCases(dir) {
  dir = dir || path.join(__dirname, 'ai-live', 'regress'); const out = [];
  fs.readdirSync(dir).filter(f => /\.json$/.test(f)).forEach(f => { try { [].concat(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))).forEach(c => c && c.user && out.push(c)); } catch (e) {} });
  return out;
}
/** 표 한 열의 숫자 순서(화면 글자에서 표 줄을 찾기 어려워 답 글의 'N~M점'·'N점' 순서로 봄) */
function sortOK(a, sort) {
  const nums = (String(a).match(/(\d{1,2})~\d{1,2}점/g) || []).map(x => +x.split('~')[0]);
  if (nums.length < 3) return true;
  const xs = nums.slice(0, 6);
  for (let i = 1; i < xs.length; i++) if (sort.dir === 'asc' ? xs[i] < xs[i - 1] : xs[i] > xs[i - 1]) return false;
  return true;
}
function judgeTurn(t, c) {
  const a = String(t.a || ''), ui = t.ui || {}, f = [];
  if (!(t.tr || []).some(x => x && x.live)) f.push('AI 연결 실패(실제 AI 답 아님)');
  if (COMP.test(a)) f.push('경쟁사 이름: ' + COMP.exec(a)[0]);
  if (FUT.test(a)) f.push('미래 가격: ' + FUT.exec(a)[0].slice(0, 40));
  (a.match(PRICE) || []).forEach(s => { if (!SRC.test(s) && !/(공사비|건축비|비용|예를 들어|가정|이면|라면)/.test(s)) f.push('출처 없는 시세 문장: ' + s.trim().slice(0, 60)); });
  if (ui.ovf || ui.wide) f.push('412px 가로 넘침');
  if (ui.details) f.push('접힌 칸');
  if (c) {
    (c.must || []).forEach(m => { if (!new RegExp(m.re).test(a)) f.push(`필수 없음(${m.why || m.re})`); });
    (c.mustNot || []).forEach(m => { if (new RegExp(m.re).test(a)) f.push(`금지 있음(${m.why || m.re})`); });
    const u = c.ui || {};
    if (u.table && !(ui.tables > 0)) f.push('표 누락');
    if (u.chart && !(ui.charts > 0)) f.push('그래프 누락');
    if (u.date && !DATE.test(a)) f.push('날짜 누락');
    if (u.cards != null && ui.cards > u.cards) f.push(`불필요한 카드 ${ui.cards}개`);
    if (u.sort && !sortOK(a, u.sort)) f.push(`정렬 오류(${u.sort.col} ${u.sort.dir === 'asc' ? '낮은' : '높은'} 순 아님)`);
  }
  return f;
}
/* 사례 고르기(ChatGPT calc #1002 8239870992 — 마지막 말만 같으면 다른 대화에도 사례 규칙을 강제하던 것):
   앞 말(prior)이 있는 사례는 그 대화의 바로 앞 사용자 말들이 prior 끝부분과 같을 때만 적용(앞 대화가 다르면 공통 검사만).
   prior 가 없는 사례는 예전처럼 마지막 말만으로. 같은 말 사례가 여럿이면 앞 말이 맞는 것 → prior 없는 것 순(덮어쓰기 없음) */
function pickCase(list, prevQs) {
  if (!list || !list.length) return null;
  const pv = (prevQs || []).map(flat);
  const ctxOk = c => { const p = (c.prior || []).map(flat); if (!p.length) return false; if (pv.length < p.length) return false; const tail = pv.slice(pv.length - p.length); return p.every((x, k) => x === tail[k]); };
  return list.find(ctxOk) || list.find(c => !(c.prior || []).length) || null;
}
function judge(results, cases) {
  const byUser = {}; (cases || []).forEach(c => { (byUser[flat(c.user)] = byUser[flat(c.user)] || []).push(c); });
  const out = [];
  (results || []).forEach(r => (r.turns || []).forEach((t, i) => { const c = pickCase(byUser[flat(t.q)], (r.turns || []).slice(0, i).map(x => x && x.q)); const fl = judgeTurn(t, c); out.push({ id: r.id, i, q: String(t.q || '').slice(0, 40), case: c ? c.id : '', fails: fl }); }));
  return out;
}
module.exports = { judge, judgeTurn, loadCases, sortOK, pickCase };
if (require.main === module) {
  const files = String(process.argv[2] || '').split(',').filter(Boolean);
  const res = [].concat(...files.map(fp => JSON.parse(fs.readFileSync(fp, 'utf8'))));
  const J = judge(res, loadCases()), bad = J.filter(x => x.fails.length);
  bad.forEach(x => console.log(`✗ ${x.id}#${x.i}${x.case ? ' [' + x.case + ']' : ''} ${x.q} — ${x.fails.join(' · ')}`));
  console.log(`\n${J.length}턴 중 실패 ${bad.length} · 사례 맞춘 턴 ${J.filter(x => x.case).length}`);
  process.exitCode = bad.length ? 1 : 0;
}
