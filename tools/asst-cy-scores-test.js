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
  check('서울: 예시 단지 3~6곳(단지·공고 달·가점 범위·경쟁률)', s.value.rows.length >= 3 && s.value.rows.length <= 6 && s.value.rows.every(t => /공고, 발표 .+\) — 최저 당첨 가점 \d+점/.test(t)), s.value.rows);
  check('서울: 최저 가점 낮은 순 및 최저 단지 첫 번째', s.value.items[0].lo === s.value.low.lo && s.value.items.every((c,i,a) => !i || a[i-1].lo <= c.lo));
  const hi = await C.run({region:'서울', sort:'high'}, E);
  check('서울: 최고 가점 높은 순', hi.value.items[0].hi === hi.value.high.hi && hi.value.items.every((c,i,a) => !i || a[i-1].hi >= c.hi));
  check('서울: 해당지역 결과만(기타지역 e 제외)', FX('s0').rows.some(r => r[5] === 'e'));
  check('서울: 특별공급·추첨은 범위에 없다는 안내', s.value.notes.some(t => /특별공급/.test(t) && /추첨/.test(t)));
  check('서울: 유도 단추(청약 가점 계산하기·청약 당첨 가능성 확인하기)', ['청약 가점 계산하기', '청약 당첨 가능성 확인하기'].every(b => s.quick.some(q => q[1] === b)), s.quick);
  check('서울: 표(단지·공고·전용·당첨 가점·경쟁률)와 청약 화면 주소', s.tbl && s.tbl.head.join() === '단지,모집공고,당첨자 발표,최저 당첨 가점,해당 주택형·경쟁률' && s.tbl.hrefs.every(h => /^chungyak\/\?sido=/.test(h)), s.tbl);
  const all = FX('s0').rows;
  const match = all.find(r => r[5] === 'h' && +r[6] > 0 && +r[9] > 0);
  const sample = match.slice(0,11); sample.push('20261115','20261205','042.0000B','20261127');
  const demo = await C.run({region:'서울',months:36}, {...E,loadAux:async p => p==='chungyak/scores/s0'?{rows:[sample]}:E.loadAux(p)});
  check('기존 열 유지·공고일/발표일 구분·원본 주택형 연결', demo.value.low.pb==='2026.11.15' && demo.value.low.pw==='2026.12.05' && demo.value.low.types[0].type==='전용 42㎡ B형' && demo.value.low.types[0].rate===+match[9]);
  check('구 공개 파일에서 발표일 지어내지 않음', s.value.low.pw===null && s.tbl.rows.every(r=>r[2]==='일자 미확인'));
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
  console.log(`asst-cy-scores(지역 청약 당첨 가점·조건 입력 분야 화면): ${ok} 통과 · ${bad} 실패`);
  if (bad) process.exitCode = 1;
})();
