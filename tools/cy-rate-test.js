/* 청약 공고별 1순위 평균 경쟁률 연결(대표 12/25 08:12 '보유 통계 중 반영 안 된 것 모두 반영') — 실행: node tools/cy-rate-test.js
   공개 data/chungyak/rates.json 은 예측 맞히기 채점에만 쓰였고 화면·AI 비서·통계 모음 어디에도 없었음.
   ① 공용 함수(assets/cy-rate.js) = 원자료 req ÷ sup ② 청약 공고 목록 카드(cy-list.js) ③ AI 도구 cy_notices ④ 통계 모음 항목·기준일 — 모두 같은 숫자.
   고정 자료: tools/fixtures/cy-rates-1225.json(공개본 중 cy-1223 공고만) · tools/fixtures/cy-1223/chungyak/notices.json */
'use strict';
const fs = require('fs'), path = require('path');
const CR = require('../assets/cy-rate.js'), CYL = require('../assets/cy-list.js'), CN = require('../assets/asst-cy-notices.js'), SC = require('../assets/stats-catalog.js');
const RT = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'cy-rates-1225.json'), 'utf8'));
const J = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'cy-1223', 'chungyak', 'notices.json'), 'utf8'));
let ok = 0, bad = 0;
const check = (n, c, d) => { if (c) ok++; else { bad++; console.log('실패: ' + n, d !== undefined ? JSON.stringify(d).slice(0, 700) : ''); } };

(async () => {
  /* ① 함수 = 원자료 */
  const nos = Object.keys(RT.rows);
  check('고정 자료: 경쟁률 있는 공고 10곳 이상', nos.length >= 10, nos.length);
  check('① 모든 공고: ratio = req ÷ sup(소수 둘째 자리)', nos.every(no => { const r = RT.rows[no], o = CR.rateOf(RT, no); return o && o.ratio === Math.round(r.req / r.sup * 100) / 100 && o.req === r.req && o.sup === r.sup; }));
  check('① 없는 공고·공급 0 → null', CR.rateOf(RT, '0000') === null && CR.rateOf({ rows: { a: { req: 3, sup: 0 } } }, 'a') === null);
  const lo = CR.rateOf({ rows: { a: { req: 50, sup: 100, n: 2, at: '2026-12-24' } } }, 'a');
  check('① 1 미만이면 접수가 적었다고 밝힘·날짜', /0\.50대 1/.test(CR.text(lo)) && /적었어요/.test(CR.text(lo)) && /2026\.12\.24 확인/.test(CR.text(lo)), CR.text(lo));

  /* ② 청약 공고 목록 카드 */
  const row = J.rows.find(r => RT.rows[r.no]), o = CR.rateOf(RT, row.no);
  globalThis.JDJ_CYRATE = CR;
  const html = CYL.card(row, '20261225', {}, RT);
  check('② 카드: 1순위 평균 경쟁률·접수 건수·공급 세대가 원자료와 같음', html.indexOf(`1순위 평균 경쟁률 <b>${o.ratio.toFixed(2)}대 1</b>`) >= 0 && html.indexOf(`1순위 접수 ${o.req.toLocaleString('ko-KR')}건 ÷ 일반공급 ${o.sup.toLocaleString('ko-KR')}세대`) >= 0, html);
  const noRow = J.rows.find(r => !RT.rows[r.no]);
  check('② 카드: 경쟁률 없는 공고는 줄 없음(빈칸·0 표시 안 함)', !/cyl-rate/.test(CYL.card(noRow, '20261225', {}, RT)) && !/cyl-rate/.test(CYL.card(row, '20261225', {}, null)));
  const CL = fs.readFileSync(path.join(__dirname, '..', 'assets', 'cy-list.js'), 'utf8');
  check('② 목록이 rates.json 을 받음', /data\/chungyak\/rates\.json/.test(CL));
  check('② 목록: cy-rate.js 를 스스로 불러옴(cy/index.html 은 엔진이 매일 다시 만듦)', /SITE \+ 'assets\/cy-rate\.js\?v=1'/.test(CL));
  { const h = fs.readFileSync(path.join(__dirname, '..', 'assistant', 'index.html'), 'utf8'), a = h.indexOf('assets/cy-rate.js?v='); check('② 비서 화면: cy-rate.js 를 asst-cy-notices 보다 먼저', a > 0 && a < h.indexOf('assets/asst-cy-notices.js?v=')); }

  /* ③ AI 도구 cy_notices */
  const E = { today: '2026-12-25', loadAux: async p => p === 'chungyak/notices' ? J : p === 'chungyak/rates' ? RT : null };
  const r = await CN.runNotices({ region: '서울', status: 'all' }, E);
  const it = r.ok && r.value.items.find(x => RT.rows[x.no]);
  check('③ cy_notices: 경쟁률 있는 공고에 rate1(같은 함수 글)', it && it.rate1 === CR.text(CR.rateOf(RT, it.no)), it);
  const idx = r.value.items.indexOf(it);
  check('③ cy_notices: 줄 글에도 짧은 경쟁률', it && String(r.value.rows[idx]).indexOf(CR.short(CR.rateOf(RT, it.no))) >= 0, r.value.rows[idx]);
  check('③ cy_notices: 근거·출처(청약홈 경쟁률)', (r.basis || []).some(x => /1순위 평균 경쟁률/.test(x)) && (r.src || []).some(s => /청약접수 경쟁률/.test(s.t)), r.basis);
  const r0 = await CN.runNotices({ region: '서울', status: 'all' }, { today: '2026-12-25', loadAux: async p => p === 'chungyak/notices' ? J : null });
  check('③ rates 를 못 받아도 예전 답 그대로', r0.ok && !r0.value.items.some(x => x.rate1) && !(r0.basis || []).some(x => /경쟁률:/.test(x)));
  check('③ 자료 창구 허용 목록에 chungyak/rates', require('../assets/asst-data-tools.js').AUX_RE.test('chungyak/rates'));

  /* ④ 통계 모음 */
  const item = SC.ITEMS.find(i => i.id === 'cyrate');
  check('④ 통계 모음 항목(청약·분양가 주제, cy/ 바로가기)', item && item.tp === 'cy' && item.go === 'cy/' && SC.DATE_FILES.cyr === 'chungyak/rates.json');
  const at = Object.values(RT.rows).map(x => x.at).sort();
  const want = `${+at[0].slice(0, 4)}년 ${+at[0].slice(5, 7)}월 ${+at[0].slice(8, 10)}일 ~ ${+at[at.length - 1].slice(0, 4)}년 ${+at[at.length - 1].slice(5, 7)}월 ${+at[at.length - 1].slice(8, 10)}일 접수 결과`;
  check('④ 기준일 = 자료에 적힌 실제 날짜 범위', SC.dateOf('cyr', { cyr: RT }) === want, { got: SC.dateOf('cyr', { cyr: RT }), want });
  check('④ 기준일: 파일 없으면 빈칸(지어내지 않음)', SC.dateOf('cyr', {}) === '');

  console.log(`cy-rate(청약 1순위 평균 경쟁률): ${ok} 통과 · ${bad} 실패`);
  if (bad) process.exitCode = 1;
})();
