/* 일반 AI 답과 비교(only=base — 대표 12/16 11:54 '챗GPT 답변과 비교해 봐') 파싱·실패 판정 확인. 실행: node tools/ai-live-base-test.js */
const path = require('path'), fs = require('fs');
const SIM = require(path.join(__dirname, 'ai-live/sim.js'));
let pass = 0, fail = 0; const check = (n, ok, x) => { if (ok) pass++; else { fail++; console.log('✗', n, x === undefined ? '' : JSON.stringify(x).slice(0, 300)); } };
const resp = text => ({ ok: true, status: 200, json: async () => ({ usage: { input_tokens: 1000, output_tokens: 200 }, output: [{ content: [{ type: 'output_text', text }] }] }) });
(async () => {
  let n = 0, seen = [];
  const F = async (u, o) => { n++; const b = JSON.parse(o.body); seen.push(b.instructions); return n === 1 ? resp('조건에 따라 달라요. 빠른 입주는 한남…') : resp('{"win":"B","miss":["A가 유리한 경우","공통 리스크"],"plus":["구역 단계 자료"],"why":"B가 판단 틀을 줌"}'); };
  const r = await SIM.vsBase('k'.repeat(30), [{ r: 'u', t: '안녕' }], '한남과 성수 중 어디가 나아?', '단정할 수 없어요', F);
  check('두 번 호출(일반 AI 답 → 비교 채점)', n === 2 && seen[0] === SIM.BASE_SYS && seen[1] === SIM.VS_SYS, seen);
  check('결과: 일반 AI 승·빠진 것·집예보만·일반 AI 답 원문·비용', r.win === 'B' && r.miss.length === 2 && r.plus[0] === '구역 단계 자료' && /빠른 입주/.test(r.base) && r.won > 0, r);
  n = 0; const F2 = async () => { n++; return n === 1 ? resp('답') : resp('모름'); };
  const r2 = await SIM.vsBase('k'.repeat(30), [], 'q', 'a', F2);
  check('비교 채점 못 읽으면 판정 없음(실패로 세지 않음)', r2.win === null && /^vs:/.test(r2.why), r2);
  check('채점 지시: 일반 AI 숫자는 확인 안 된 것', /숫자가 많다는 이유로 B 를 높게 보지 말고/.test(SIM.VS_SYS));
  const run = fs.readFileSync(path.join(__dirname, 'ai-live/run.js'), 'utf8');
  check('실행기: only=base 토큰·일반 AI보다 못함 실패·로그·요약', /t === 'base'\) o\.base = '1'/.test(run) && /채점: 일반 AI보다 못함/.test(run) && /일반 AI 답: /.test(run) && /일반 AI 비교\(같은 모델/.test(run) && /o\.base && \+o\.sim === 1 \? 0/.test(run));
  /* 대표 12/17 17:31: 비교 기준을 웹 검색 쓰는 AI로(only 토큰 baseweb) */
{ const SIMx = require('./ai-live/sim.js'); let body = null;
  const fake = async (u, o) => { body = JSON.parse(o.body); return { ok: true, json: async () => ({ output: [{ type: 'web_search_call', action: { type: 'search' } }, { type: 'web_search_call', action: { type: 'search' } }, { type: 'message', content: [{ type: 'output_text', text: '답' }] }], usage: { input_tokens: 1000, output_tokens: 100 } }) }; };
  await (async () => { const r = await SIMx.baseAnswer('k'.repeat(30), [], '광주 재개발 매물 추천', fake, true);
    check('웹 검색 비교: 웹 검색 도구·최대 3회', body && body.tools && body.tools[0].type === 'web_search' && body.max_tool_calls === 3);
    check('웹 검색 비교: 검색 요금 포함(2회 ≈ 29원 이상)', r.won >= 28, r.won);
    await SIMx.baseAnswer('k'.repeat(30), [], 'q', fake, false); check('웹 검색 없는 비교는 그대로', body && !body.tools);
    const run = fs.readFileSync(path.join(__dirname, 'ai-live', 'run.js'), 'utf8'); check('only 토큰 baseweb', /t === 'baseweb'\) \{ o\.base = '1'; o\.baseweb = '1'; \}/.test(run) && /!!o\.baseweb\)/.test(run));
  })(); }
console.log(`일반 AI 비교: ${pass} 통과 / ${fail} 실패`); process.exit(fail ? 1 : 0);
})();
