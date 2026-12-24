/* AI 답 구조(데이터 계약)·화면(디자인) 분리 시험 — 대표 12/22 22:08 '디자인을 바꿔도 수치·통계·계산 결과가 변하지 않게'
   ① 구조(answer-schema build): 핵심 결론·소제목·주의할 점·비교표(정렬 기준)·계산표·그래프·기준·근거·끝 질문
   ② 화면(answer-render body) 숫자 보존: 구조의 계산표·비교표·그래프 숫자가 화면 글자에 모두 그대로 — 하나라도 다르면 실패(디자인 수정이 숫자를 바꾸면 여기서 걸림)
   ③ 접기 없음(#440)·기준·근거·결론·끝 질문이 화면에 · 글자만 대체 답(toPlain)에도 같은 숫자
   ④ 일부러 숫자를 바꾼 가짜 화면은 ②가 잡아냄(시험의 시험) ⑤ 파일 경계: 화면 파일은 도구·자료 파일을 부르지 않음
   실행: node tools/answer-contract-test.js */
'use strict';
const fs = require('fs'), path = require('path');
const AS = require('../assets/answer-schema.js'), AV = require('../assets/answer-render.js'), H = require('../assets/assistant-hybrid.js');
const F = require('./fixtures/answer-hy.json');
let fail = 0, n = 0;
const check = (name, ok, extra) => { n++; if (!ok) { fail++; console.log('✗ ' + name, extra !== undefined ? JSON.stringify(extra).slice(0, 500) : ''); } else console.log('✓ ' + name); };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const text = h => h.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ');
/** 구조 숫자가 화면 글자에 모두 있는지 — 빠진 숫자 목록 */
function missingNums(S, html) {
  const T = text(html), miss = [];
  const need = AS.numbers(S), have = (T.match(/\d[\d,.]*/g) || []).reduce((m, x) => { m[x] = (m[x] || 0) + 1; return m; }, {});
  const cnt = need.reduce((m, x) => { m[x] = (m[x] || 0) + 1; return m; }, {});
  Object.keys(cnt).forEach(k => { if ((have[k] || 0) < cnt[k]) miss.push(k); });
  return miss;
}
const BY = {}; F.forEach(f => { BY[f.id] = f.hy; });

/* ① 구조 */
const S1 = AS.build(BY['consult-jeju']);
check('① 핵심 결론 = 첫 문단', /^제주 한림읍 계획관리지역 1만 평이라면/.test(S1.conclusion));
check('① 소제목 나눔(규모 계산·활용 방안 순위·주의할 점)', ['규모 계산', '활용 방안 순위', '주의할 점'].every(t => S1.sections.some(s => s.title === t)), S1.sections.map(s => s.title));
check('① 주의할 점 항목 2개', S1.cautions.length === 2 && /필지마다/.test(S1.cautions[0]), S1.cautions);
check('① 놓치기 쉬운 점은 따로', S1.miss.length === 1 && /농지전용/.test(S1.miss[0]));
check('① 끝 질문', S1.ask === '어떤 방향을 생각하세요?');
check('① 핵심 수치 타일(kpis)은 만들지 않음 — 도구 숫자는 AI 가 본문 문장·표로(대표 12/23 22:46)', AS.build({ t: '답', nums: [{ what: '대출 한도', value: '4억 2,000만 원', basis: '집값 6억 · LTV 70%' }] }).kpis.length === 0 && AS.build({ t: '대출 한도는 5억이에요' }).kpis.length === 0);
const SM = AS.build({ t: '결론이에요.\n\n**비교**\n정렬: 최저 가점 낮은 순\n| 단지 | 최저 |\n|---|---|\n| 가 | 27점 |\n| 나 | 28점 |\n\n**주의할 점**\n- 과거 결과예요.\n\n출처·기준일: 청약홈(2026년 11월 13일 기준)' });
check('① v201 구조: 본문 표의 정렬 기준·출처 줄·주의할 점을 읽음', SM.mdTables.length === 1 && SM.mdTables[0].sort_basis === '최저 가점 낮은 순' && SM.mdTables[0].rows.length === 2 && /2026년 11월 13일/.test(SM.srcLine) && SM.cautions[0] === '과거 결과예요.', SM);
check('① 질문 성격: 제도(rule)', S1.type === 'rule', S1.type);
const S2 = AS.build(BY['calc-acq']);
check('① 계산 질문 → type calc · 계산표 1개', S2.type === 'calc' && S2.calc.length === 1);
const S3 = AS.build(BY['compare-cy']);
check('① 비교표 · 정렬 기준("최저 가점 낮은 순") 표시', S3.type === 'compare' && S3.tables.length === 1 && S3.tables[0].sort_basis === '최저 가점 낮은 순' && S3.tables[0].from === 'tool', S3.tables[0] && S3.tables[0].sort_basis);
const S4 = AS.build(BY['trend-vol']);
check('① 흐름 질문 → 그래프 자료(도구 값만)·type trend', S4.type === 'trend' && S4.charts.length === 1 && S4.charts[0].series[0].values.join(',') === '412,1033,987');
check('① 그래프 검사: x·값 길이가 다르면 버림', !AS.validChart({ x: ['a', 'b'], series: [{ values: [1] }] }) && !AS.validChart({ x: ['a'], series: [{ values: ['1'] }] }));
const ch = AS.chartsOf([{ tool: 'trade_volume', r: { ok: true, asOf: '2026년 11월 계약까지', value: { area: '노원구', kindKo: '아파트 매매', monthly: [['202609', 412], ['202610', 1033], ['202611', 987]] } } }, { tool: 'trade_volume', r: { ok: false } }]);
const chd = AS.chartsOf([{ tool: 'trade_volume', r: { ok: true, value: { area: '제주시', dong: '애월읍', kindKo: '토지 매매', monthly: [['202609', 1], ['202610', 2], ['202611', 3]] } } }]);
check('① 그래프 제목: 월별 건수는 시·군·구 전체 — 읍·면 이름을 붙이지 않음', chd[0].cap === '제주시 전체 토지 매매 월별 거래 건수', chd[0].cap);
check('① chartsOf: 거래량 월별 → 막대 자료, 실패 결과는 안 씀', ch.length === 1 && ch[0].x.join(',') === '26.9,26.10,26.11' && ch[0].unit === '건', ch);

/* ② 화면 숫자 보존 · ③ 접기 없음·기준·근거 */
F.forEach(f => {
  const S = AS.build(f.hy), full = H.html(f.hy, { esc, href: x => x, row: 1 });
  const h = AV.body(Object.assign({}, S, { conclusion: '', body: [], miss: [], ask: '' }), { esc, href: x => x });   // AI 글을 빼고 도구 자료 칸만 — 같은 숫자가 글에 있어 가려지지 않게
  check(`② ${f.id}: 구조 숫자가 화면 자료 칸에 모두 그대로`, !missingNums(S, h).length && !missingNums(S, full).length, missingNums(S, h));
  check(`③ ${f.id}: 접기 없음·결론·기준·근거 보임`, !/<details/.test(full) && text(full).indexOf(text(AV.md(S.conclusion, esc)).trim().slice(0, 20)) >= 0 && S.asOf.every(a => text(full).indexOf(a) >= 0) && S.sources.every(s => text(full).indexOf(s.t) >= 0));
  const P = AS.toPlain(S);
  check(`③ ${f.id}: 글자만 대체 답에도 같은 숫자`, AS.numbers(S).every(x => P.indexOf(x) >= 0), AS.numbers(S).filter(x => P.indexOf(x) < 0));
});
check('③ 비교표 행 순서 그대로(정렬을 화면이 바꾸지 않음)', (() => { const h = text(AV.body(S3, { esc, href: x => x })); return h.indexOf('27점') < h.indexOf('28점') && h.indexOf('28점') < h.indexOf('29점'); })());
check('③ 그래프 숫자 화면에(412·1,033·987건)', /412건[\s\S]*1,033건[\s\S]*987건/.test(text(AV.body(S4, { esc, href: x => x }))));

/* ④ 시험의 시험: 숫자를 바꾸는 가짜 화면은 잡힘 */
const bad = AV.body(Object.assign({}, S2, { conclusion: '', body: [], miss: [], ask: '' }), { esc, href: x => x }).replace('660만 원', '661만 원');
check('④ 숫자를 바꾼 화면은 실패로 잡힘', missingNums(S2, bad).length > 0);

/* ⑤ 파일 경계 */
const RS = fs.readFileSync(path.join(__dirname, '../assets/answer-render.js'), 'utf8');
check('⑤ 화면 파일은 도구·자료·계산 파일을 부르지 않음', !/require\(|JDJ_ATOOLS|JDJ_TAX|fetch\(/.test(RS));
const HS = fs.readFileSync(path.join(__dirname, '../assets/assistant-hybrid.js'), 'utf8');
check('⑤ 혼합 답은 구조→화면으로만 그림(AI 답 본문 직접 조립 없음)', /V.body\(A.build\(hy\)/.test(HS) && !/<div class="hy-lead">/.test(HS));
const IX = fs.readFileSync(path.join(__dirname, '../assistant/index.html'), 'utf8');
check('⑤ 내 비서 화면이 구조·화면 파일을 혼합 답보다 먼저 읽음', IX.indexOf('answer-schema.js?v=') > 0 && IX.indexOf('answer-render.js?v=') > IX.indexOf('answer-schema.js?v=') && IX.indexOf('assistant-hybrid.js?v=') > IX.indexOf('answer-render.js?v='));
const GS = fs.readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8');
check('⑤ 서버 v201 이상 · 0-8 답 구조 규칙(결론·소제목·정렬 표·주의할 점·출처·기준일) · 다시 쓰기에 정정 말 금지', Number((/const SERVER_VERSION = 'v(\d+)';/.exec(GS) || [])[1]) >= 201 && /'0-8\. 답 구조/.test(GS) && /정렬: ○○ 순/.test(GS) && /출처·기준일: ○○/.test(GS) && /고쳤다는 말 없이 처음 답처럼/.test(GS) && GS.indexOf('v201 변경 요약') < GS.indexOf('v200 변경 요약'));
check('⑤ 계약 문서', fs.existsSync(path.join(__dirname, '../docs/answer-contract.md')));
console.log(`\n${n - fail}/${n} 통과`);
process.exit(fail ? 1 : 0);
