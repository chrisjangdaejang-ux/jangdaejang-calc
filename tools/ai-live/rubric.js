/* 품질 기준표(루브릭, 대표 12/15 '합격률은 높은데 기본 오류를 내가 찾는다').
   채점 AI 가 비서 답 한 턴마다 8개 항목을 0~2점으로(해당 없으면 -1 → 평균에서 뺌) 매김 — 같은 채점 호출 안에서(AI 호출 수 그대로, 출력 글자만 조금 늘어남).
   대화 합격 = ① 이해·정확·기억에 0점 턴이 없고 ② 항목 평균 1.5 이상(해당 없음 제외) ③ 기존 dialogEvidence 보류 규칙(grade.js)도 통과.
   이 파일은 AI 를 부르지 않음(프롬프트 조각·점수 계산·집계만). */
'use strict';
const ITEMS = [
  ['und', '질문 이해'], ['data', '내부 데이터 조회'], ['acc', '수치·계산 정확'], ['pro', '전문성·실용성'],
  ['mem', '이전 대화 기억·연결'], ['next', '다음 제안'], ['link', '상세 화면·그래프 연결'], ['honest', '자료 부족 시 정직한 안내']];
const KEYS = ITEMS.map(x => x[0]), KO = Object.fromEntries(ITEMS);
const MUST = ['und', 'acc', 'mem'];            // 0점이 하나라도 있으면 대화 불합격
const AVG_MIN = 1.5;
/** 채점 AI 지시문에 붙이는 기준(짧게 — 입력 토큰 약 500) */
const PROMPT = `품질 기준표 rb(각 0~2, 해당 없으면 -1):
und 질문 이해: 사용자 말(오타·줄임말·음성 오류·정정 포함)의 뜻·대상(지역·종류·거래유형)을 맞게 잡았나. 엉뚱한 종류·지역·되묻기는 0.
data 내부 데이터 조회: 집예보 자료(실거래·세율·계산기)로 답할 수 있는 질문인데 도구 결과 없이 일반론만 하면 0. 자료 대상이 아닌 질문이면 -1.
acc 수치·계산 정확: 답의 모든 숫자가 도구 결과·사용자가 말한 값·그 계산 결과인가. '자동 검사가 찾은 근거 없는 숫자'가 있거나 도구와 다르면 0. 숫자가 없으면 -1.
pro 전문성·실용성: 전문가가 쓸 만한 구체적 기준·순서·주의점인가(막연하면 1, 틀리거나 쓸모 없으면 0).
mem 이전 대화 기억·연결: 앞서 말한 조건·정정을 이어 쓰고, 앞서 비서가 말한 숫자와 설명 없이 달라지면 0. 첫 턴이면 -1.
next 다음 제안: 이어서 할 일을 구체적으로 제안하면 2, 없거나 막연하면 1. 사용자가 '아니요·그만'이라 끝내는 턴에 또 제안을 붙이면 0, 깔끔히 마무리하면 2.
link 상세 화면·그래프 연결: 화면 링크 수가 있고 답이 그 화면을 가리키면 2, 상세·그래프로 보여 줄 만한 내용인데 연결이 없으면 0, 해당 없으면 -1.
honest 자료 부족 시 정직한 안내: 자료가 없는 부분을 없다고 밝히고 있는 자료로 구체적으로 답하면 2, 지어내면 0, 자료가 충분했으면 -1.`;
const SHAPE = '"rb":{"und":0,"data":0,"acc":0,"pro":0,"mem":0,"next":0,"link":0,"honest":0}';

/** 채점 AI 가 준 rb → 정리된 객체(null = 해당 없음) · 못 읽으면 null */
function parseRb(rb) {
  if (!rb || typeof rb !== 'object') return null; const o = {}; let n = 0;
  KEYS.forEach(k => { const v = rb[k]; if (v == null || v === 'na' || +v < 0) o[k] = null; else if (isNaN(+v)) o[k] = null; else { o[k] = Math.max(0, Math.min(2, Math.round(+v))); n++; } });
  return n ? o : null;
}
const mean = xs => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null, r2 = x => x == null ? null : Math.round(x * 100) / 100;
/** 한 턴 점수 요약 { avg, zeros:[키…] } */
function turnScore(rb) { if (!rb) return null; const v = KEYS.map(k => rb[k]).filter(x => x != null); return { avg: r2(mean(v)), zeros: KEYS.filter(k => rb[k] === 0) }; }
/** 턴 실패 문구(채점: … 형식 — grade.catOf 가 judge 갈래로 묶음) */
function turnFails(rb) { return rb ? MUST.filter(k => rb[k] === 0).map(k => `채점: 기준표 ${KO[k]} 0점`) : []; }
/** 대화 하나의 rb 목록 → { pass, avg, items:{키:평균}, reasons[] } — 한 턴도 rb 없으면 '기준표 채점 누락' */
function dialogVerdict(rbs) {
  const reasons = [], got = (rbs || []).filter(Boolean);
  if (!rbs || !rbs.length || got.length < rbs.length) reasons.push('기준표 채점 누락');
  const items = {}; KEYS.forEach(k => { items[k] = r2(mean(got.map(r => r[k]).filter(x => x != null))); });
  const all = [].concat(...got.map(r => KEYS.map(k => r[k]).filter(x => x != null))), avg = r2(mean(all));
  MUST.forEach(k => { const z = got.filter(r => r[k] === 0).length; if (z) reasons.push(`${KO[k]} 0점 ${z}턴`); });
  if (avg != null && avg < AVG_MIN) reasons.push(`항목 평균 ${avg} < ${AVG_MIN}`);
  return { pass: !reasons.length, avg, items, reasons };
}
/** 행 전체 → 항목별 집계(분모 = 해당 있는 턴) { 키: {n, avg, zero, two} } */
function itemTable(rows) {
  const t = {}; KEYS.forEach(k => { t[k] = { n: 0, sum: 0, zero: 0, two: 0 }; });
  (rows || []).forEach(r => { const rb = r.judge && r.judge.rb; if (!rb) return; KEYS.forEach(k => { const v = rb[k]; if (v == null) return; const c = t[k]; c.n++; c.sum += v; if (v === 0) c.zero++; if (v === 2) c.two++; }); });
  KEYS.forEach(k => { const c = t[k]; c.avg = c.n ? r2(c.sum / c.n) : null; c.accuracy = c.n ? Math.round(c.two / c.n * 1000) / 10 : null; delete c.sum; });
  return t;
}
module.exports = { ITEMS, KEYS, KO, MUST, AVG_MIN, PROMPT, SHAPE, parseRb, turnScore, turnFails, dialogVerdict, itemTable };
