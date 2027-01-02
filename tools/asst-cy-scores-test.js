/* 내 비서 cy_scores(지역 청약 당첨 가점 단지 예시) · '조건 직접 입력해서 찾기' 분야 화면 — node tools/asst-cy-scores-test.js
   대표 12/17 13:22: ① '서울에서 청약 당첨되려면 몇 점?'에 단지 예시 없이 '고정 기준 없어요' ② '고양시 최근 청약 점수'에 '찾지 못했어요'
   ③ 조건 직접 입력 단추가 청약·대출·양도세 화면이 아니라 전체(길잡이)로 감
   자료: tools/fixtures/cy-scores — jangdaejang-data 2026-12-15 청약홈 공식 당첨 가점(서울 전체, 경기는 고양·수원만) */
'use strict';
const fs = require('fs'), path = require('path');
const FX = p => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'cy-scores', p + '.json'), 'utf8'));
const C = require('../assets/asst-cy-scores.js'), TL = require('../assets/assistant-tools.js'), HY = require('../assets/assistant-hybrid.js');
let ok = 0, bad = 0;
const check = (n, c, d) => { if (c) ok++; else { bad++; console.log('실패: ' + n, d !== undefined ? JSON.stringify(d).slice(0, 400) : ''); } };
const E = { ix: { sgg: { 41281: { name: '고양시 덕양구', sido: '경기도' }, 41285: { name: '고양시 일산동구', sido: '경기도' }, 11680: { name: '강남구', sido: '서울특별시' } } },
  loadAux: async p => { const m = /^chungyak\/(index|scores\/(s\d+))$/.exec(p); if (!m) return null; try { return FX(m[2] || 'index'); } catch (e) { return null; } } };

(async () => {
  const s = await C.run({ region: '서울' }, E);
  check('서울: 결과', s.ok && s.value.n >= 10, s);
  check('서울: 첫 줄에 최저~최고 범위·가운데 값', /최저 \d+점\(.+\) ~ 최고 \d+점\(.+\), 단지별 최저 가점의 가운데 값 \d+(\.\d)?점/.test(s.value.head), s.value.head);
  check('서울: 예시 단지 3~6곳(단지·공고 달·가점 범위·경쟁률)', s.value.rows.length >= 3 && s.value.rows.length <= 6 && s.value.rows.every(t => /공고\) — 당첨 가점 \d+~\d+점/.test(t)), s.value.rows);
  check('서울: 가장 낮은·가장 높은 단지가 예시에 들어감', s.value.items.some(c => c.lo === s.value.low.lo) && s.value.items.some(c => c.hi === s.value.high.hi));
  check('서울: 해당지역 결과만(기타지역 e 제외)', FX('s0').rows.some(r => r[5] === 'e'));
  check('서울: 특별공급·추첨은 범위에 없다는 안내', s.value.notes.some(t => /특별공급/.test(t) && /추첨/.test(t)));
  check('서울: 유도 단추(청약 가점 계산하기·청약 당첨 가능성 확인하기)', ['청약 가점 계산하기', '청약 당첨 가능성 확인하기'].every(b => s.quick.some(q => q[1] === b)), s.quick);
  check('서울: 표(단지·공고·전용·당첨 가점·경쟁률)와 지난 결과는 목록으로 잇지 않음(대표 1/2)', s.tbl && s.tbl.head.join() === '단지,공고,전용,당첨 가점,경쟁률' && !s.tbl.hrefs && s.places.length === s.tbl.rows.length && s.places.every(p => p.k === 'cy' && p.past && p.n), s.tbl);
  const g = await C.run({ region: '경기도 고양시' }, E);
  check('고양시: 결과(최근 1년에 3곳 미만이면 기간을 넓힘)', g.ok && g.value.n >= 3 && g.value.months > 12 && g.value.rows.every(t => /고양시/.test(t)), g.value);
  const g2 = await C.run({ region: '고양시' }, E);
  check('고양시(시·도 없이): 시·군·구 목록으로 경기도', g2.ok && g2.value.n === g.value.n);
  const b = await C.run({ region: '서울', band: '1' }, E);
  check('면적대 60~85㎡만', b.ok && /60~85㎡/.test(b.value.head) && b.value.items.every(c => c.areas.every(a => a > 59 && a <= 85)), b.value.items && b.value.items.map(c => c.areas));
  const n = await C.run({ region: '제주' }, E);
  check('자료 없는 시·도는 지어내지 않음', !n.ok);
  /* 도구 등록·서버 */
  check('등록: cy_scores 도구·설명 600자 안', TL.TOOLS.cy_scores && TL.TOOLS.cy_scores.d.length <= 600 && TL.NAMES.indexOf('cy_scores') >= 0);
  const r = await TL.run({ id: 'c', tool: 'cy_scores', args: { region: '서울' } }, E);
  check('등록: 도구로 불러도 같은 결과', r.ok && r.tbl && r.quick, r);
  const gs = fs.readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8');
  check('서버: 허용 목록·규칙 55', /const LLM_TOOL_NAMES = \[[^\]]*'cy_scores'/.test(gs) && /'55\. 청약 당첨 점수/.test(gs));
  const AD = require('../assets/asst-data-tools.js');
  check('화면: 공개 자료 허용(chungyak/index·scores)', AD.AUX_RE.test('chungyak/index') && AD.AUX_RE.test('chungyak/scores/s8') && !AD.AUX_RE.test('chungyak/../x'));
  const html = fs.readFileSync(path.join(__dirname, '..', 'assistant', 'index.html'), 'utf8'), sw = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
  check('화면: 스크립트·오프라인 목록', /asst-cy-scores\.js\?v=\d+/.test(html) && /asst-cy-scores\.js\?v=\d+/.test(sw));
  /* 조건 직접 입력 → 분야 화면 */
  const cd = (used, t) => HY.condOf(used, { t }).href;
  check('조건 입력: cy_scores → 청약 화면(시·도)', cd([{ tool: 'cy_scores', args: { region: '서울' } }], '서울 청약 몇 점') === 'chungyak/?sido=' + encodeURIComponent('서울'));
  const CASES = [['경기도 고양시 최근 청약 완료된 아파트들 청약 점수 알려줘', 'chungyak/'], ['양도세 얼마 나와?', 'tax/#cgt'], ['취득세 계산해줘', 'tax/#acq'], ['종부세 대상이야?', 'tax/#cpt'],
    ['대출 얼마나 받을 수 있어?', 'loan/'], ['전세 사기 안 당하려면?', 'jeonse/safety/'], ['재건축 분담금이 뭐야', 'villa/zone/'], ['월세 시세 알려줘', 'jeonse/'], ['재계약할까 이사할까', 'switch/timing/']];
  CASES.forEach(([t, h]) => check(`조건 입력(도구 없이): '${t}' → ${h}`, cd([], t) === h, cd([], t)));
  check('조건 입력: 분야를 모르면 길잡이', /^solve\/\?q=/.test(cd([], '오늘 날씨 어때')));
  /* 대표 12/22 21:45 회귀: '가장 낮았던' 질문 — 날짜까지(모집공고일·당첨자 발표일), 표 순서 기준을 제목에, 3년 전체에서 최저 찾기 */
  { const CY = require('../assets/asst-cy-scores.js');
    const rw = [['강동구', '센텀A', '202312', 27, 0, 'h', 27, 40, 68, 4.6, 'A1', '20231204', '20231220'], ['서초구', '서초B', '202603', 59, 0, 'h', 69, 75, 84, 1136, 'A2', '20260305', '20260320'],
      ['영등포구', '문래C', '202611', 84, 1, 'h', 48, 55, 69, 13.9, 'A3', '20261103', '20261119'], ['종로구', '종로D', '202611', 59, 0, 'h', 49, 60, 69, 90.2, 'A4', '20261110', '20261126']];
    const EE = (rr) => ({ loadAux: p => p === 'chungyak/index' ? { scores: { from: '202312', to: '202611', sido: [{ n: '서울특별시', f: 's0' }] } } : { rows: rr } });
    for (const q of ['서울 청약중 가점이 제일 낮았던 아파트는?', '서울에서 당첨 가점 최저였던 곳', '청약 커트라인 가장 낮은 서울 단지']) {
      const x = await CY.run({ region: '서울', q }, EE(rw));
      check(`최저 질문 '${q}': 3년 전체에서 27점 단지`, x.ok && x.value.low.lo === 27 && x.value.low.name === '센텀A', x.value && x.value.head);
      check(`최저 질문 '${q}': 날짜까지(모집공고일·발표일)`, /2023년 12월 4일 모집공고·2023년 12월 20일 당첨자 발표/.test(x.value.head) && /2023년 12월 4일~2026년 11월 10일 모집공고/.test(x.value.head), x.value.head);
      check(`최저 질문 '${q}': 표 기준이 제목에·낮은 순`, /최저 당첨 가점이 낮은 순/.test(x.tbl.cap) && x.tbl.rows.map(r => r[3]).join() === '27~68점,48~69점,49~69점,69~84점' && x.tbl.rows[0][1] === '2023.12.04', x.tbl.cap); }
    const h = await CY.run({ region: '서울', order: 'high' }, EE(rw));
    check('최고 질문: 높은 순', /최고 당첨 가점이 높은 순/.test(h.tbl.cap) && h.tbl.rows[0][0] === '서초구 서초B', h.tbl.cap);
    const r0 = await CY.run({ region: '서울', months: 36 }, EE(rw));
    check('일반 질문: 최근 모집공고 순·기준 표기', /최근 모집공고 순/.test(r0.tbl.cap) && r0.tbl.rows[0][0] === '종로구 종로D', r0.tbl.cap);
    const o = await CY.run({ region: '서울', order: 'low' }, EE(rw.map(r => r.slice(0, 11))));
    check('예전 자료(날짜 칸 없음)도 동작: 달까지 표시', o.ok && /2023년 12월 공고/.test(o.value.head) && o.tbl.rows[0][1] === '2023.12', o.value.head); }
  console.log(`asst-cy-scores(지역 청약 당첨 가점·조건 입력 분야 화면): ${ok} 통과 · ${bad} 실패`);
  if (bad) process.exitCode = 1;
})();
