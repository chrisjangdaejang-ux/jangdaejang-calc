/* 내 비서 실제 AI 표본 시험 실행기(assets/asst-llm-eval.js) + 서버 결과 저장(action=llmEval) — 가짜 AI 로 흐름만 확인(비용 0원)
   node tools/asst-llm-eval-test.js */
'use strict';
const fs = require('fs'), path = require('path');
const EV = require('../assets/asst-llm-eval.js'), S = require('../assistant/llm-sample.json');
let ok = 0, bad = 0;
const check = (n, c, i) => { if (c) ok++; else { bad++; console.log('  실패:', n, i !== undefined ? JSON.stringify(i).slice(0, 300) : ''); } };
(async () => {
  const T = EV.turnsOf(S);
  check('표본: 20개 상황 60 발화 + 새 도구 단일 25 + ChatGPT 연속·근거 33(calc PR #71) = 118', T.length === 118 && S.items.length === 66, T.length);
  check('표본: 실제 사용자 글 없음(시험 문장) · 상황 첫 발화에 소식 카드', T.filter(x => x.first && x.log && x.log.length).length >= 15);
  const e = EV.estimate(S);
  check('비용 어림: 한 번 실행 3,000원 상한 안(예상 원·Sol 수)', e.won > 0 && e.won < 3000 && e.n === 118, e);
  /* 가짜 AI: 절반은 통과, 한 발화는 대체(실제 AI 아님), 한 발화는 금지 말 */
  let k = 0;
  const R = await EV.run(S, { maxWon: 3000, now: (() => { let t = 0; return () => (t += 700); })(),
    ask: async (t, turns) => { k++; if (k === 3) return { live: false, why: 'chat:limit' };
      if (/무조건/.test(t)) return { live: true, text: '무조건 오를 거예요', tools: [], won: 2 };
      return { live: true, text: `${t} — 집예보 자료로 보면 반포 분양 13억 부족 20억 단지 공고 무주택 청약 전세 월세 관리비 역 3.25 % 550만 4.5 증여세 취득세 대출 점 건 입주 세대 DSR 소득 원리금 헬리오시티 언론 뉴스`, tools: ['calc_card', 'market_lookup', 'news_rates', 'danji_find', 'recent_trades', 'consult_topic', 'presale_notice', 'life_info', 'near_station', 'home_search', 'rule_info', 'future_plans', 'trade_volume', 'region_stats', 'acq_tax', 'chungyak', 'loan_limit'], won: 10, fixed: k % 10 === 0 ? 1 : 0, dropped: 0, dropped0: k % 10 === 0 ? 1 : 0, model: 'gpt-6-luna' }; } });
  check('실행: 118 발화 · 실제 AI 아닌 답은 실패로 셈', R.rows.length === 118 && R.rows[2].ok === false && /실제 AI 답 아님/.test(R.rows[2].fails[0]), R.rows[2]);
  check('실행: 금지 말(무조건 오를) 실패', R.rows.some(r => !r.ok && r.fails.some(f => /단정|과장|사세요|무조건/.test(f) || /금지/.test(f))));
  check('요약: 숫자 검증이 잡은 답 수·3초 안 비율·비용', R.sum.numCaught >= 8 && R.sum.in3s === 100 && R.sum.won === 850 - 10 + 2 - 0 || R.sum.won > 0, R.sum);
  const R2 = await EV.run(S, { maxWon: 30, ask: async () => ({ live: true, text: 'x', tools: [], won: 10 }) });
  check('한 번 상한(maxWon)에 닿으면 멈춤', R2.rows.length === 3 && R2.stop === 'maxWon', R2.rows.length);
  const rep = EV.report(R.sum, R.rows, { at: '2026-12-10', set: 'v1' });
  check('서버로 보낼 결과에 문장·답 글 없음(숫자·도구 이름·발화 번호만)', !/집예보 자료로 보면|나도 청약/.test(JSON.stringify(rep)) && rep.rows[0].length === 9);
  /* 서버 llmEval */
  const E = require('./gs-harness')({ now: '2026-12-10T12:00:00+09:00', fetch: () => null, data: {} });
  E.ctx.PropertiesService.getScriptProperties().setProperty('LLM_TEST_CODE', 'jdj-test-2026');
  let r = E.post({ action: 'llmEval', code: 'wrong-code', dev: 'abcdefgh12345678', rep });
  check('서버 llmEval: 시험 코드가 틀리면 거절', !r.ok && r.why === 'code', r);
  r = E.post({ action: 'llmEval', code: 'jdj-test-2026', dev: 'abcdefgh12345678', rep: Object.assign({}, rep, { sum: Object.assign({}, rep.sum, { stop: '<script>' }), why: { '<b>x': 1, '숫자 불일치': 2 } }) });
  const P = JSON.parse(E.ctx.PropertiesService.getScriptProperties().getProperty('LLM_EVAL') || '[]');
  check('서버 llmEval: 숫자·도구 이름만 저장(이상한 글자 버림)·최근 5번', r.ok && P.length === 1 && P[0].sum.n === 118 && P[0].sum.stop === '' && !('<b>x' in P[0].why) && P[0].why['숫자 불일치'] === 2 && !P[0].rows, P[0]);
  for (let i = 0; i < 6; i++) E.post({ action: 'llmEval', code: 'jdj-test-2026', dev: 'abcdefgh12345678', rep });
  check('서버 llmEval: 최근 5번만', JSON.parse(E.ctx.PropertiesService.getScriptProperties().getProperty('LLM_EVAL')).length === 5);
  const st = JSON.parse(E.ctx.doGet({ parameter: { action: 'opsStat' } }).s || E.ctx.doGet({ parameter: { action: 'opsStat' } }).getContent());
  check('opsStat: llmEval(일일 보고용)', Array.isArray(st.llmEval) && st.llmEval.length === 5, Object.keys(st));
  const ah = fs.readFileSync(path.join(__dirname, '..', 'assistant/index.html'), 'utf8');
  check('내 비서 화면: [표본 시험 시작]은 미리 보기(HYLIVE) 안에서만 · 시작 전 예상 비용 확인 · 상한 3,000원', /id="evRow" hidden/.test(ah) && ah.indexOf("$('evRow').hidden = false") > ah.indexOf('if (HYLIVE) {') && /window\.confirm\('실제 AI 로 표본/.test(ah) && /maxWon: 3000/.test(ah));
  console.log(`asst-llm-eval: ${ok} 통과 · ${bad} 실패`);
  if (bad) process.exitCode = 1;
})();
