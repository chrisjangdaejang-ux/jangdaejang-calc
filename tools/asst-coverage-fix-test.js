/* 질문 종류 전체 점검(12/16, 105종 64.8%) 근본 원인 묶음 수정 시험 — 대표 12/16 09:28 '한 번에 다 고칠 수 없나'
   ① AI 가 덧붙인 행정 이름(헬리오시티 송파구 가락동·잠실엘스 서울 송파구 잠실동·강남역 → 역삼동) 때문에 인자가 막혀 '확인하지 못했어요'
   ② 내 비서 화면에 청약·재개발 시나리오가 비어 늘 nosolver ③ '이번 주 청약 일정'(단지 이름 없음) nodata ④ 'LH 공고' region 전국 ask_user */
const path = require('path');
/* (v1 파일 assistant-hybrid.js 삭제 — v1 전용 확인 줄 뺌) */
const TL = require(path.join(__dirname, '../assets/assistant-tools.js'));
const R = require(path.join(__dirname, '../assets/asst-rule-tools.js'));
const AD = require(path.join(__dirname, '../assets/asst-data-tools.js'));
let pass = 0, fail = 0; const check = (n, c, i) => { if (c) pass++; else { fail++; console.log('  실패: ' + n, i === undefined ? '' : JSON.stringify(i).slice(0, 300)); } };
/* (v1 파일 assistant-hybrid.js 삭제 — v1 전용 확인 줄 뺌) */
(async () => {
  /* (v1 파일 assistant-hybrid.js 삭제 — v1 전용 확인 줄 뺌) */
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
  /* (v1 파일 assistant-hybrid.js 삭제 — v1 전용 확인 줄 뺌) */
  LG.fitItems(big);
  /* (v1 파일 assistant-hybrid.js 삭제 — v1 전용 확인 줄 뺌) */
  const gs = require('fs').readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8');
  const ok2 = /const LLM_MAX_BODY = 160000,/.test(gs);
  /* (v1 파일 assistant-hybrid.js 삭제 — v1 전용 확인 줄 뺌) */
  console.log((ok2 ? '  통과: ' : '  실패: ') + '⑤ 서버 요청 한도 160,000자');
  /* (v1 파일 assistant-hybrid.js 삭제 — v1 전용 확인 줄 뺌) */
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
