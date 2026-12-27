/* 질문 종류 전체 점검(12/16, 105종 64.8%) 근본 원인 묶음 수정 시험 — 대표 12/16 09:28 '한 번에 다 고칠 수 없나'
   ① AI 가 덧붙인 행정 이름(헬리오시티 송파구 가락동·잠실엘스 서울 송파구 잠실동·강남역 → 역삼동) 때문에 인자가 막혀 '확인하지 못했어요'
   ② 내 비서 화면에 청약·재개발 시나리오가 비어 늘 nosolver ③ '이번 주 청약 일정'(단지 이름 없음) nodata ④ 'LH 공고' region 전국 ask_user */
const path = require('path');
const H = require(path.join(__dirname, '../assets/assistant-hybrid.js'));
const TL = require(path.join(__dirname, '../assets/assistant-tools.js'));
const R = require(path.join(__dirname, '../assets/asst-rule-tools.js'));
const AD = require(path.join(__dirname, '../assets/asst-data-tools.js'));
let pass = 0, fail = 0; const check = (n, c, i) => { if (c) pass++; else { fail++; console.log('  실패: ' + n, i === undefined ? '' : JSON.stringify(i).slice(0, 300)); } };
const g = (n, a, q) => H.groundArgs(n, a, [q], [], {});
(async () => {
  let x = g('danji_find', { name: '헬리오시티 송파구 가락동' }, '헬리오시티 84 시세 얼마예요');
  check('① 헬리오시티 송파구 가락동 → 헬리오시티', !x.miss.length && x.args.name === '헬리오시티', x);
  x = g('danji_find', { name: '래미안대치팰리스 대치동' }, '래미안대치팰리스 최고가가 얼마였지');
  check('① 래미안대치팰리스 대치동 → 래미안대치팰리스(이름 안의 대치와 헷갈리지 않음)', !x.miss.length && x.args.name === '래미안대치팰리스', x);
  x = g('danji_find', { name: '잠실엘스 서울 송파구 잠실동' }, '잠실엘스 리센츠 트리지움 시세 비교해줘');
  check('① 잠실엘스 서울 송파구 잠실동 → 잠실엘스', !x.miss.length && x.args.name === '잠실엘스', x);
  x = g('danji_find', { name: '반포자이' }, '헬리오시티 84 시세');
  check('① 말하지 않은 단지 이름은 여전히 막음', x.miss.indexOf('name') >= 0, x);
  x = g('nonres_rank', { kind: 'offi', region: '강남구', dong: '역삼동', metric: 'hi' }, '강남구 오피스텔 시세');
  check('① 지어 넣은 동(역삼동)은 빼고 구 전체로', !x.miss.length && !x.args.dong && x.args.region === '강남구', x);
  x = g('nonres_rank', { kind: 'offi', region: '강남구', dong: '역삼동', metric: 'hi' }, '강남역 오피스텔 시세');
  check("① 생활권 '강남역 오피스텔'(장소 문맥 — 역삼동·서초동)의 역삼동은 사용자 말에서 온 동(#853 12/27)", !x.miss.length && x.args.dong === '역삼동', x);
  x = g('villa_gap', { region: '광진구', dong: '자양동', limit: 10 }, '자양동 빌라 갭투자 할만한 곳 있어?');
  check('① 사용자가 말한 동(자양동)이 근거면 구(광진구) 통과', !x.miss.length && x.args.region === '광진구' && x.args.dong === '자양동', x);
  x = g('future_plans', { place: '위례신사선 착공 현황' }, '위례신사선 착공했어요?');
  check('① 장소: 사용자 글에 있는 낱말만(위례신사선 착공)', !x.miss.length && x.args.place === '위례신사선 착공', x);
  /* ② 시나리오 늦게 받기 */
  const G = require(path.join(__dirname, '../assets/guide-core.js')), SC = require(path.join(__dirname, '../assets/guide/scenarios.json')).sc;
  const E = { G, SC: [], scP: async () => { E.SC = SC; return SC; } };
  let r = await TL.run({ id: 'c', tool: 'chungyak', args: { homeown: 'n', deps: 3 } }, E);
  check('② 청약: 시나리오를 처음 부를 때 받아 계산(더 이상 nosolver 아님)', r.why !== 'nosolver' && E.SC.length > 0, r);
  r = await TL.run({ id: 'r', tool: 'redev_stage', args: { stage: '1' } }, { G, SC: [], scP: async function () { this.SC = SC; } });
  check('② 재개발 단계도 nosolver 아님', r.why !== 'nosolver', r);
  const page = require('fs').readFileSync(path.join(__dirname, '../assistant/index.html'), 'utf8');
  check('② 내 비서 화면이 시나리오를 미리 받음(HYE.scP)', /HYE\.scP = function[\s\S]{0,300}assets\/guide\/scenarios\.json/.test(page) && /HYE\.scP\(\);/.test(page));
  /* ③ 이번 주 청약 일정 */
  const J = require(path.join(__dirname, 'fixtures/coverage/notices.json'));
  const T = R.make({ notices: () => J, today: '20261216' });
  r = await T.run('notice', '이번 주 청약 일정 알려줘');
  check('③ 이번 주 청약 일정: 접수 중·예정 공고 목록', r.ok && /청약 \d+곳/.test(r.value.head) && r.value.rows.length > 0 && r.value.rows.every(row => /(1순위|접수) \d+\/\d+/.test(row[1])), r);
  r = await T.run('notice', '래미안 청약 언제');
  check('③ 단지 이름이 있는데 없는 공고면 그대로 nodata', !r.ok && r.why === 'nodata');
  /* ④ 전국 */
  const IX = { sgg: { 11680: { name: '강남구', sido: '서울특별시' } }, sido: [{ name: '서울특별시', short: '서울' }] };
  check('④ region 전국 → 전국(LH 공고 전체)', AD.regionOf({ region: '전국' }, {}, IX) && AD.regionOf({ region: '전국' }, {}, IX).name === '전국');
  console.log(`asst-coverage-fix: ${pass} 통과 · ${fail} 실패`); if (fail) process.exitCode = 1;
})();
/* ⑤ 12/16 10:35 대표 휴대폰: 도구를 여러 번 부른 비교 질문이 요청 크기 한도를 넘어 'AI 연결이 잠시 원활하지 않아요'(다시 시도해도 같음) */
{
  const LG = require(path.join(__dirname, '../assets/llm-gateway.js'));
  const big = Array.from({ length: 18 }, (_, i) => ({ type: 'function_call_output', call_id: 'c' + i, output: '{"ok":true,"value":{"head":"결과 ' + i + '"' + ',"x":"' + 'ㄱ'.repeat(5990) + '"}}' }));
  const before = big.reduce((a, x) => a + x.output.length, 0);
  LG.fitItems(big);
  const after = big.reduce((a, x) => a + x.output.length, 0);
  const ok1 = before > 100000 && after <= 62000 && big.every(x => /^\{"ok":true,"value":\{"head":"결과 \d+"/.test(x.output));
  const gs = require('fs').readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8');
  const ok2 = /const LLM_MAX_BODY = 160000,/.test(gs);
  console.log((ok1 ? '  통과: ' : '  실패: ') + `⑤ 도구 결과 합 ${before}자 → ${after}자(앞부분 ok·head 남김)`);
  console.log((ok2 ? '  통과: ' : '  실패: ') + '⑤ 서버 요청 한도 160,000자');
  if (!(ok1 && ok2)) process.exitCode = 1;
}
/* ⑥ 대표 12/16 10:49: 비교·투자 판단 질문 — 판단 틀 먼저(규칙 49) */
{
  const gs = require('fs').readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8');
  const ok = /'49\. 비교·투자 판단 질문[^\n]*되묻기로 시작하지 않는다[^\n]*유리한 경우[^\n]*공통 리스크[^\n]*참고 · 보도 기준/.test(gs) && /v15[23] 변경 요약[^\n]*규칙 49/.test(gs);
  const reg = require('./ai-live/regress/seed-1214.json'), cs = Array.isArray(reg) ? reg : reg.cases;
  const ok2 = ['compare-hannam-seongsu-1216', 'compare-danji-1216', 'compare-region-1216'].every(id => cs.some(c => c.id === id));
  console.log((ok && ok2 ? '  통과: ' : '  실패: ') + '⑥ 규칙 49 비교 판단 틀 + 영구 회귀 3건');
  if (!(ok && ok2)) process.exitCode = 1;
}
