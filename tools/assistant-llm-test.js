/* 내 비서 실제 AI 연결(OpenAI GPT-6 Luna·GPT-6.2 Sol, 서버 v86) + 아침 알림 재시도 시험 — engine #141·#142·#144·#162, 대표 승인 2026-12-05 09:12.
   실제 OpenAI·GitHub·구글에는 접속하지 않아요(가짜 응답). 확인하는 것:
   ① 서버 action=llm: 시험 코드 없음·틀림 거부 · 키 없음이면 nokey(화면은 모의 응답) · 총액·하루·기기 한도 → 자체 경로 + 운영자 메일 1통
      · 요청 본문(store:false · 모델 ID · 시스템 지시문은 서버에만 · 계획은 json_schema · 도구 왕복 · 4번째는 tool_choice none) · 다시 가리기 · 비용 누적(토큰×공식 단가) · 대화 원문 저장 안 함
   ② 화면 창구: 시험 코드 없으면/서버 키 없으면 모의 응답 · 한도면 자체 경로 · 모델 나누기 규칙 · Luna 확신 낮으면 Sol 한 번 · 도구 왕복 · 지어낸 숫자 차단 · 지어낸 인자 실행 안 함 · 단지 상세 링크
   ③ 아침 알림: push-wake 가 오늘 자료를 최대 15분 기다림 · 오늘 이미 보냈으면 건너뜀 · 구글 감시 pushWatch 가 빠진 실행을 calc asst-push.yml 로 다시 깨움(하루 한 번 · 토큰 없음/권한 없음 메일) · 발송 기록
   실행: node tools/assistant-llm-test.js </dev/null */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const LLM = require('../assets/llm-gateway.js'), HYB = require('../assets/assistant-hybrid.js'), TL = require('../assets/assistant-tools.js');
const G = require('../assets/guide-core.js'), M = require('../assets/mine-core.js'), AC = require('../assets/ask-core.js');
const PW = require('./push-wake.js');
let pass = 0, fail = 0;
function check(name, cond, extra) { if (cond) pass++; else { fail++; console.log('  실패:', name, extra !== undefined ? JSON.stringify(extra).slice(0, 600) : ''); } }

/* ---------- 가짜 OpenAI(서버 시험용) ---------- */
const OAI = { calls: [], queue: [] };
const usage = (i, c, o) => ({ input_tokens: i, input_tokens_details: { cached_tokens: c }, output_tokens: o });
const planOut = (plan, u) => ({ code: 200, j: { status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(plan) }] }], usage: u || usage(2000, 1500, 200) } });
const toolOut = (calls, u) => ({ code: 200, j: { status: 'completed', output: [{ type: 'reasoning', id: 'rs_1', encrypted_content: 'ENC', summary: [] }].concat(calls.map((c, i) => ({ type: 'function_call', call_id: 'call_' + i, name: c.name, arguments: JSON.stringify(c.args) }))), usage: u || usage(3000, 2000, 120) } });
const textOut = (t, u) => ({ code: 200, j: { status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: t }] }], usage: u || usage(3500, 2000, 300) } });
const GH = { calls: [], code: 204 };
function fakeFetch(url, opt) {
  if (/api\.openai\.com\/v1\/responses/.test(url)) {
    OAI.calls.push({ url, headers: opt.headers, body: JSON.parse(opt.payload) });
    const r = OAI.queue.shift() || textOut('기본 답이에요.');
    return { getResponseCode: () => r.code, getContentText: () => JSON.stringify(r.j || {}) };
  }
  if (/api\.github\.com/.test(url)) { GH.calls.push({ url, body: JSON.parse(opt.payload), headers: opt.headers }); return { getResponseCode: () => GH.code, getContentText: () => '' }; }
  return null;
}
const mk = (now, data) => {
  const E = require('./gs-harness')({ now, fetch: fakeFetch, data: data || {} });
  E.ctx.MailApp.sendEmail = (...a) => { E.quota--; E.mails.push(a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join('\n')); };   // 받는 사람·제목·본문을 모두 남겨 확인
  return E;
};

(async () => {
  /* =============== ① 서버 v86 =============== */
  const gsSrc = read('tools/agent-backend.gs');
  check('서버: 파일 맨 위 v86 변경 요약', gsSrc.indexOf('v86 변경 요약') > 0 && gsSrc.indexOf('v86 변경 요약') < gsSrc.indexOf('v85 변경 요약'));
  check('서버: LLM_OPEN=false(일반 공개 금지) · 키는 스크립트 속성에서만', /const LLM_OPEN = false;/.test(gsSrc) && /getProperty\('OPENAI_API_KEY'\)/.test(gsSrc) && !/\bsk-[A-Za-z0-9_-]{16,}/.test(gsSrc));
  check('서버: 모델 ID·공식 단가(Luna $0.10/$0.50 · 6.2 Sol $2/$10)', /luna: 'gpt-6-luna', sol: 'gpt-6.2-sol'/.test(gsSrc) && /luna: \{ in: 0\.10, cin: 0\.01, out: 0\.50 \}, sol: \{ in: 2\.00, cin: 0\.10, out: 10\.00 \}/.test(gsSrc));
  check('서버: 허용 도구 이름 = 화면 assistant-tools 목록', (() => { const m = /const LLM_TOOL_NAMES = (\[[^\]]+\])/.exec(gsSrc); return m && JSON.stringify(eval(m[1]).sort()) === JSON.stringify(TL.NAMES.slice().sort()); })());

  const S = mk('2026-12-05T10:00:00+09:00');
  S.props.LLM_PUBLIC = '0';   // v113 일반 공개 기본 켜짐 — 대표 코드 흐름은 끈 상태에서 확인
  const dev = 'abcdefgh12345678';
  const req0 = { text: '은마 팔고 래미안 사려는데 양도세 얼마 나와요? 제 번호 010-1234-5678', turns: [{ r: 'u', t: '안녕하세요 저는 김철수입니다' }], pending: null, tools: TL.NAMES, today: '2026-12-05' };
  let r = S.post({ action: 'llm', kind: 'plan', dev, code: 'whatever', req: req0 });
  check('서버: 시험 코드가 아직 안 정해지면 nocode(화면은 모의 응답)', r.ok === false && r.why === 'nocode', r);
  S.props.LLM_TEST_CODE = 'jdj-test-2026';
  r = S.post({ action: 'llm', kind: 'plan', dev, code: 'wrong-code', req: req0 });
  check('서버: 시험 코드 틀리면 거부', r.ok === false && r.why === 'code', r);
  r = S.post({ action: 'llm', kind: 'plan', dev: 'bad', code: 'jdj-test-2026', req: req0 });
  check('서버: 기기 번호 모양 틀리면 거부', r.why === 'bad', r);
  r = S.post({ action: 'llm', kind: 'plan', dev, code: 'jdj-test-2026', req: req0 });
  check('서버: 키 없으면 nokey(OpenAI 호출 없음)', r.why === 'nokey' && OAI.calls.length === 0, r);
  r = S.post({ action: 'llmStatus', dev, code: 'jdj-test-2026' });
  check('서버: 상태 — 키 없음이면 live=false', r.ok && r.live === false && r.why === 'nokey', r);

  S.props.OPENAI_API_KEY = 'test-key-value-not-real';
  OAI.queue.push(planOut({ goal: 'switch', say: '두 단지를 비교해 볼게요.', slots: [{ k: 'sell_name', v: '은마' }, { k: 'buy_name', v: '래미안' }, { k: 'salep', v: '250000' }], calls: [{ id: 's', tool: 'danji_find', args_json: '{"name":"은마"}' }, { id: 'x', tool: 'hack_tool', args_json: '{}' }], ask: ['acq'], conf: 0.9 }));
  r = S.post({ action: 'llm', kind: 'plan', dev, code: 'jdj-test-2026', tier: 'luna', req: req0 });
  const c0 = OAI.calls[0];
  check('서버: 계획 — 성공·live·모델 gpt-6-luna', r.ok && r.live && r.model === 'gpt-6-luna' && r.tier === 'luna', r);
  check('서버: 계획 모양 바꾸기(slots 배열 → 칸, 숫자 글자 → 수, 허용 밖 도구 버림)', r.plan && r.plan.slots.sell_name === '은마' && r.plan.slots.salep === 250000 && r.plan.calls.length === 1 && r.plan.calls[0].args.name === '은마' && r.plan.conf === 0.9, r.plan);
  check('요청: store:false · 지시문은 서버에서(instructions) · json_schema strict · 키는 머리글에만', c0 && c0.body.store === false && /전문 상담가/.test(c0.body.instructions) && c0.body.text.format.type === 'json_schema' && c0.body.text.format.strict === true
    && c0.headers.Authorization === 'Bearer test-key-value-not-real' && JSON.stringify(c0.body).indexOf('test-key-value-not-real') < 0, c0 && c0.body);
  check('요청: Luna 는 추론 none · 최대 출력 4000(v196 답 전체) · 캐시 키', c0.body.reasoning.effort === 'none' && c0.body.max_output_tokens === 4000 && /^jdj-asst-plan/.test(c0.body.prompt_cache_key) && !c0.body.include);
  const sentTxt = JSON.stringify(c0.body.input);
  check('요청: 서버에서도 전화번호 가림', sentTxt.indexOf('010-1234-5678') < 0 && sentTxt.indexOf('[전화]') >= 0, sentTxt);
  check('응답에 키·지시문이 나가지 않음', JSON.stringify(r).indexOf('test-key') < 0 && JSON.stringify(r).indexOf('전문 상담가') < 0);
  const use1 = JSON.parse(S.props.LLM_USE);
  const expWon = ((500 * 0.10 + 1500 * 0.01 + 200 * 0.50) / 1e6) * 1450;
  check('비용 누적: (입력−캐시)×단가 + 캐시×캐시 단가 + 출력×단가, 환율 1,450원', Math.abs(use1.won - expWon) < 1e-9 && use1.n === 1 && use1.tier.luna.n === 1, { won: use1.won, expWon });
  check('비용 기록: 대화 원문·번호 저장 안 함(숫자만)', !/은마|래미안|010-?\d{4}-?\d{4}|김철수|양도세/.test(JSON.stringify(S.props.LLM_USE)) && !Object.keys(S.sheets).some(k => /AI/.test(k) && JSON.stringify(S.sheets[k].rows).indexOf('은마') >= 0));

  /* 도구 왕복: 1번째 → 도구 요청, 2번째(결과 붙여서) → 최종 */
  OAI.queue.push(toolOut([{ name: 'danji_find', args: { name: '은마' } }]));
  const defs = LLM.toolDefs(TL);
  r = S.post({ action: 'llm', kind: 'chat', dev, code: 'jdj-test-2026', tier: 'sol', round: 1, tools: defs, start: req0 });
  const c1 = OAI.calls[1];
  check('왕복 1: 도구 요청을 그대로 돌려줌(+다시 보낼 항목)', r.ok && r.step === 'tool' && r.calls[0].name === 'danji_find' && r.items.some(x => x.type === 'function_call') && r.items.some(x => x.type === 'reasoning'), r);
  check('왕복 1: Sol 은 gpt-6.2-sol · 추론 low · 추론 암호문 포함 · 도구 목록·auto', c1.body.model === 'gpt-6.2-sol' && c1.body.reasoning.effort === 'low' && c1.body.include[0] === 'reasoning.encrypted_content' && c1.body.tools.length === TL.NAMES.length && c1.body.tool_choice === 'auto' && c1.body.store === false);
  const items2 = r.items.concat([{ type: 'function_call_output', call_id: r.calls[0].call_id, output: JSON.stringify({ ok: true, value: { apt: '은마', code: '11680' } }) }, { type: 'evil', x: 1 }]);
  OAI.queue.push(textOut('은마는 강남구 대치동 단지예요.'));
  r = S.post({ action: 'llm', kind: 'chat', dev, code: 'jdj-test-2026', tier: 'sol', round: 2, tools: defs, items: items2 });
  const c2 = OAI.calls[2];
  check('왕복 2: 최종 답', r.ok && r.step === 'final' && /은마/.test(r.text), r);
  check('왕복 2: 정해진 항목만 다시 보냄(이상한 항목 버림)', c2.body.input.every(x => x.role === 'user' || ['function_call', 'function_call_output', 'reasoning'].indexOf(x.type) >= 0) && c2.body.input.some(x => x.type === 'function_call_output'));
  OAI.queue.push(toolOut([{ name: 'danji_find', args: { name: '은마' } }]));
  r = S.post({ action: 'llm', kind: 'chat', dev, code: 'jdj-test-2026', tier: 'luna', round: 4, tools: defs, items: items2 });
  check('왕복 4번째: tool_choice none(더 부르지 않고 답하게)', OAI.calls[3].body.tool_choice === 'none');
  r = S.post({ action: 'llm', kind: 'chat', dev, code: 'jdj-test-2026', tier: 'luna', round: 2, tools: defs, items: [{ role: 'user', content: '안녕' }] });
  check('왕복 2인데 도구 결과 없음 → 거부', r.why === 'bad', r);

  /* 한도: 하루 → day, 총액 → budget(메일 1통), 기기 → dev */
  const S2 = mk('2026-12-05T11:00:00+09:00');
  S2.props.LLM_TEST_CODE = 'jdj-test-2026'; S2.props.OPENAI_API_KEY = 'k-not-real'; S2.props.LLM_BUDGET_KRW = '100'; S2.props.LLM_DAY_KRW = '50';
  S2.props.LLM_USE = JSON.stringify({ won: 99.99, d: '2026-12-05', day: { n: 0, won: 0, sol: 0, fail: 0, stop: 0 }, mail: {} });
  const n0 = OAI.calls.length;
  r = S2.post({ action: 'llm', kind: 'plan', dev, code: 'jdj-test-2026', req: req0 });
  check('총액 한도 넘으면 budget(호출 안 함)', r.why === 'budget' && OAI.calls.length === n0, r);
  check('총액 한도: 운영자 메일 1통', S2.mails.filter(m => /총액 한도/.test(String(m))).length === 1, S2.mails.map(String));
  S2.post({ action: 'llm', kind: 'plan', dev, code: 'jdj-test-2026', req: req0 });
  check('총액 한도 메일은 한 번만', S2.mails.filter(m => /총액 한도/.test(String(m))).length === 1);
  S2.props.LLM_BUDGET_KRW = '48000';
  S2.props.LLM_USE = JSON.stringify({ won: 10, d: '2026-12-05', day: { n: 0, won: 49.99, sol: 0, fail: 0, stop: 0 }, mail: {} });
  r = S2.post({ action: 'llm', kind: 'plan', dev, code: 'jdj-test-2026', req: req0 });
  check('하루 한도 넘으면 day + 메일', r.why === 'day' && S2.mails.some(m => /오늘 한도/.test(String(m))), r);
  S2.props.LLM_DAY_KRW = '8000'; S2.props.LLM_DEV_DAY = '2';
  S2.props.LLM_USE = JSON.stringify({ won: 0, d: '2026-12-05', day: { n: 0, won: 0, sol: 0, fail: 0, stop: 0 }, dev: {}, mail: {} });
  OAI.queue.push(planOut({ goal: 'none', say: '', slots: [], calls: [], ask: [], conf: 1 }), planOut({ goal: 'none', say: '', slots: [], calls: [], ask: [], conf: 1 }));
  S2.post({ action: 'llm', kind: 'plan', dev, code: 'jdj-test-2026', req: req0 }); S2.post({ action: 'llm', kind: 'plan', dev, code: 'jdj-test-2026', req: req0 });
  r = S2.post({ action: 'llm', kind: 'plan', dev, code: 'jdj-test-2026', req: req0 });
  check('기기 하루 횟수 넘으면 dev', r.why === 'dev', r);
  /* Sol 은 하루 한도의 70%까지 — 넘으면 Luna 로 */
  S2.props.LLM_DEV_DAY = '80';
  S2.props.LLM_USE = JSON.stringify({ won: 0, d: '2026-12-05', day: { n: 0, won: 5599, sol: 0, fail: 0, stop: 0 }, dev: {}, mail: {} });
  OAI.queue.push(planOut({ goal: 'none', say: '', slots: [], calls: [], ask: [], conf: 1 }));
  r = S2.post({ action: 'llm', kind: 'plan', dev, code: 'jdj-test-2026', tier: 'sol', req: req0 });
  check('Sol 하루 몫(70%) 넘으면 Luna 로 내림', r.ok && r.tier === 'luna' && OAI.calls[OAI.calls.length - 1].body.model === 'gpt-6-luna', r);
  /* 401 → 키 확인 메일 · 429 → 크레딧 메일 */
  OAI.queue.push({ code: 401, j: {} });
  r = S2.post({ action: 'llm', kind: 'plan', dev, code: 'jdj-test-2026', req: req0 });
  check('OpenAI 401 → 실패(자체 경로) + 키 확인 메일', r.why === 'fail' && S2.mails.some(m => /키를 확인/.test(String(m))), r);
  OAI.queue.push({ code: 429, j: {} });
  r = S2.post({ action: 'llm', kind: 'plan', dev, code: 'jdj-test-2026', req: req0 });
  check('OpenAI 429 → busy + 크레딧 확인 메일', r.why === 'busy' && S2.mails.some(m => /429/.test(String(m))), r);
  const st0 = JSON.parse(S2.get({ action: 'opsStat' }).s);
  check('opsStat: 숫자만(AI 사용액·한도·실패) — 키·코드 값 없음', st0.ok && st0.llm.budget === 48000 && st0.llm.key === true && JSON.stringify(st0).indexOf('k-not-real') < 0 && JSON.stringify(st0).indexOf('jdj-test-2026') < 0, st0.llm);

  /* =============== ② 화면 창구 =============== */
  const posts = [];
  const fakePost = handler => async body => { posts.push(JSON.parse(JSON.stringify(body))); return handler(body); };
  const reqA = { text: '헬리오시티 지금 얼마예요? 연락처 010-9876-5432', turns: [], tools: TL.NAMES, today: '2026-12-05' };
  let gw = LLM.create({ on: true, provider: 'server', mockFallback: true, post: fakePost(() => ({ ok: true })), code: '', dev });
  let P = await gw.plan(reqA);
  check('창구: 시험 코드 없으면 서버에 안 보내고 모의 응답', P.ok && P.provider === 'mock' && P.live === false && posts.length === 0, P);
  gw = LLM.create({ on: true, provider: 'server', mockFallback: true, post: fakePost(() => ({ ok: false, why: 'nokey' })), code: 'jdj-test-2026', dev });
  P = await gw.plan(reqA);
  check('창구: 서버 키 없음 → 모의 응답(지금처럼)', P.ok && P.provider === 'mock' && gw.state.why === 'nokey', P);
  check('창구: 보내기 전 가림(전화번호)', posts.length === 1 && JSON.stringify(posts[0]).indexOf('010-9876-5432') < 0 && posts[0].code === 'jdj-test-2026' && posts[0].dev === dev, posts[0]);
  gw = LLM.create({ on: true, provider: 'server', mockFallback: true, post: fakePost(() => ({ ok: false, why: 'budget' })), code: 'jdj-test-2026', dev });
  P = await gw.plan(reqA);
  check('창구: 총액 한도 → ok:false(자체 경로로 즉시)', P.ok === false && P.why === 'limit', P);
  gw = LLM.create({ on: true, provider: 'server', mockFallback: true, post: fakePost(() => ({ ok: false, why: 'day' })), code: 'jdj-test-2026', dev });
  check('창구: 하루 한도 → day', (await gw.plan(reqA)).why === 'day');
  /* 모델 나누기 */
  const pk = t => LLM.pickModel({ text: t }, 'chat').tier;
  check('모델 나누기: 인사·간단 질문 → Luna', pk('안녕하세요') === 'luna' && pk('헬리오시티 시세 알려줘') === 'luna' && pk('청약 가점 어떻게 계산해요?') === 'luna');
  check('모델 나누기: 여러 고민(세금+대출) → Sol', pk('집 팔고 양도세 내고 대출 받아서 갈아타려는데') === 'sol');
  check('모델 나누기: 세금·대출 설계(금액 2개) → Sol', pk('공시 16억 집 종부세 3억 대출 있으면') === 'sol');
  check('모델 나누기: 계획(plan)은 세금 금액 2개여도 Luna(계산 흐름이 숫자를 만듦 — 확신 낮으면 Sol)', LLM.pickModel({ text: '공시 16억 집 종부세 내년에 얼마예요 시세는 22억이에요' }, 'plan').tier === 'luna' && pk('공시 16억 집 종부세 내년에 얼마예요 시세는 22억이에요') === 'sol');
  check('모델 나누기: 은퇴 설계 긴 문장 → Sol', pk('은퇴 후에 지금 사는 집을 줄여서 생활비를 마련하고 싶은데 어떤 방법들이 있는지 궁금해요 연금도 생각중이에요') === 'sol');
  check('모델 나누기: 묻는 중 조건 정정 → Sol', LLM.pickModel({ text: '아 거주는 5년이었어요', pending: { goal: 'switch' } }).tier === 'sol');
  /* Luna 확신 낮음 → Sol 한 번 더 */
  const tiers = [];
  gw = LLM.create({ on: true, provider: 'server', mockFallback: true, code: 'jdj-test-2026', dev, post: fakePost(b => { tiers.push(b.tier); return b.tier === 'luna' ? { ok: true, tier: 'luna', model: 'gpt-6-luna', won: 0.3, plan: { goal: 'none', conf: 0.3, slots: {}, calls: [] } } : { ok: true, tier: 'sol', model: 'gpt-6.2-sol', won: 5, plan: { goal: 'loan', conf: 0.9, slots: {}, calls: [] } }; }) });
  P = await gw.plan({ text: '헬리오시티 어때요', tools: TL.NAMES, today: '2026-12-05' });
  check('Luna 확신 낮음(0.3) → 같은 질문 Sol 로 한 번 더 · 비용 합산', JSON.stringify(tiers) === '["luna","sol"]' && P.ok && P.tier === 'sol' && P.live && Math.abs(P.won - 5.3) < 1e-9 && /lowconf/.test(P.pick), P);
  /* 지어낸 숫자 막기 */
  const ng = LLM.numGuard('헬리오시티 84㎡ 최근 거래는 24억 5천만 원이에요. 내년엔 30억 될 거예요.\n1. 기준일은 2026년 11월이에요.', [JSON.stringify({ value: { mid: 245000, area: 84 }, asOf: '2026-11' })]);
  check('지어낸 숫자 차단: 도구에 없는 수가 든 문장만 뺌(목록 번호·기준일은 그대로)', /24억 5천만/.test(ng.text) && !/30억/.test(ng.text) && /기준일은 2026년 11월/.test(ng.text) && ng.dropped.length === 1, ng);
  check('지어낸 숫자 차단: 비율·원 단위 표기도 같은 수로 봄', !LLM.numGuard('세율은 3.5%예요. 세금은 1,250만 원이에요.', [JSON.stringify({ r: 0.035, tax: 12500000 })]).dropped.length);

  /* 도구 왕복 상담(혼합형 안) — 계획이 none 일 때만 */
  const FX = JSON.parse(read('tools/fixtures/assistant-hybrid.json'));
  const GR = new Map(); for (const [k, d] of M.groupDanji(FX.list.map(M.listRow))) { d.sd = 's00'; GR.set('s00|' + k, d); }
  const E = { T: require('../tax/tax-engine.js'), L: require('../assets/loan-core.js'), ADJ: require('../tax/adjusted-areas.js'), REG: require('../assets/reg-zones.js'), M, A: AC, G, SC: [], today: '2026-12-05', months: FX.months, dataAt: FX.cut,
    sggName: c => (FX.sgg[c] || {}).name || '', findDanji: async n => { const rr = AC.parse(n, GR), s = rr.segs[0]; return s ? { pick: s.pick, cands: s.cands, dominant: s.dominant } : null; }, loadUnits: async c => FX.units.filter(u => u[0] === c), cmpHref: () => 'ask/?k=test' };
  let step = 0; const seen = [];
  gw = LLM.create({ on: true, provider: 'server', mockFallback: true, code: 'jdj-test-2026', dev, post: fakePost(b => {
    seen.push(b);
    if (b.kind === 'plan') return { ok: true, tier: 'luna', model: 'gpt-6-luna', won: 0.2, plan: { goal: 'none', conf: 0.9, slots: {}, calls: [] } };
    step++;
    if (step === 1) return { ok: true, step: 'tool', tier: 'luna', model: 'gpt-6-luna', won: 0.3, calls: [{ call_id: 'c1', name: 'danji_find', arguments: '{"name":"헬리오시티"}' }, { call_id: 'c2', name: 'loan_limit', arguments: '{"price":300000}' }], items: [{ role: 'user', content: 'x' }, { type: 'function_call', call_id: 'c1', name: 'danji_find', arguments: '{}' }] };
    const outs = b.items.filter(x => x.type === 'function_call_output');
    const v = JSON.parse(outs[0].output).value || {};
    return { ok: true, step: 'final', tier: 'luna', model: 'gpt-6-luna', won: 0.4, text: `${v.apt}는 ${v.gu || ''} ${v.dong} 단지예요. 이 단지는 5,000세대가 넘어요.\n대출은 집값을 먼저 알려 주시면 계산해 볼게요.` };
  }) });
  const HY = HYB.create({ gw, E });
  const out = await HY.handle('헬리오시티는 어떤 단지인지 궁금해요 살기 좋아요?', null, { ruleTop: null, turns: [] });
  const ai = out && out.msgs && out.msgs.find(m => m.hy && m.hy.kind === 'ai');
  check('왕복 상담: 계획이 none 이면 실제 AI 도구 왕복으로 답(v100 숫자 검증 재시도 1번 포함 — 3번째 요청)', !!ai && out.trace.chat === 1 && out.trace.live === true && out.trace.rounds === 3 && out.trace.fixed === 1, out && (out.trace || out));
  { const fx = seen.find(b => b.fix); check('v100 숫자 검증: 근거 없는 숫자(5000)를 찾으면 방금 답·숫자를 붙여 한 번 다시 요청(도구 결과 항목 유지)', !!fx && fx.fix.bad.indexOf('5000') >= 0 && /5,000세대/.test(fx.fix.prev) && Array.isArray(fx.items) && fx.items.some(x => x.type === 'function_call_output'), fx && fx.fix); }
  const outs2 = (seen.find(b => b.round === 2) || { items: [] }).items.filter(x => x.type === 'function_call_output');
  check('왕복 상담: 도구 결과를 붙여 다시 보냄(단지 찾기 실행됨)', outs2.length === 2 && JSON.parse(outs2[0].output).ok === true && /헬리오시티/.test(outs2[0].output), outs2);
  check('왕복 상담: 사용자가 말하지 않은 금액(30억) 인자는 실행 안 하고 되묻게(ask_user)', JSON.parse(outs2[1].output).why === 'ask_user', outs2[1]);
  check('왕복 상담: 지어낸 숫자 문장(5,000세대) 뺌', ai && !/5,000세대/.test(ai.hy.t) && /헬리오시티/.test(ai.hy.t) && out.trace.dropped.length === 1, ai && ai.hy.t);
  const href = await HYB.aptPageHref({ code: '11680', dong: '개포동', jibun: '1283', apt: '개포자이르네' });
  check('검색용 단지 페이지 주소: 엔진 규칙과 같음(apt/11680/00272ac1-개포자이르네/ — 저장소에 있는 페이지)', href === 'apt/11680/00272ac1-개포자이르네/' && fs.existsSync(path.join(ROOT, href, 'index.html')), href);
  check('왕복 상담: 답에 단지 상세 화면 바로가기(#176 — assistant-tools danjiHref 와 같은 주소)', ai && ai.hy.links[0] && ai.hy.links[0].href === TL.danjiHref(JSON.parse(outs2[0].output).value) && /^mine\/\?/.test(ai.hy.links[0].href), ai && ai.hy.links);
  const html = HYB.html(ai.hy, { esc: s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), href: h => '/' + h });
  check('왕복 상담 화면: 문단·링크 단추', /class="hy-ai"/.test(html) && /href="\/mine\/\?/.test(html));
  /* v100 숫자 검증: 재시도에서 고친 답이면 그 답 그대로(뺀 문장 없음) · 도구 없이 바로 답했으면 재시도에 첫 문장(start)을 다시 보냄 */
  { const seen2 = []; let k2 = 0;
    const gw2 = LLM.create({ on: true, provider: 'server', mockFallback: true, code: 'jdj-test-2026', dev, post: fakePost(b => { seen2.push(b); k2++;
      return k2 === 1 ? { ok: true, step: 'final', tier: 'luna', model: 'gpt-6-luna', won: 0.2, text: '취득세는 3,300만 원이에요. 보통 2,000만 원 정도예요.' } : { ok: true, step: 'final', tier: 'luna', model: 'gpt-6-luna', won: 0.2, text: '도구로 확인한 금액만 말씀드리면, 집값을 알려 주시면 취득세를 계산해 드릴게요.' }; }) });
    const r2 = await gw2.chat({ text: '취득세 얼마나 나와요?', turns: [], tools: TL.NAMES, today: '2026-12-05' }, async () => ({ ok: false }));
    check('v100 숫자 검증: 도구 없이 지어낸 숫자 → 한 번 다시 요청(첫 문장 start 다시 보냄) → 고친 답 그대로', r2.ok && r2.fixed === 1 && seen2.length === 2 && seen2[1].fix && seen2[1].start && !seen2[1].items && !r2.dropped.length && /계산해 드릴게요/.test(r2.text) && r2.dropped0.length === 1, r2); }   // 대표 12/22: '보통 2,000만 원 정도'(일반 범위)는 지우지 않고, 이 사람 세액(취득세는 3,300만 원)만 확인
  /* v100 서버: 숫자 검증 재시도 요청 모양(llmFix) — 방금 답(assistant) + 고정 문장(user), 숫자만 넣음 · 도구 결과 없이도 받음 */
  { const fxs = S.ctx.llmFix ? S.ctx.llmFix({ prev: '취득세는 2,000만 원 <b>이에요', bad: ['2000', 'x<script>'] }) : null;
    check('v100 서버 llmFix: [assistant 방금 답, user 숫자 검증 문장] · 숫자 외 글자·꺾쇠 제거', Array.isArray(fxs) && fxs[0].role === 'assistant' && !/[<>]/.test(fxs[0].content) && fxs[1].role === 'user' && /2000/.test(fxs[1].content) && !/script/.test(fxs[1].content), fxs);
    OAI.queue.push(textOut('집값을 알려 주시면 계산해 드릴게요.'));
    const rf = S.post({ action: 'llm', kind: 'chat', dev, code: 'jdj-test-2026', tier: 'luna', round: 2, tools: LLM.toolDefs(TL), start: req0, fix: { prev: '취득세는 2,000만 원이에요.', bad: ['2000'] } });
    const cf = OAI.calls[OAI.calls.length - 1];
    check('v100 서버: 도구 결과 없는 재시도도 받음 → 입력 = 첫 문장 + 방금 답 + 숫자 검증 문장', rf.ok && rf.step === 'final' && cf.body.input.length === 3 && cf.body.input[1].role === 'assistant' && /숫자 검증/.test(cf.body.input[2].content), cf && cf.body.input); }
  /* 모의 응답일 때는 왕복 상담 안 함(지금처럼) */
  const gwM = LLM.create({ on: true, provider: 'server', mockFallback: true, code: '', dev, post: fakePost(() => ({ ok: true })) });
  const outM = await HYB.create({ gw: gwM, E }).handle('헬리오시티는 어떤 단지인지 궁금해요 살기 좋아요?', null, { ruleTop: null, turns: [] });
  check('모의 응답이면 왕복 상담 없이 자체 경로(fallback)', outM && outM.fallback === 'none', outM);
  /* 도구 설명 */
  check('도구 설명: 허용 목록 전부·필수 인자', defs.length === TL.NAMES.length && defs.find(d => d.name === 'transfer_tax').parameters.required.indexOf('acqp') >= 0);
  /* 화면: 시험 코드 칸·표시 */
  const page = read('assistant/index.html');
  check('화면: 설정 안 시험 코드 칸·실제 AI 연결됨/시험 응답 표시(운영자 미리 보기에서만)', /id="llmBox" hidden/.test(page) && /AI 시험 연결/.test(page) && /'실제 AI 연결됨'/.test(page) && /'시험 응답'/.test(page) && /preview\(\) && CFG\.ASSISTANT_LLM/.test(page));
  check('화면: 시험 코드는 이 기기 localStorage(jdj_llm_code)에만', /LLM_KEY = 'jdj_llm_code'/.test(page));

  /* =============== ③ 아침 알림 =============== */
  const today = '2026-12-05', qaOk = { date: today, mode: 'normal' };
  let tries = 0, slept = 0;
  let W = await PW.waitGate(async () => (++tries >= 4 ? qaOk : null), today, { sleep: async ms => { slept += ms; } });
  check('push-wake: 오늘 자료가 없으면 2분 30초마다 다시 확인 → 생기면 보냄', W.g.go && W.tries === 4 && slept === 3 * 150000, W);
  tries = 0; slept = 0;
  W = await PW.waitGate(async () => { tries++; return { date: '2026-12-04', mode: 'normal' }; }, today, { sleep: async ms => { slept += ms; } });
  check('push-wake: 최대 15분(7번 확인) 뒤 끝 — 워크플로 제한 20분 안', !W.g.go && tries === 7 && slept === 15 * 60000, { tries, slept });
  tries = 0;
  W = await PW.waitGate(async () => { tries++; return { date: today, mode: 'hold' }; }, today, { sleep: async () => {} });
  check('push-wake: 품질검사 차단이면 기다리지 않고 바로 끝', !W.g.go && tries === 1);
  /* push-wake main: 오늘 이미 보냈으면 건너뜀 · 자료 없으면 기록 안 남김 */
  const realFetch = global.fetch, logs = [], realLog = console.log, sentPosts = [];
  global.fetch = async (u, o) => {
    if (/qa\.json/.test(u)) return { ok: true, json: async () => ({ date: '2026-12-01', mode: 'normal' }) };
    const b = JSON.parse(o.body); sentPosts.push(b);
    return { json: async () => (b.action === 'pushList' ? { ok: true, total: 0, items: [], sent: global.__sent || '' } : { ok: true }) };
  };
  Object.assign(process.env, { PUSH_TOKEN: 'x'.repeat(30), VAPID_PUBLIC_KEY: 'p', VAPID_PRIVATE_KEY: 'q', PUSH_API: 'https://script.example/exec', PUSH_GAP_MS: '1', PUSH_TRIES: '2' });
  console.log = (...a) => logs.push(a.join(' '));
  global.__sent = PW.todayKST();
  await PW.main();
  global.__sent = '';
  await PW.main();
  console.log = realLog; global.fetch = realFetch;
  check('push-wake 아침(m): 12/19부터 깨우기 신호를 보내지 않음(원고와 다른 대체 소식·08:00 원고 중복 방지) — 목록도 안 읽음', logs.filter(l => /아침 깨우기 신호는 보내지 않아요/.test(l)).length === 2 && !sentPosts.some(b => b.action === 'pushList'), logs);
  check('push-wake 아침(m): \'오늘 보냄\'만 남겨 구글 감시가 다시 실행하지 않게', sentPosts.filter(b => b.action === 'pushDone' && b.fin === 1 && b.mode === 'm' && b.why === 'morning_wake_off').length === 2, sentPosts);

  /* 서버: pushList sent · pushDone fin · pushWatch */
  const qaData = { 'brief/qa.json': () => QA };
  let QA = null;
  const P1 = mk('2026-12-05T07:20:00+09:00', qaData);
  P1.props.PUSH_TOKEN = 't'.repeat(30);
  P1.props.LLM_TEST_CODE = '';
  const sub = P1.post({ action: 'pushSub', e: 'https://fcm.googleapis.com/fcm/send/abc', m: 1, g: ['11680'], pv: 1 });
  check('알림 신청(미리 보기) 준비', sub.ok, sub);
  const wat = () => P1.ctx.pushWatch(new Date(P1.now));
  const at = t => { P1.now = Date.parse(today + 'T' + t + ':00+09:00'); };
  QA = qaOk; GH.calls = []; GH.code = 204;
  at('07:20'); check('감시: 07:50 전에는 깨우지 않음(정해진 07:40 실행 몫)', wat().length === 0 && GH.calls.length === 0);
  at('08:00'); let d = wat();
  check('감시: 토큰 없음 → 기록 + 운영자 메일 1통', d.join() === 'm:notok' && P1.mails.filter(m => /토큰 없음/.test(String(m))).length === 1, d);
  P1.props.GH_WATCH_TOKEN = 'gh-token-not-real';
  at('08:45'); d = wat();
  check('감시: 오늘 자료 준비됨 + 아직 안 보냄 → calc asst-push.yml 다시 실행(mode=m)', d.join() === 'm:kick:204' && /jangdaejang-calc\/actions\/workflows\/asst-push\.yml\/dispatches/.test(GH.calls[0].url) && GH.calls[0].body.inputs.mode === 'm' && GH.calls[0].body.ref === 'main', { d, gh: GH.calls[0] });
  at('09:00'); check('감시: 40분 안에는 다시 요청 안 함', wat().length === 0 && GH.calls.length === 1);
  let L = P1.post({ action: 'pushList', tok: 't'.repeat(30), mode: 'm', g: [] });
  check('pushList: 아직 안 보냈으면 sent 빈 값', L.ok && L.sent === '' && L.total === 1, L);
  P1.post({ action: 'pushDone', tok: 't'.repeat(30), fin: 2, mode: 'm', total: 1, nOk: 0, err: 1, ok: [], gone: [], src: 'dispatch' });
  check('pushDone fin:2(모두 실패) → 기록만, 오늘 보냄 아님', !P1.props.PUSH_SENT && JSON.parse(P1.props.PUSH_LOG).length === 1);
  P1.post({ action: 'pushDone', tok: 't'.repeat(30), fin: 1, mode: 'm', total: 1, nOk: 1, nGone: 0, err: 0, ok: [], gone: [], src: 'dispatch', why: '정상' });
  L = P1.post({ action: 'pushList', tok: 't'.repeat(30), mode: 'm', g: [] });
  check('pushDone fin:1 → 오늘 보냄 표시 → pushList sent=오늘(중복 방지)', L.sent === today && JSON.parse(P1.props.PUSH_SENT).m === today, L);
  const log = JSON.parse(P1.props.PUSH_LOG);
  check('발송 기록: 대상·도착·실패 숫자만(기기 주소 없음)', log.length === 2 && log[1].total === 1 && log[1].ok === 1 && log[1].src === 'dispatch' && JSON.stringify(log).indexOf('fcm') < 0, log);
  at('09:40'); check('감시: 오늘 보냈으면 다시 깨우지 않음', wat().length === 0 && GH.calls.length === 1);
  check('pushDone: 토큰 없으면 거부', P1.post({ action: 'pushDone', fin: 1, mode: 'u' }).err === 'auth');
  const ops = JSON.parse(P1.get({ action: 'opsStat' }).s);
  check('opsStat: 알림 발송 기록·감시 요청 기록', ops.push.sent.m === today && ops.push.log.length === 2 && ops.push.watch.m.length === 2, ops.push);
  /* 저녁 중요 알림: 18:10 이후 첫 감시 */
  at('18:05'); check('감시: 18:10 전에는 저녁 알림 안 깨움', wat().length === 0);
  at('18:15'); d = wat();
  check('감시: 18:10 이후 첫 감시에서 중요 알림(mode=u) 깨움', d.join() === 'u:kick:204' && GH.calls[GH.calls.length - 1].body.inputs.mode === 'u', d);
  /* 권한 없음(403) → 메일에 토큰 고치는 법 */
  const P2 = mk('2026-12-05T08:10:00+09:00', qaData);
  P2.props.PUSH_TOKEN = 't'.repeat(30); P2.props.GH_WATCH_TOKEN = 'gh';
  P2.post({ action: 'pushSub', e: 'https://fcm.googleapis.com/fcm/send/xyz', m: 1, pv: 1 });
  GH.code = 403;
  d = P2.ctx.pushWatch(new Date(P2.now));
  check('감시: 토큰에 calc 권한 없음(403) → 실패 기록 + 메일(저장소 추가 방법)', d.join() === 'm:kick:403' && P2.mails.some(m => /jangdaejang-calc/.test(String(m)) && /Repository access/.test(String(m))), { d, m: P2.mails.map(String) });
  GH.code = 204;
  /* 품질검사 차단·자료 없음이면 깨우지 않음 · 받을 기기 없으면 깨우지 않음 */
  const P3 = mk('2026-12-05T08:10:00+09:00', qaData);
  P3.props.GH_WATCH_TOKEN = 'gh'; P3.props.PUSH_TOKEN = 't'.repeat(30);
  QA = { date: today, mode: 'normal' }; const g0 = GH.calls.length;
  check('감시: 받을 기기가 없으면 깨우지 않음', P3.ctx.pushWatch(new Date(P3.now)).length === 0 && GH.calls.length === g0);
  P3.post({ action: 'pushSub', e: 'https://fcm.googleapis.com/fcm/send/q1', m: 1, pv: 1 });
  QA = { date: today, mode: 'hold' };
  check('감시: 품질검사 차단이면 깨우지 않음', P3.ctx.pushWatch(new Date(P3.now)).length === 0 && GH.calls.length === g0);
  QA = { date: '2026-12-04', mode: 'normal' };
  check('감시: 오늘 자료가 아직 없으면 깨우지 않음', P3.ctx.pushWatch(new Date(P3.now)).length === 0 && GH.calls.length === g0);
  /* 11시까지 못 보냈으면 운영자 메일 한 번 */
  QA = { date: today, mode: 'supplement' };
  P3.ctx.pushWatch(new Date(P3.now));
  P3.now = Date.parse(today + 'T11:10:00+09:00');
  d = P3.ctx.pushWatch(new Date(P3.now));
  check('감시: 11시 지나도 아침 알림 못 보냄 → 메일 한 번', d.indexOf('m:late') >= 0 && P3.mails.some(m => /아침 알림이 오늘 나가지 않았어요/.test(String(m))), d);
  check('briefWatch 30분 트리거가 pushWatch 를 부름', /pw = pushWatch\(new Date\(\)\)/.test(gsSrc));
  check('워크플로 파일은 그대로(asst-push.yml workflow_dispatch mode 입력 있음)', /workflow_dispatch:\s*\n\s*inputs:\s*\n\s*mode:/.test(read('.github/workflows/asst-push.yml')));

  console.log(`내 비서 실제 AI·아침 알림 재시도: ${pass} 통과 · ${fail} 실패`);
  if (fail) process.exitCode = 1;
})().catch(e => { console.log('멈춤:', e && e.stack || e); process.exitCode = 1; });
