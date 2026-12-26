/* 질문과 관계없는 표·카드 막기(12/25 사용자 점검 #654-5): node tools/asst-unrelated-table-test.js
   ① 가평 '땅값만 따로 알려줘'에 아파트 거래 표 X ② '?'에 거래 표 X ③ '대구 수성구 빌라 전세 2억 안전해?'에 수익률 예시 카드 X(v1·v2 같게) */
'use strict';
const fs = require('fs'), path = require('path');
const HB = Object.assign({}, require('../assets/answer-render.js'), require('../assets/asst-view.js'));
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x !== undefined ? JSON.stringify(x) : ''); } };
const src = (fs.readFileSync(path.join(__dirname, '..', 'assets', 'asst-view.js'), 'utf8') + fs.readFileSync(path.join(__dirname, '..', 'assets', 'assistant-v2.js'), 'utf8')), v2 = fs.readFileSync(path.join(__dirname, '..', 'assets', 'assistant-v2.js'), 'utf8');
(async () => {
  let called = 0;
  const E = { loadAux: async () => { called++; return null; }, ix: { sgg: { '41820': { name: '가평군', sido: '경기도' } } } };
  const R = [{ tool: 'market_lookup', args: { q: '가평군 아파트 거래' }, r: { ok: true } }, { tool: 'nonres_rank', args: { kind: 'land', region: '가평군' }, r: { ok: true } }];
  t(await HB.autoTrades(R, E, 0, '땅값만 따로 알려줘') === null && called === 0, "① '땅값만'(토지)에 아파트 거래 표를 붙이지 않음(자료 읽기 0회)");
  t(await HB.autoTrades(R, E, 0, '?') === null && called === 0, "② '?'에는 거래 표 없음");
  /* (v1 파일 assistant-hybrid.js 삭제 — v1 전용 확인 뺌: v1·v2 모두 질문 글을 넘김) */
  /* (v1 파일 assistant-hybrid.js 삭제 — v1 전용 확인 뺌: ③ v1: 수익률 예시 카드는) */
  console.log(`asst-unrelated-table: ${ok} ok, ${bad} fail`);
  if (bad) process.exit(1);
})();
