/* 내 비서 일반 공개 직후 답 품질 회귀 시험(2026-12-09 — 실제 사용자가 처음 겪을 문제, 규칙 경로·비용 0원)
   ① 거래 종류 의도: '잠실엘스 전세는 얼마예요?'는 매매가가 아니라 전세(면적별·최근 계약·전세가율), 월세·반전세는 월세
   ② 지역 시세: 구·시·동 + 시세 → 지역 요약(중간값·면적대·직전 3개월 대비·거래 수 · 자체 집계 출처)
   ③ 예산: '전세로 들어가려면 얼마 있어야 해요?' → '계산 못해요' 없이 지역·면적 되묻기(이유 한 줄) + 대표 지역 어림, 지역을 말하면 이어서 계산
   ④ 일반어: '우리 동네 시세'가 '동네'가 든 단지(강동네스빌)로 가지 않고 지역 되묻기, '우리 단지'는 단지 이름 되묻기
   ⑤ 가로채지 않기: 단지 매매 시세·금액 조건 집 찾기·전월세 비교·전세 안전·세금은 원래 경로
   ⑥ 속도: 단지 이름 찾기 두 글자 색인(assets/mine-core.js searchDanji)이 전부 비교와 같은 결과
   대화 순서는 내 비서 화면(assets/guide.js)과 같은 tools/assistant-eval/run.js converse — 자료 tools/fixtures/asst-market.json(jangdaejang-data 2026-12-09 일부)
   목표: 의도 정확도 100% · '계산 못해요' 0건. 실행: node tools/asst-public-quality-test.js </dev/null */
'use strict';
const R = require('./assistant-eval/run.js'), M = require('../assets/mine-core.js');
const NOCALC = /(바로\s*계산하지\s*못해요|계산하지\s*못해요|잘\s*모르겠어요|이해하지\s*못했어요)/;
const DJ_SALE = /최근 실거래 시세는/;
/* [대화(문장 여러 개면 이어서)] · 마지막 답 기대: route(경로) · kind(시세 답 종류) · has(들어가야 할 말) · not(들어가면 안 되는 말) */
const CASES = [
  /* 단지 × 전세·월세 */
  [['잠실엘스 전세는 얼마예요?'], { route: 'mkt', kind: 'danji_jeonse', has: /잠실엘스 84㎡대 전세는 최근/, not: DJ_SALE }],
  [['잠실엘스 전세 시세'], { route: 'mkt', kind: 'danji_jeonse', has: /전세가율/ }],
  [['잠실엘스 59㎡ 전세'], { route: 'mkt', kind: 'danji_jeonse', has: /59㎡대 전세는/ }],
  [['잠실엘스 34평 전세 얼마야'], { route: 'mkt', kind: 'danji_jeonse', has: /84㎡대 전세는/ }],
  [['헬리오시티 전세 얼마야'], { route: 'mkt', kind: 'danji_jeonse', has: /헬리오시티 .*전세는/ }],
  [['헬리오시티 월세 얼마예요?'], { route: 'mkt', kind: 'danji_wolse', has: /월세는 보증금/ }],
  [['잠실엘스 반전세 시세'], { route: 'mkt', kind: 'danji_wolse', has: /월/ }],
  [['마포래미안푸르지오 전세 얼마예요'], { route: 'mkt', kind: 'ask_pick', has: /여러 단지예요/ }],
  [['마포래미안푸르지오 전세 얼마예요', '마포래미안푸르지오1단지 전세 시세'], { route: 'mkt', kind: 'danji_jeonse', has: /마포래미안푸르지오1단지 .*전세는/ }],
  [['잠실엘스 전세 올랐어요?'], { route: 'mkt', kind: 'danji_jeonse' }],
  /* 동 */
  [['잠실동 전세 시세'], { route: 'mkt', kind: 'region_jeonse', has: /잠실동 아파트 전세는/ }],
  [['잠실동 아파트 시세'], { route: 'mkt', kind: 'region_sale', has: /잠실동 아파트 매매는/ }],
  [['아현동 월세 시세'], { route: 'mkt', kind: 'region_wolse', has: /아현동 아파트 월세는/ }],
  [['신사동 전세'], { route: 'mkt', kind: 'ask_dong', has: /여러 곳에 있어요/ }],
  [['대치동 아파트 매매 시세 알려줘'], { route: 'mkt', kind: 'region_sale', has: /대치동/ }],
  /* 구 */
  [['송파구 아파트 시세'], { route: 'mkt', kind: 'region_sale', has: /송파구 아파트 매매는 최근 3개월 중간/ }],
  [['송파구 전세 시세'], { route: 'mkt', kind: 'region_jeonse', has: /전세가율/ }],
  [['송파구 월세 얼마예요'], { route: 'mkt', kind: 'region_wolse', has: /보증금/ }],
  [['마포구 34평 매매 시세'], { route: 'mkt', kind: 'region_sale', has: /60~85㎡ 매매는/ }],
  [['송파구 84㎡ 전세 얼마예요'], { route: 'mkt', kind: 'region_jeonse', has: /60~85㎡ 전세는/ }],
  [['강남구 아파트 평균 시세'], { route: 'mkt', kind: 'region_sale', has: /강남구/ }],
  [['송파구 아파트 요즘 거래 많아요?'], { route: 'mkt', kind: 'region_sale', has: /거래 수/ }],
  [['강남 집값 지금 얼마나 올랐어요?'], { route: 'mkt', kind: 'region_sale', has: /직전 3개월보다/ }],
  /* 시 */
  [['수원시 아파트 시세'], { route: 'mkt', kind: 'region_sale', has: /수원시 아파트 매매는/ }],
  [['수원시 팔달구 전세 시세'], { route: 'mkt', kind: 'region_jeonse', has: /팔달구/ }],
  [['분당 아파트 매매 시세'], { route: 'mkt', kind: 'region_sale', has: /분당구/ }],
  [['서울 아파트 시세'], { route: 'mkt', kind: 'ask_gu', has: /어느 구/ }],
  /* 예산·일반어 */
  [['전세로 들어가려면 얼마 있어야 해요?'], { route: 'mkt', kind: 'ask_region', has: /이걸 여쭤보는 이유/, also: /서울 59㎡ · 84㎡/ }],
  [['송파구에서 전세로 들어가려면 얼마 있어야 해요?'], { route: 'mkt', kind: 'region_jeonse', has: /들어가려면 중간/ }],
  [['마포구 59㎡ 전세 구하려면 얼마 필요해요?'], { route: 'mkt', kind: 'region_jeonse', has: /60㎡ 이하/ }],
  [['월세로 살려면 얼마 있어야 해요?'], { route: 'mkt', kind: 'ask_region', has: /월세 시세/ }],
  [['우리 동네 시세'], { route: 'mkt', kind: 'ask_region', has: /어느 동네를 볼까요/, not: /동네스빌|네스빌/ }],
  [['우리 동네 전세 얼마예요?'], { route: 'mkt', kind: 'ask_region', has: /전세 시세/ }],
  [['동네 아파트 시세 알려줘'], { route: 'mkt', kind: 'ask_region' }],
  [['우리 단지 시세'], { route: 'mkt', kind: 'ask_danji', has: /단지인지 이름/ }],
  /* 이어서(되물은 지역에 답) */
  [['전세로 들어가려면 얼마 있어야 해요?', '송파구 84㎡'], { route: 'mkt', kind: 'region_jeonse', has: /송파구에서 아파트 전세로 들어가려면 60~85㎡ 기준/ }],
  [['우리 동네 시세', '잠실동'], { route: 'mkt', kind: 'region_sale', has: /잠실동 아파트 매매는/ }],
  [['신정동 전세 시세', '마포구 신정동 아파트 전세 시세'], { route: 'mkt', kind: 'region_jeonse', has: /마포구 신정동/ }],
  /* 가로채지 않기(원래 경로) */
  [['잠실엘스 시세'], { notRoute: 'mkt', has: /잠실엘스/ }],
  [['송파구 전세 5억 이하 아파트 찾아줘'], { notRoute: 'mkt' }],
  [['전세 3억이랑 보증금 5천에 월세 100만 원 중 뭐가 덜 들어요?'], { notRoute: 'mkt' }],
  [['전세 보증금 안전할까'], { notRoute: 'mkt' }],
  [['서울 9억 아파트 사려는데 연봉 7천이면 대출 얼마까지 나와요? 무주택이에요'], { notRoute: 'mkt' }],
  [['송파구 1·2인 가구 비중은?'], { notRoute: 'mkt' }]
];
let pass = 0, fail = 0, intentOk = 0, intentN = 0, nocalc = 0;
const ok = (name, c, x) => { if (c) pass++; else { fail++; console.log('✗ ' + name + (x ? ' — ' + String(x).replace(/\s+/g, ' ').slice(0, 300) : '')); } };
(async () => {
  for (const [texts, e] of CASES) {
    const r = await R.converse(texts, R.envOf());
    const lastStart = r.per[r.per.length - 1].start, seg = r.text.slice(lastStart), last = r.routes[r.routes.length - 1] || r.route;
    const kind = (r.tools.filter(t => /^mkt_/.test(t)).pop() || '').slice(4);
    const name = texts.join(' → ');
    if (NOCALC.test(r.text)) nocalc++;
    ok(name + " · '계산 못해요' 없음", !NOCALC.test(r.text), seg);
    if (e.route) { intentN++; const good = last === e.route && (!e.kind || kind === e.kind); if (good) intentOk++; ok(name + ` · 경로 ${e.route}/${e.kind || ''}`, good, `${last}/${kind} ${seg}`); }
    if (e.notRoute) ok(name + ' · 원래 경로(시세 질문이 가로채지 않음)', last !== e.notRoute, `${last} ${seg}`);
    if (e.has) ok(name + ' · 답 ' + e.has, e.has.test(seg), seg);
    if (e.also) ok(name + ' · 함께 ' + e.also, e.also.test(seg), seg);
    if (e.not) ok(name + ' · 없음 ' + e.not, !e.not.test(seg), seg);
    if (e.route === 'mkt' && /^(region|danji)_/.test(e.kind || '')) ok(name + ' · 출처·기준(자체 집계)', /집예보 자체 집계/.test(seg), seg);
  }
  /* ⑥ 두 글자 색인 = 전부 비교 */
  { const F = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'fixtures', 'asst-market.json'), 'utf8')), G = new Map();
    let k = 0; for (let rep = 0; rep < 3; rep++) Object.keys(F.price).forEach(g => { for (const [kk, d] of M.groupDanji(F.price[g].units)) G.set(rep + '|' + g + '|' + kk + '|' + (k++), Object.assign({}, d)); });
    const full = { size: 1, values: () => G.values() }, names = [...new Set([...G.values()].map(d => d.apt))];
    const qs = ['잠실엘스', '헬리오', '래미안', '마포래미안푸르지오', '잠실동 엘스', '공덕 래미안 4차', '대치 은마', '푸르지오 1단지', '5단지', '자이', '파크리오', '반포자이', '아현 아이파크', 'e편한세상'].concat(names.filter((n, i) => i % 37 === 0).map(n => n.slice(0, Math.max(2, Math.ceil(n.length / 2)))));
    let same = 0; for (const q of qs) { const a = M.searchDanji(full, q, 200).map(d => d.apt + d.dong).join('|'), b = M.searchDanji(G, q, 200).map(d => d.apt + d.dong).join('|'); if (a === b) same++; else console.log('  색인 차이:', q); }
    ok(`단지 찾기 두 글자 색인 = 전부 비교(${same}/${qs.length}, 단지 ${G.size}곳)`, same === qs.length); }
  console.log(`asst-public-quality: 의도 정확도 ${intentOk}/${intentN} · '계산 못해요' ${nocalc}/${CASES.length} · 검사 ${pass}/${pass + fail}`);
  if (fail) process.exit(1);
})();
