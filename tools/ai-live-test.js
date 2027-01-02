/* v101 두 AI 실제 AI 시험·지인 베타 링크·사용량 나눠 보기·운영 알림·서버 자동 배포 시험(대표 2026-12-10 13:11·13:20·13:23·13:25 — engine 47 문서 18~22장)
   실제 OpenAI·구글·GitHub 에는 접속하지 않아요(가짜 응답, 비용 0원). 확인하는 것:
   ① 서버: ping 버전 · 시험 토큰(AI_TEST_TOKEN) 경로·시험 하루 상한·aiUsage·llmEval(src ai) · 대표 코드와 별개
   ② 서버: 베타 링크 토큰(BETA_OPEN·BETA_LINK_TOKEN) · 꺼짐/옛 링크 · 베타는 LLM_BUDGET_KRW 와 따로 · 기기·하루 값은 경고만(차단 없음) · 월 비상 상한 + 진행 중 대화 유예 · 남용만 그 기기 속도 제한
      · 알림(메일 + 대표 휴대폰 대기열 → opsAlertClaim → pushTestPeek 글) 같은 단계 하루 1번 · 70% '추가 필요 예산' · betaLink(대표 코드) 복사·새로 만들기·켜기/끄기 · 피드백 '베타' 칸
   ③ 화면: 베타 링크 주소에서 바로 지움 · referrer 없음 · 베타 기기는 동의 뒤에만 llm · 동의 화면 필수 고지 · 대표 [지인 베타 링크 복사] · 시험 고리(jdj_ai_runner)는 미리 보기 + 시험 브라우저만
   ④ 실제 AI 시험 실행기: 채점(숫자 근거·메뉴로 끝남·글 모양·되물음 반복) · 세트(도구 이름·정규식·id 겹침) · 순환 고르기 · 작은 서버 · 서버로는 숫자만
   ⑤ 자동 배포: clasp 2·3 자격 증명 · 서버 파일 머리글로 찾기 · 성공(ping 새 버전) · 실패 → 배포·코드 되돌림 · 같은 코드면 할 일 없음
   ⑥ 워크플로 파일(있으면): main 만·환경 jipyebo-ops·비밀값 출력 없음
   실행: node tools/ai-live-test.js </dev/null */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
function check(name, cond, extra) { if (cond) pass++; else { fail++; console.log('  실패:', name, extra !== undefined ? JSON.stringify(extra).slice(0, 500) : ''); } }

const OAI = { calls: [], queue: [] }, GH = { calls: [], code: 204 };
const usage = (i, c, o) => ({ input_tokens: i, input_tokens_details: { cached_tokens: c }, output_tokens: o });
const textOut = (t, u) => ({ code: 200, j: { status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: t }] }], usage: u || usage(3500, 2000, 300) } });
function fakeFetch(url, opt) {
  if (/api\.openai\.com/.test(url)) { OAI.calls.push(JSON.parse(opt.payload)); const r = OAI.queue.shift() || textOut('답이에요.'); return { getResponseCode: () => r.code, getContentText: () => JSON.stringify(r.j) }; }
  if (/api\.github\.com/.test(url)) { GH.calls.push(url); return { getResponseCode: () => GH.code, getContentText: () => '' }; }
  return null;
}
const mk = now => { const E = require('./gs-harness')({ now, fetch: fakeFetch, cache: true }); E.ctx.MailApp.sendEmail = (...a) => { E.mails.push(a.join('\n')); }; E.ctx.Logger = { log: m => { E.logged = (E.logged || '') + m; } }; return E; };
const TT = 'tt' + 'x'.repeat(30), BT = 'b'.repeat(22), OC = 'owner-code-1';
const dev = 'abcdefgh12345678', dev2 = 'zzzzyyyy99998888';
const chat = (S, code, d) => S.post({ action: 'llm', kind: 'chat', dev: d || dev, code, tier: 'luna', round: 1, tools: [], start: { text: '은마 시세', turns: [], today: '2026-12-10' } });

(async () => {
  /* ---------- ① 서버: ping·시험 토큰 ---------- */
  const gs = read('tools/agent-backend.gs');
  check('서버: SERVER_VERSION v196 · v196·v195·v194·v193·v192·v191·v190·v189·v188·v187·v186·v185·v184·v183·v182·v181·v180·v179·v178·v177·v176·v175·v174·v173·v172·v171·v170·v169·v168·v167·v166·v165·v164·v163·v162·v161·v160·v159·v158·v157·v156·v155·v154·v153·v152·v151·v150·v149·v148·v147·v146·v145·v144·v143·v142·v141·v140·v139·v138·v137·v136·v135·v134·v133·v132·v131·v130·v129·v128·v127·v126·v125·v124·v123·v122·v121·v120·v119·v117·v116·v115·v114·v113·v112·v111·v110·v109·v108·v107·v106·v104·v103·v102 요약', +((/const SERVER_VERSION = 'v(\d+)';/.exec(gs) || [])[1] || 0) >= 196 && gs.indexOf('v196 변경 요약') > 0 && gs.indexOf('v196 변경 요약') < gs.indexOf('v195 변경 요약') && gs.indexOf('v195 변경 요약') > 0 && gs.indexOf('v195 변경 요약') < gs.indexOf('v194 변경 요약') && gs.indexOf('v194 변경 요약') > 0 && gs.indexOf('v194 변경 요약') < gs.indexOf('v193 변경 요약') && gs.indexOf('v193 변경 요약') > 0 && gs.indexOf('v193 변경 요약') < gs.indexOf('v192 변경 요약') && gs.indexOf('v192 변경 요약') > 0 && gs.indexOf('v192 변경 요약') < gs.indexOf('v191 변경 요약') && gs.indexOf('v191 변경 요약') > 0 && gs.indexOf('v191 변경 요약') < gs.indexOf('v190 변경 요약') && gs.indexOf('v190 변경 요약') > 0 && gs.indexOf('v190 변경 요약') < gs.indexOf('v189 변경 요약') && gs.indexOf('v189 변경 요약') > 0 && gs.indexOf('v189 변경 요약') < gs.indexOf('v188 변경 요약') && gs.indexOf('v188 변경 요약') > 0 && gs.indexOf('v188 변경 요약') < gs.indexOf('v187 변경 요약') && gs.indexOf('v187 변경 요약') > 0 && gs.indexOf('v187 변경 요약') < gs.indexOf('v186 변경 요약') && gs.indexOf('v186 변경 요약') > 0 && gs.indexOf('v186 변경 요약') < gs.indexOf('v185 변경 요약') && gs.indexOf('v185 변경 요약') > 0 && gs.indexOf('v185 변경 요약') < gs.indexOf('v184 변경 요약') && gs.indexOf('v184 변경 요약') > 0 && gs.indexOf('v184 변경 요약') < gs.indexOf('v183 변경 요약') && gs.indexOf('v183 변경 요약') > 0 && gs.indexOf('v183 변경 요약') < gs.indexOf('v182 변경 요약') && gs.indexOf('v182 변경 요약') > 0 && gs.indexOf('v182 변경 요약') < gs.indexOf('v181 변경 요약') && gs.indexOf('v181 변경 요약') > 0 && gs.indexOf('v181 변경 요약') < gs.indexOf('v180 변경 요약') && gs.indexOf('v180 변경 요약') > 0 && gs.indexOf('v180 변경 요약') < gs.indexOf('v179 변경 요약') && gs.indexOf('v179 변경 요약') > 0 && gs.indexOf('v179 변경 요약') < gs.indexOf('v178 변경 요약') && gs.indexOf('v178 변경 요약') > 0 && gs.indexOf('v178 변경 요약') < gs.indexOf('v177 변경 요약') && gs.indexOf('v177 변경 요약') > 0 && gs.indexOf('v177 변경 요약') < gs.indexOf('v176 변경 요약') && gs.indexOf('v176 변경 요약') > 0 && gs.indexOf('v176 변경 요약') < gs.indexOf('v175 변경 요약') && gs.indexOf('v175 변경 요약') > 0 && gs.indexOf('v175 변경 요약') < gs.indexOf('v174 변경 요약') && gs.indexOf('v173 변경 요약') > 0 && gs.indexOf('v173 변경 요약') < gs.indexOf('v172 변경 요약') && gs.indexOf('v172 변경 요약') > 0 && gs.indexOf('v172 변경 요약') < gs.indexOf('v171 변경 요약') && gs.indexOf('v171 변경 요약') > 0 && gs.indexOf('v171 변경 요약') < gs.indexOf('v170 변경 요약') && gs.indexOf('v170 변경 요약') > 0 && gs.indexOf('v170 변경 요약') < gs.indexOf('v169 변경 요약') && gs.indexOf('v169 변경 요약') > 0 && gs.indexOf('v169 변경 요약') < gs.indexOf('v168 변경 요약') && gs.indexOf('v168 변경 요약') > 0 && gs.indexOf('v168 변경 요약') < gs.indexOf('v167 변경 요약') && gs.indexOf('v167 변경 요약') > 0 && gs.indexOf('v167 변경 요약') < gs.indexOf('v166 변경 요약') && gs.indexOf('v166 변경 요약') > 0 && gs.indexOf('v166 변경 요약') < gs.indexOf('v165 변경 요약') && gs.indexOf('v165 변경 요약') > 0 && gs.indexOf('v165 변경 요약') < gs.indexOf('v164 변경 요약') && gs.indexOf('v164 변경 요약') > 0 && gs.indexOf('v164 변경 요약') < gs.indexOf('v163 변경 요약') && gs.indexOf('v163 변경 요약') > 0 && gs.indexOf('v163 변경 요약') < gs.indexOf('v162 변경 요약') && gs.indexOf('v162 변경 요약') > 0 && gs.indexOf('v162 변경 요약') < gs.indexOf('v161 변경 요약') && gs.indexOf('v161 변경 요약') > 0 && gs.indexOf('v161 변경 요약') < gs.indexOf('v160 변경 요약') && gs.indexOf('v160 변경 요약') > 0 && gs.indexOf('v160 변경 요약') < gs.indexOf('v159 변경 요약') && gs.indexOf('v159 변경 요약') > 0 && gs.indexOf('v159 변경 요약') < gs.indexOf('v158 변경 요약') && gs.indexOf('v158 변경 요약') > 0 && gs.indexOf('v158 변경 요약') < gs.indexOf('v157 변경 요약') && gs.indexOf('v157 변경 요약') > 0 && gs.indexOf('v157 변경 요약') < gs.indexOf('v156 변경 요약') && gs.indexOf('v156 변경 요약') > 0 && gs.indexOf('v156 변경 요약') < gs.indexOf('v155 변경 요약') && gs.indexOf('v155 변경 요약') > 0 && gs.indexOf('v155 변경 요약') < gs.indexOf('v154 변경 요약') && gs.indexOf('v154 변경 요약') > 0 && gs.indexOf('v154 변경 요약') < gs.indexOf('v153 변경 요약') && gs.indexOf('v153 변경 요약') > 0 && gs.indexOf('v153 변경 요약') < gs.indexOf('v152 변경 요약') && gs.indexOf('v152 변경 요약') > 0 && gs.indexOf('v152 변경 요약') < gs.indexOf('v151 변경 요약') && gs.indexOf('v151 변경 요약') > 0 && gs.indexOf('v151 변경 요약') < gs.indexOf('v150 변경 요약') && gs.indexOf('v150 변경 요약') > 0 && gs.indexOf('v150 변경 요약') < gs.indexOf('v149 변경 요약') && gs.indexOf('v149 변경 요약') > 0 && gs.indexOf('v149 변경 요약') < gs.indexOf('v148 변경 요약') && gs.indexOf('v148 변경 요약') > 0 && gs.indexOf('v148 변경 요약') < gs.indexOf('v147 변경 요약') && gs.indexOf('v147 변경 요약') > 0 && gs.indexOf('v147 변경 요약') < gs.indexOf('v146 변경 요약') && gs.indexOf('v146 변경 요약') > 0 && gs.indexOf('v146 변경 요약') < gs.indexOf('v145 변경 요약') && gs.indexOf('v145 변경 요약') < gs.indexOf('v144 변경 요약') && gs.indexOf('v144 변경 요약') < gs.indexOf('v143 변경 요약') && gs.indexOf('v143 변경 요약') > 0 && gs.indexOf('v143 변경 요약') < gs.indexOf('v142 변경 요약') && gs.indexOf('v142 변경 요약') > 0 && gs.indexOf('v142 변경 요약') < gs.indexOf('v141 변경 요약') && gs.indexOf('v141 변경 요약') > 0 && gs.indexOf('v141 변경 요약') < gs.indexOf('v140 변경 요약') && gs.indexOf('v140 변경 요약') > 0 && gs.indexOf('v140 변경 요약') < gs.indexOf('v139 변경 요약') && gs.indexOf('v139 변경 요약') > 0 && gs.indexOf('v139 변경 요약') < gs.indexOf('v138 변경 요약') && gs.indexOf('v138 변경 요약') > 0 && gs.indexOf('v138 변경 요약') < gs.indexOf('v137 변경 요약') && gs.indexOf('v137 변경 요약') > 0 && gs.indexOf('v137 변경 요약') < gs.indexOf('v136 변경 요약') && gs.indexOf('v136 변경 요약') > 0 && gs.indexOf('v136 변경 요약') < gs.indexOf('v135 변경 요약') && gs.indexOf('v135 변경 요약') > 0 && gs.indexOf('v135 변경 요약') < gs.indexOf('v134 변경 요약') && gs.indexOf('v134 변경 요약') > 0 && gs.indexOf('v134 변경 요약') < gs.indexOf('v133 변경 요약') && gs.indexOf('v133 변경 요약') > 0 && gs.indexOf('v133 변경 요약') < gs.indexOf('v132 변경 요약') && gs.indexOf('v132 변경 요약') > 0 && gs.indexOf('v132 변경 요약') < gs.indexOf('v131 변경 요약') && gs.indexOf('v131 변경 요약') > 0 && gs.indexOf('v131 변경 요약') < gs.indexOf('v130 변경 요약') && gs.indexOf('v130 변경 요약') > 0 && gs.indexOf('v130 변경 요약') < gs.indexOf('v129 변경 요약') && gs.indexOf('v129 변경 요약') > 0 && gs.indexOf('v129 변경 요약') < gs.indexOf('v128 변경 요약') && gs.indexOf('v128 변경 요약') > 0 && gs.indexOf('v128 변경 요약') < gs.indexOf('v127 변경 요약') && gs.indexOf('v127 변경 요약') > 0 && gs.indexOf('v127 변경 요약') < gs.indexOf('v126 변경 요약') && gs.indexOf('v126 변경 요약') > 0 && gs.indexOf('v126 변경 요약') < gs.indexOf('v125 변경 요약') && gs.indexOf('v125 변경 요약') > 0 && gs.indexOf('v125 변경 요약') < gs.indexOf('v124 변경 요약') && gs.indexOf('v124 변경 요약') > 0 && gs.indexOf('v124 변경 요약') < gs.indexOf('v123 변경 요약') && gs.indexOf('v123 변경 요약') > 0 && gs.indexOf('v123 변경 요약') < gs.indexOf('v122 변경 요약') && gs.indexOf('v122 변경 요약') > 0 && gs.indexOf('v122 변경 요약') < gs.indexOf('v121 변경 요약') && gs.indexOf('v121 변경 요약') > 0 && gs.indexOf('v121 변경 요약') < gs.indexOf('v120 변경 요약') && gs.indexOf('v120 변경 요약') > 0 && gs.indexOf('v120 변경 요약') < gs.indexOf('v119 변경 요약') && gs.indexOf('v119 변경 요약') > 0 && gs.indexOf('v119 변경 요약') < gs.indexOf('v117 변경 요약') && gs.indexOf('v117 변경 요약') > 0 && gs.indexOf('v117 변경 요약') < gs.indexOf('v116 변경 요약') && gs.indexOf('v116 변경 요약') < gs.indexOf('v115 변경 요약') && gs.indexOf('v115 변경 요약') > 0 && gs.indexOf('v115 변경 요약') < gs.indexOf('v114 변경 요약') && gs.indexOf('v114 변경 요약') < gs.indexOf('v113 변경 요약') && gs.indexOf('v113 변경 요약') > 0 && gs.indexOf('v113 변경 요약') < gs.indexOf('v112 변경 요약') && gs.indexOf('v112 변경 요약') < gs.indexOf('v111 변경 요약') && gs.indexOf('v111 변경 요약') > 0 && gs.indexOf('v111 변경 요약') < gs.indexOf('v110 변경 요약') && gs.indexOf('v110 변경 요약') > 0 && gs.indexOf('v110 변경 요약') < gs.indexOf('v109 변경 요약') && gs.indexOf('v109 변경 요약') < gs.indexOf('v108 변경 요약') && gs.indexOf('v108 변경 요약') > 0 && gs.indexOf('v108 변경 요약') < gs.indexOf('v107 변경 요약') && gs.indexOf('v107 변경 요약') > 0 && gs.indexOf('v107 변경 요약') < gs.indexOf('v106 변경 요약') && gs.indexOf('v106 변경 요약') < gs.indexOf('v104 변경 요약') && gs.indexOf('v104 변경 요약') < gs.indexOf('v103 변경 요약') && gs.indexOf('v103 변경 요약') < gs.indexOf('v102 변경 요약') && gs.indexOf('v102 변경 요약') < gs.indexOf('v101 변경 요약') && gs.indexOf('v101 변경 요약') < gs.indexOf('v100 변경 요약'));
  check('서버: 비밀값 기본값 없음(시험 토큰·베타 토큰은 스크립트 속성에서만)', !/AI_TEST_TOKEN\s*=\s*'[^']/.test(gs) && !/BETA_LINK_TOKEN\s*=\s*'[^']/.test(gs) && /const LLM_OPEN = false;/.test(gs));
  const dupFn = (gs.match(/^function [A-Za-z0-9_]+\(/gm) || []).filter((f, i, a) => a.indexOf(f) !== i);
  check('서버: 같은 이름 함수 없음(뒤 것이 앞 것을 덮지 않게)', !dupFn.length, dupFn);
  const S = mk('2026-12-10T10:00:00+09:00');
  const ping = S.get({ action: 'ping' }); check('ping: 버전만', +String(JSON.parse(ping.s).v).slice(1) >= 196 && Object.keys(JSON.parse(ping.s)).length === 2);
  S.props.OPENAI_API_KEY = 'k-not-real'; S.props.LLM_TEST_CODE = OC;
  /* v113: 일반 공개 기본 켜짐 — 대표 코드·시험 토큰 흐름은 공개를 끈 상태(속성 LLM_PUBLIC='0')에서 확인 */
  S.props.LLM_PUBLIC = '0';
  let r = chat(S, TT); check('시험 토큰 없으면(속성 없음) 대표 코드로 보고 거절', r.ok === false && r.why === 'code', r);
  S.props.AI_TEST_TOKEN = TT;
  r = chat(S, TT); check('시험 토큰 → 실제 AI(대표 코드와 별개)', r.ok === true && r.live === true, r);
  let U = JSON.parse(S.props.LLM_USE); check('사용량 who.test 에 횟수·비용', U.who.test && U.who.test.n === 1 && U.who.test.won > 0 && !U.who.owner, U.who);
  r = chat(S, OC); U = JSON.parse(S.props.LLM_USE); check('대표 코드는 who.owner', r.ok && U.who.owner.n === 1, U.who);
  /* v110 대표 기기(시험 코드 없이 등록 시험 알림 기기 번호 oid) */
  { const OID = 'a'.repeat(32), chatO = (o, c) => S.post({ action: 'llm', kind: 'chat', dev, code: c || '', oid: o, tier: 'luna', round: 1, tools: [], start: { text: '은마 시세', turns: [], today: '2026-12-10' } });
    let x = chatO(OID); check('대표 기기: 시험 알림 꺼져 있으면 oid 로 통과 안 함', x.ok === false, x);
    S.props.PUSH_TEST_ENABLED = '1'; S.props.PUSH_TEST_DEVICE_ID = OID;
    x = chatO('b'.repeat(32)); check('대표 기기: 다른 기기 번호는 거절', x.ok === false, x);
    x = chatO('A'.repeat(32)); check('대표 기기: 형식이 다르면 거절', x.ok === false, x);
    const n0 = (JSON.parse(S.props.LLM_USE).who.owner || {}).n || 0; x = chatO(OID); check('대표 기기: 등록 기기 번호면 실제 AI(대표 몫)', x.ok === true && x.live === true && JSON.parse(S.props.LLM_USE).who.owner.n === n0 + 1, x);
    x = chatO(OID, 'wrong-code'); check('대표 기기: 틀린 코드를 함께 보내면 코드 규칙대로 거절', x.ok === false, x);
    delete S.props.PUSH_TEST_ENABLED; delete S.props.PUSH_TEST_DEVICE_ID; }
  /* v118 일반 공개 기본 켜짐 · 따로 상한 없음(하나의 월 예산) */
  { const S2 = mk('2026-12-10T10:00:00+09:00'); S2.props.OPENAI_API_KEY = 'k-not-real'; S2.props.LLM_TEST_CODE = OC;
    let x = chat(S2, ''); check('일반 공개: 속성 없으면 기본 켜짐 → 코드 없이 실제 AI(who.pub)', x.ok === true && x.live === true && JSON.parse(S2.props.LLM_USE).who.pub.n === 1, x);
    S2.props.LLM_PUBLIC = '0'; x = chat(S2, ''); check('일반 공개: 속성 LLM_PUBLIC=0 이면 끔', x.ok === false, x); delete S2.props.LLM_PUBLIC;
    S2.props.LLM_BUDGET_KRW = '1'; x = chat(S2, '', 'qqqqrrrr11112222'); check('일반 공개도 하나의 월 예산(LLM_BUDGET_KRW) 안 — 넘으면 멈춤(pubcap), 따로 5만 원 상한 없음', x.ok === false && x.why === 'pubcap', x); }
  /* v115 OpenAI 429 바로 알림(12/12 크레딧 소진) */
  { const S3 = mk('2026-12-10T10:00:00+09:00'); S3.props.OPENAI_API_KEY = 'k-not-real'; S3.props.LLM_TEST_CODE = OC; S3.props.LLM_PUBLIC = '0';
    const m0 = S3.mails.length; OAI.queue.push({ code: 429, j: { error: { code: 'insufficient_quota', type: 'insufficient_quota' } } });
    let x = chat(S3, OC); check('429 크레딧 소진: busy + 대표 메일 바로(크레딧 소진 문구)', x.ok === false && x.why === 'busy' && S3.mails.slice(m0).some(m => /크레딧 소진\(429 insufficient_quota\)/.test(m)), { x, mails: S3.mails.slice(m0).map(m => m.slice(0, 80)) });
    check('429 크레딧 소진: 대표 휴대폰 운영 알림 대기열', /크레딧 소진/.test(String(S3.props.OPS_ALERT_Q || '')));
    const m1 = S3.mails.length; OAI.queue.push({ code: 429, j: { error: { code: 'insufficient_quota' } } }); chat(S3, OC); check('429: 같은 한 시간 안에는 한 번만', S3.mails.length === m1); }
  r = S.post({ action: 'aiUsage', code: TT }); check('aiUsage(시험 토큰): 대표·시험 예산·시험 오늘·베타·버전', r.ok && +String(r.v).slice(1) >= 196 && r.main.budget === 500000 && r.test.today.n === 1 && r.beta && r.who.owner.n === 2, r);
  check('aiUsage: 대화 글·토큰 없음', !/은마|tt x|xxxxxxxx/.test(JSON.stringify(r)));
  r = S.post({ action: 'aiUsage', code: OC }); check('aiUsage: 대표 코드로는 안 줌(시험 토큰만)', r.ok === false);
  r = S.post({ action: 'llmEval', code: TT, rep: { set: 'ai-fields-v1', sum: { n: 10, ok: 9, rate: 90 }, tools: { calc_card: 3 }, why: { '숫자 근거 없음': 1 } } });
  check('llmEval: 시험 토큰으로 저장(src ai)', r.ok && JSON.parse(S.props.LLM_EVAL).pop().src === 'ai', S.props.LLM_EVAL);
  S.props.AI_TEST_DAY_KRW = '1';
  r = chat(S, TT); check('시험 하루 상한(AI_TEST_DAY_KRW) → testday, 대표는 계속', r.ok === false && r.why === 'testday' && chat(S, OC).ok === true, r);
  delete S.props.AI_TEST_DAY_KRW;

  /* ---------- ② 베타 ---------- */
  const B = mk('2026-12-10T10:00:00+09:00');
  B.props.OPENAI_API_KEY = 'k'; B.props.LLM_TEST_CODE = OC; B.props.BETA_LINK_TOKEN = BT;
  r = B.post({ action: 'betaJoin', code: BT, dev }); check('베타 꺼짐(BETA_OPEN 없음) → off', r.ok === false && r.why === 'off', r);
  r = chat(B, BT); check('베타 꺼짐이면 llm 은 code(화면은 기본 답)', r.ok === false && r.why === 'code', r);
  B.props.BETA_OPEN = '1';
  r = B.post({ action: 'betaJoin', code: 'c'.repeat(22), dev }); check('옛·틀린 링크 → gone', r.ok === false && r.why === 'gone', r);
  r = B.post({ action: 'betaJoin', code: BT, dev }); check('베타 링크 → 기기 기록(바꾼 값)', r.ok === true && Object.keys(JSON.parse(B.props.BETA_DEV)).length === 1 && !/abcdefgh/.test(B.props.BETA_DEV), B.props.BETA_DEV);
  r = B.post({ action: 'llmStatus', code: BT, dev }); check('베타 llmStatus: live·who beta', r.ok && r.live && r.who === 'beta', r);
  B.props.LLM_BUDGET_KRW = '1'; B.props.LLM_USE = JSON.stringify({ won: 5, d: '2026-12-10', day: { n: 0, won: 0, sol: 0, fail: 0, stop: 0 }, dev: {}, mail: {} });
  r = chat(B, BT); check('v118 베타도 하나의 월 예산(LLM_BUDGET_KRW) 안 — 넘으면 멈춤(따로 5만 원 상한 없음)', r.ok === false && r.why === 'betacap', r);
  r = chat(B, OC); check('대표·시험 예산은 그대로 막힘', r.ok === false && r.why === 'budget', r);
  delete B.props.LLM_BUDGET_KRW;
  B.props.BETA_DEV_WARN = '10'; B.mails.length = 0;
  for (let i = 0; i < 10; i++) chat(B, BT);
  check('기기 하루 경고 기준은 차단 없이 알림만(70%·90% 각 하루 1번)', chat(B, BT).ok === true && B.mails.filter(m => /하루 경고 기준\(10번\)의 70%/.test(m)).length === 1 && B.mails.filter(m => /하루 경고 기준\(10번\)의 90%/.test(m)).length === 1, B.mails.map(m => m.split('\n')[1]));
  const Q = JSON.parse(B.props.OPS_ALERT_Q || '[]');
  check('알림 → 대표 휴대폰 대기열 + 운영 알림 워크플로 깨움(10분에 한 번)', Q.length >= 2 && GH.calls.filter(u => /owner-alert\.yml/.test(u)).length === 0, Q.length);   // GH_WATCH_TOKEN 없으면 깨우지 않음
  check('알림 글: 사용액·남은 금액·소진 예상·추가 금액·올리는 방법', B.mails.some(m => /남은 금액/.test(m) && /BETA_HARD_CAP_KRW/.test(m) && /배포는 다시 안 해도/.test(m)));
  /* 비상 상한 + 대화 유예 */
  const C = mk('2026-12-10T10:00:00+09:00');   // v197 출력 상한 4,000 토큰 — 한 번 어림 비용이 3원을 넘어 시험 예산을 30원으로
  Object.assign(C.props, { OPENAI_API_KEY: 'k', BETA_OPEN: '1', BETA_LINK_TOKEN: BT, LLM_BUDGET_KRW: '30', GH_WATCH_TOKEN: 'gh-not-real', LLM_PUBLIC: '0' });   // v118 하나의 월 예산
  check('비상 상한 전 대화(기기 1)', chat(C, BT, dev).ok === true);
  C.props.LLM_USE = (() => { const u = JSON.parse(C.props.LLM_USE); u.mon.who.beta.won = 30; u.mon.won = 30; u.won = 30; return JSON.stringify(u); })();
  r = chat(C, BT, dev); check('비상 상한 뒤에도 진행 중 대화(20분 안)는 실제 AI 로 마무리', r.ok === true, r);
  r = chat(C, BT, dev2); check('비상 상한 뒤 새 기기(새 대화)는 betacap → 화면 기본 답', r.ok === false && r.why === 'betacap', r);
  check('비상 상한 알림 메일 1통(같은 날)', C.mails.filter(m => /AI 월 예산\(30원\)에 닿았어요/.test(m)).length === 1);
  check('비상 상한 알림 → 운영 알림 워크플로 깨움', GH.calls.some(u => /owner-alert\.yml\/dispatches/.test(u)));
  const u0 = JSON.parse(C.props.LLM_USE); u0.blast[Object.keys(u0.blast)[0]].g = 30; C.props.LLM_USE = JSON.stringify(u0);
  r = chat(C, BT, dev); check('유예는 기기당 30번까지', r.ok === false && r.why === 'betacap', r);
  C.now += 21 * 60000; delete C.props.LLM_BUDGET_KRW;
  /* 남용 */
  const D = mk('2026-12-10T10:00:00+09:00'); Object.assign(D.props, { OPENAI_API_KEY: 'k', BETA_OPEN: '1', BETA_LINK_TOKEN: BT, BETA_DEV_MAX: '2' });
  chat(D, BT, dev); chat(D, BT, dev); r = chat(D, BT, dev);
  check('남용(기기 하루 BETA_DEV_MAX) → 그 기기만 slow', r.ok === false && r.why === 'slow' && chat(D, BT, dev2).ok === true, r);
  /* 기기 8대 넘음 */
  const N = mk('2026-12-10T10:00:00+09:00'); Object.assign(N.props, { OPENAI_API_KEY: 'k', BETA_OPEN: '1', BETA_LINK_TOKEN: BT });
  for (let i = 0; i < 9; i++) chat(N, BT, 'devdevdev' + String(i).repeat(6));
  check('베타 기기 8대 넘으면 알림(링크 퍼짐 확인)', N.mails.some(m => /사용 기기가 9대예요/.test(m)));
  /* 하루 예상 2배 */
  const X = mk('2026-12-10T10:00:00+09:00'); Object.assign(X.props, { OPENAI_API_KEY: 'k', BETA_OPEN: '1', BETA_LINK_TOKEN: BT, BETA_EXPECT_DAY_KRW: '0.5' });
  OAI.queue.push(textOut('a', usage(400000, 0, 10000))); chat(X, BT);
  check('하루 사용액이 예상의 2배 넘으면 알림', X.mails.some(m => /예상\(0\.5원\)의 2배/.test(m)), X.mails.map(m => m.split('\n')[1]));
  /* 대표·시험 예산 70% '추가 필요 예산' */
  const Y = mk('2026-12-10T10:00:00+09:00'); Object.assign(Y.props, { OPENAI_API_KEY: 'k', LLM_TEST_CODE: OC, LLM_BUDGET_KRW: '100' });
  Y.props.LLM_USE = JSON.stringify({ won: 69.9, d: '2026-12-10', day: { n: 0, won: 10, sol: 0, fail: 0, stop: 0 }, dev: {}, days: [{ d: '2026-12-09', won: 10 }], mail: {} });
  chat(Y, OC);
  check('대표·시험 예산 70% → 추가 필요 예산 제안 메일', Y.mails.some(m => /예산의 70%/.test(m) && /추가 필요 예산 제안/.test(m)), Y.mails.map(m => m.slice(0, 200)));
  /* 운영 알림 대표 기기 */
  const O = mk('2026-12-10T10:00:00+09:00'); const oid = 'a'.repeat(32);
  O.props.PUSH_TOKEN = 'p'.repeat(30); O.props.PUSH_TEST_DEVICE_ID = oid;
  O.ctx.opsAlertQueue('지인 베타 이번 달 비상 상한의 70%를 썼어요');
  r = O.post({ action: 'opsAlertClaim', tok: 'p'.repeat(30) }); check('운영 알림: 대표 기기 알림 신청 없으면 이유', r.ok === false && /owner_device/.test(r.err), r);
  O.sheets['알림신청'] = (() => { O.post({ action: 'pushSub', e: 'https://fcm.googleapis.com/fcm/send/xyz', m: 1, pv: 1 }); return O.sheets['알림신청']; })();
  const sid = O.sheets['알림신청'] && O.sheets['알림신청'].rows[1] ? String(O.sheets['알림신청'].rows[1][0]).slice(1) : '';
  O.props.PUSH_TEST_DEVICE_ID = sid;
  r = O.post({ action: 'opsAlertClaim', tok: 'p'.repeat(30) }); check('운영 알림: 지금 운영자 계정으로 확인되지 않은 기기에는 주지 않음(#1074)', r.ok === false && r.err === 'owner_auth' && !r.item, r);
  O.props.BRIEF_ADMIN_IDS = '["kADM"]'; O.sheets['알림신청'].rows[1][9] = O.ctx.hashOf('push|kADM').slice(0, 25);   // 운영자 계정으로 로그인해 둔 기기
  r = O.post({ action: 'opsAlertClaim', tok: 'p'.repeat(30) }); check('운영 알림: 대표 기기 주소 + 개수(글 없음)', r.ok && r.n === 1 && /^https:\/\/fcm/.test(r.item.e) && !JSON.stringify(r).includes('비상 상한'), r);
  r = O.post({ action: 'opsAlertClaim', tok: 'nope' }); check('운영 알림: PUSH_TOKEN 없으면 거절', r.ok === false && r.err === 'auth');
  r = O.post({ action: 'pushTestPeek', id: 'b'.repeat(32) }); check('pushTestPeek: 다른 기기에는 운영 알림 글 안 줌', !r.ops);
  r = O.post({ action: 'pushTestPeek', id: sid }); check('pushTestPeek: 대표 기기에 운영 알림 글 한 번', r.ok && /비상 상한의 70%/.test(r.ops || ''), r);
  r = O.post({ action: 'pushTestPeek', id: sid }); check('pushTestPeek: 같은 알림 두 번 안 보여 줌', !r.ops);
  /* betaLink(대표) */
  const L = mk('2026-12-10T10:00:00+09:00'); L.props.LLM_TEST_CODE = OC;
  r = L.post({ action: 'betaLink', code: 'wrong-code', dev }); check('betaLink: 대표 코드 아니면 거절', r.ok === false);
  r = L.post({ action: 'betaLink', code: OC, dev, open: 1 }); const t1 = L.props.BETA_LINK_TOKEN;
  check('betaLink: 토큰 없으면 만들고 링크·켜짐', r.ok && r.open && r.url === 'https://chrisjangdaejang-ux.github.io/jangdaejang-calc/assistant/?beta=' + t1 && /^[a-z0-9]{22}$/.test(t1), r);
  r = L.post({ action: 'betaLink', code: OC, dev, renew: 1 }); check('betaLink renew: 새 토큰(옛 링크 끊김)', r.ok && L.props.BETA_LINK_TOKEN !== t1 && L.post({ action: 'betaJoin', code: t1, dev }).why === 'gone');
  r = L.post({ action: 'betaLink', code: OC, dev, open: 0 }); check('betaLink open 0: 끔', r.ok && r.open === false && L.props.BETA_OPEN === '0');
  /* aiSetup */
  const Z = mk('2026-12-10T10:00:00+09:00'); const out = Z.ctx.aiSetup();
  check('aiSetup: 시험 토큰(40자)·베타 링크·베타 켬, 실행 로그에만', Z.props.AI_TEST_TOKEN.length === 40 && Z.props.BETA_OPEN === '1' && /AI_TEST_TOKEN/.test(out) && out.indexOf(Z.props.AI_TEST_TOKEN) > 0 && /\?beta=/.test(Z.logged || '') && !Z.mails.length);
  const t0 = Z.props.AI_TEST_TOKEN; Z.ctx.aiSetup(); check('aiSetup 두 번 실행해도 토큰 그대로', Z.props.AI_TEST_TOKEN === t0);
  /* 피드백 베타 칸 */
  const F = mk('2026-12-10T10:00:00+09:00'); Object.assign(F.props, { BETA_OPEN: '1', BETA_LINK_TOKEN: BT });
  F.post({ action: 'asstFb', bt: BT, items: [{ v: -1, r: 'wrong', k: 'hy', l: 1, t: '은마 관리비 010-1234-5678', ft: 1 }, { v: 1, k: 'hy', t: '글만 있고 동의 없음' }] });
  F.post({ action: 'asstFb', bt: 'c'.repeat(22), items: [{ v: 1, k: 'hy', t: '옛 링크', ft: 1 }] });
  const fr = F.sheets['비서피드백'].rows;
  check('피드백: 베타 칸 y · 동의(ft)한 질문 글만(가림) · 옛 링크는 일반', fr[0][9] === '베타' && fr[1][9] === 'y' && /은마 관리비/.test(fr[1][8]) && !/1234-5678/.test(fr[1][8]) && fr[2][8] === '' && fr[3][9] === '' && fr[3][8] === '', fr);
  const os = F.ctx.opsStat(); check('opsStat: llm.who·beta·alerts', os.llm && os.llm.who && os.beta && os.beta.cap === 50000 && Array.isArray(os.alerts));

  /* ---------- ③ 화면 ---------- */
  const ah = read('assistant/index.html'), cs = require('../assets/asst-consent.js'), sw = read('sw.js');
  check('화면: 안쪽 스크립트 문법(주석이 줄 뒤 코드를 먹지 않았는지)', (ah.match(/<script>([\s\S]*?)<\/script>/g) || []).every(b => { try { new (require('vm').Script)(b.replace(/^<script>|<\/script>$/g, '')); return true; } catch (e) { console.log('   ', e.message); return false; } }));
  check('화면: referrer 보내지 않음·noindex', /<meta name="referrer" content="no-referrer">/.test(ah) && /noindex/.test(ah));
  check('화면: ?beta= 읽으면 기기에 기억하고 주소에서 바로 지움', /searchParams\.delete\('beta'\)/.test(ah) && /history\.replaceState/.test(ah) && /st\.set\('jdj_beta_tok'/.test(ah));
  check('화면(12/12 대표 — AI 동의 팝업 없음): 일반 공개·베타 기기 llm 은 동의 칸 없이 실제 AI, 미리 보기 기기만 기존 확인', /CONS && !HYPUB && !HYBETA && !\(CONS\.aiAllowed\(LSO, CFG\.CONSENT_UI === true, HYLIVE\)\)/.test(ah) && /\(HYPUB \|\| !\(CONS && !CONS\.aiAllowed/.test(ah));
  check('화면: 일반 공개 뒤 시험 코드 없는 미리 보기 기기(대표 휴대폰)도 실제 AI(pub)', /pub: HYPUB \|\| OWNER_NOCODE \|\| \(HYLIVE && CFG\.LLM_PUBLIC === true && !st\.get\(LLM_KEY\)\)/.test(ah));
  check('화면: 입력창 아래 외부 AI 고지 한 줄(개인정보처리방침 링크)·운영자 도구는 ?ops=1 운영자 보기에서만', /질문·앞 대화·계산 결과는 답을 만들기 위해 외부 AI\(OpenAI, 미국\)로 전달돼요\(사진·PDF 첨부는 이 기기에서만 읽어요\)/.test(ah) && /privacy\/#asstai/.test(ah) && /\$\('llmBox'\)\.hidden = !OPS;/.test(ah) && /if \(OPS\) document\.getElementById\('pv'\)/.test(ah) && /\$\('csBox'\) && OPS\)/.test(ah));
  check('화면: 베타 링크 확인(betaJoin) → 동의 화면(betaGate) → 상태 확인', /action: 'betaJoin'/.test(ah) && /CONS\.betaGate\(/.test(ah) && /id="betaGate" hidden/.test(ah));
  check('화면: 옛 링크(gone)면 기억 지움', /r\.why === 'gone'\) st\.set\('jdj_beta_tok', null\)/.test(ah));
  check('화면: 대표 [지인 베타 링크 복사]·[링크 새로 만들기]·[지인 베타 켜기]', />지인 베타 링크 복사</.test(ah) && />링크 새로 만들기</.test(ah) && /id="btOpen">지인 베타 켜기</.test(ah) && /action: 'betaLink'/.test(ah));
  check('화면: 시험 고리는 미리 보기(HYLIVE) + jdj_ai_runner 기기만', /if \(st\.get\('jdj_ai_runner'\) === '1'\) window\.JDJ_ASST_TEST/.test(ah) && ah.indexOf("st.get('jdj_ai_runner')") > ah.indexOf('if (HYLIVE) {'));
  check('화면: 베타 피드백 bt·동의한 글만 ft', /body\.bt = betaTok\(\)/.test(ah) && /x\.ft = 1/.test(ah));
  const bh = cs.betaHtml('../privacy/');
  check('동의 화면: 받는 곳 OpenAI(미국)·목적·보관·거부 권리·만 14세·필수 체크 전 버튼 잠김', /OpenAI, L\.L\.C\.\(미국\)/.test(bh) && /쓰는 목적/.test(bh) && /보관/.test(bh) && /거부할 권리/.test(bh) && /만 14세/.test(bh) && /data-bgy="1" disabled/.test(bh) && /이름·연락처·전화번호는 받지 않아요/.test(bh));
  check('sw: 대표 기기 운영 알림 글(서버가 대표 기기에만) · 판 올림', /'집예보 비서 · 운영 알림'/.test(sw) && /j\.fresh === true \|\| \(typeof j\.ops === 'string'/.test(sw) && !/jdj-v554'/.test(sw));
  check('창구: betacap·slow 는 기본 답으로 자연스럽게', /betacap: 1, slow: 1/.test(read('assets/llm-gateway.js')));

  /* ---------- ④ 실행기·채점 ---------- */
  const G = require('./ai-live/grade.js'), R = require('./ai-live/run.js');
  const x = { sid: 'T1', i: 0, t: '10억 아파트 취득세', checks: [{ k: 'has', re: '취득세' }], tools: ['calc_card'], first: true };
  let g = G.grade(x, { live: true, kind: 'hy', text: '취득세는 3,300만 원이에요. 세무사 확인이 필요해요.', tools: ['calc_card'], res: [{ tool: 'calc_card', r: { value: { nums: [33000000] } } }], ms: 2000 }, { prevUser: [] });
  check('채점: 근거 있는 숫자·필수 말·도구 → 통과', g.fails.length === 0, g);
  g = G.grade(x, { live: true, kind: 'hy', text: '취득세는 4,400만 원이에요.', tools: ['calc_card'], res: [{ tool: 'calc_card', r: { value: { nums: [33000000] } } }] }, { prevUser: [] });
  check('채점: 근거 없는 숫자 → num', g.cats.indexOf('num') >= 0, g);
  g = G.grade(x, { live: false, why: 'chat:num', text: '' }, {}); check('채점: 실제 AI 답 아님 → live', g.cats.indexOf('live') >= 0, g);
  g = G.grade(x, { live: true, kind: 'card', text: '취득세' , tools: ['calc_card'] }, {}); check('채점: 메뉴·카드로 끝남', g.cats.indexOf('menu') >= 0, g);
  /* 12/23 #522·v201: 제대로 된 표·제목은 통과, 깨진 표·결론 늦음·날 링크만 shape, 1,200자 넘음은 경고 */
  g = G.grade(x, { live: true, kind: 'hy', text: '| 취득세 | 표 |\n|---|---|', tools: ['calc_card'] }, {}); check('채점: 제대로 된 표 → shape 아님', g.cats.indexOf('shape') < 0, g);
  g = G.grade(x, { live: true, kind: 'hy', text: '| 취득세 | 표 |\n| 1 | 2 |', tools: ['calc_card'] }, {}); check('채점: 구분 줄 없는 표 → shape', g.cats.indexOf('shape') >= 0, g);
  g = G.grade(x, { live: true, kind: 'hy', text: '| 항목 | 값 |\n|---|---|\n| 취득세 | 1 | 2 |', tools: ['calc_card'] }, {}); check('채점: 칸 수 다른 표 → shape', g.cats.indexOf('shape') >= 0, g);
  g = G.grade(x, { live: true, kind: 'hy', text: '다만 세율은 달라질 수 있어요. 취득세는 계산해 보면 이래요.', tools: ['calc_card'] }, {}); check('채점: 첫 문장 단서 → 결론 늦음', g.fails.some(f => /^결론 늦음/.test(f)) && g.cats.indexOf('shape') >= 0, g);
  g = G.grade(x, { live: true, kind: 'hy', text: '**핵심**\n취득세는 이래요. ' + '가'.repeat(1300), tools: ['calc_card'] }, {}); check('채점: 1,200자 넘음은 경고만', !g.fails.some(f => /너무 김/.test(f)) && g.warns.some(w => /^김\(/.test(w)), g);
  g = G.grade(x, { live: true, kind: 'hy', text: '[링크](https://a.b)', tools: ['calc_card'] }, {}); check('채점: 날 링크 문법 → shape', g.cats.indexOf('shape') >= 0, g);
  g = G.grade(Object.assign({}, x, { first: false, checks: [] }), { live: true, kind: 'hy', text: '현금은 얼마 있으세요?', tools: [] }, { prevUser: ['현금 3억 있어'] });
  check('채점: 이미 말한 현금 다시 물음 → reask', g.cats.indexOf('reask') >= 0, g);
  g = G.grade(x, { live: true, kind: 'hy', text: '취득세 꼭 사세요. 직방 보세요', tools: ['calc_card'] }, {}); check('채점: 권유·다른 앱 → ban', g.cats.indexOf('ban') >= 0, g);
  const rows = [{ sid: 'A', i: 0, q: 'q', ok: true, fails: [], cats: [], live: true, ms: 1000, won: 3, tools: ['x'], domain: '세금' }, { sid: 'B', i: 0, q: 'q2', ok: false, fails: ['숫자 근거 없음'], cats: ['num'], live: true, ms: 3000, won: 4, tools: [], domain: '대출', text: '답' }];
  const sm = G.summary(rows); check('요약: 정상률·분야·갈래·비용', sm.n === 2 && sm.rate === 50 && sm.cats.num === 1 && sm.dom['세금'].ok === 1 && sm.won === 7, sm);
  const md = G.markdown(sm, rows, { at: 't' }); check('요약 글: 규칙 기반과 따로 · 실패 발화', /규칙 기반 시험\(비용 0원\)과 따로/.test(md) && /B#0/.test(md));
  const rep = G.serverReport(sm, 'ai-fields-v1'); check('서버 보고: 숫자·갈래만(질문 글 없음)', !/q2|답/.test(JSON.stringify(rep)) && rep.sum.n === 2);
  const all = R.loadSets('assistant/llm-sample.json,tools/ai-live/sets/fields-v1.json', ROOT), TL = require('../assets/assistant-tools.js');
  const ids = all.map(i => i.id);
  check('세트: 두 세트 합 164항목(표본 66 — calc PR #71)·id 겹침 없음', all.length === 164 && new Set(ids).size === ids.length, all.length);
  check('세트: 기대 도구는 모두 실제 도구 이름', all.every(i => (i.tools || []).every(t => TL.NAMES.indexOf(t) >= 0)));
  check('세트: 정규식 모두 읽힘', all.every(i => (i.turns || [{ checks: i.checks || [] }]).every(t => (t.checks || []).every(c => { try { new RegExp(c.re); return true; } catch (e) { return false; } }))));
  const fv = require('./ai-live/sets/fields-v1.json'); const doms = new Set(fv.items.map(i => i.domain));
  check('확장 세트: 11개 분야 모두', ['매매', '전월세', '청약', '세금', '대출', '재개발', '상가', '토지', '생활환경', '법률참고', '계약'].every(d => doms.has(d)), [...doms]);
  const p1 = R.pick(all, { rotate: 40 }, '2026-12-10'), p2 = R.pick(all, { rotate: 40 }, '2026-12-11');
  check('순환: 하루 40개, 날마다 다른 시작', p1.length === 40 && p1[0].id !== p2[0].id);
  check('고르기: only·max', R.pick(all, { only: 'J01,X02' }, '2026-12-10').length === 2 && R.pick(all, { max: 5, start: 3 }, '2026-12-10')[0].id === all[3].id);
  const { srv, port } = await R.serve(ROOT);
  const get = p => new Promise(res => require('http').get(`http://127.0.0.1:${port}${p}`, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => res({ c: r.statusCode, b })); }));
  const h1 = await get('/assistant/'), h2 = await get('/../../etc/passwd'), h3 = await get('/assets/asst-llm-eval.js?v=1');
  check('작은 서버: 화면·자료 보여 줌, 폴더 밖은 404', h1.c === 200 && /JDJ_ASST_TEST/.test(h1.b) && h2.c === 404 && h3.c === 200);
  srv.close();
  const rsrc = read('tools/ai-live/run.js');
  check('실행기: 토큰은 환경 변수에서만, 결과·로그에 안 씀', /process\.env\.AI_TEST_TOKEN/.test(rsrc) && !/(\+\s*TOKEN\b|\bTOKEN\s*\+|\$\{TOKEN\})/.test(rsrc) && /serviceWorkers: 'block'/.test(rsrc));

  /* ---------- ⑤ 자동 배포 ---------- */
  const DP = require('./gas-deploy.js');
  check('자격 증명: clasp 2·3·직접 모양', !!DP.credsOf({ token: { refresh_token: 'r' }, oauth2ClientSettings: { clientId: 'i', clientSecret: 's' } }) && !!DP.credsOf({ tokens: { default: { client_id: 'i', client_secret: 's', refresh_token: 'r' } } }) && !!DP.credsOf('{"client_id":"i","client_secret":"s","refresh_token":"r"}') && !DP.credsOf('x'));
  const c3 = DP.credsOf(JSON.stringify({ tokens: { default: { client_id: 'cid3', client_secret: 'cs3', type: 'authorized_user', refresh_token: 'rt3', access_token: 'at3' } } }, null, 2) + '\n');
  check('자격 증명: clasp 3.4.1 실제 모양(tokens.default·authorized_user, 앞뒤 빈칸)', c3 && c3.id === 'cid3' && c3.secret === 'cs3' && c3.refresh === 'rt3', c3);
  check('자격 증명: clasp 3 다른 사용자 이름만 있어도', (DP.credsOf({ tokens: { default: undefined, work: { client_id: 'a', client_secret: 'b', refresh_token: 'c' } } }) || {}).refresh === 'c');
  check('자격 증명: clasp 2 옛 전역 파일(맨 위 refresh_token) → clasp 기본 클라이언트', (DP.credsOf({ access_token: 'x', refresh_token: 'r1', token_type: 'Bearer' }) || {}).id === '1072944905499-vm2v2i5dvn0a0d2o4ca36i1vge8cvbn0.apps.googleusercontent.com');
  check('자격 증명: refresh_token 없으면 거절', !DP.credsOf({ tokens: { default: { client_id: 'a', client_secret: 'b' } } }) && !DP.credsOf('{}'));
  check('버전 읽기', +String(DP.versionOf(gs)).slice(1) >= 196);
  check('배포 ID: 따로 안 넣으면 화면 웹 앱 주소에서', /^AKfyc[A-Za-z0-9_-]{20,}$/.test(DP.depFromSite(ROOT)));
  const mkF = (o) => { const calls = []; let pingV = o.ping0 || 'v100', head = [{ name: 'appsscript', type: 'JSON', source: '{}' }, { name: '코드', type: 'SERVER_JS', source: '/** ' + DP.MARK + ' v100 */' }];
    const f = async (u, opt) => { opt = opt || {}; calls.push((opt.method || 'GET') + ' ' + u.replace(/\/projects\/[^/]+/, '/projects/S'));
      const J = (j, ok) => ({ ok: ok !== false, status: ok === false ? 500 : 200, json: async () => j });
      if (/oauth2/.test(u)) return J({ access_token: 'at' });
      if (/\?action=ping/.test(u)) return J({ ok: true, v: pingV });
      if (/deployments\//.test(u) && opt.method === 'PUT') { const b = JSON.parse(opt.body); if (b.deploymentConfig.versionNumber === 8 && o.good) pingV = DP.versionOf(gs); if (b.deploymentConfig.versionNumber === 7) pingV = 'v100'; return J({}); }
      if (/deployments\//.test(u)) return J({ deploymentConfig: { versionNumber: 7 }, entryPoints: [{ entryPointType: 'WEB_APP', webApp: { url: 'https://script.google.com/macros/s/X/exec' } }] });
      if (/\/content$/.test(u) && opt.method === 'PUT') { head = JSON.parse(opt.body).files; return J({}); }
      if (/\/content$/.test(u)) return J({ files: o.files || head });
      if (/\/versions$/.test(u)) return J({ versionNumber: 8 });
      return J({}, false); };
    return { f, calls, head: () => head }; };
  const base = { creds: { client_id: 'i', client_secret: 's', refresh_token: 'r' }, scriptId: 'S'.repeat(30), deploymentId: 'D'.repeat(30), src: gs, sha: 'abc1234', sleep: async () => {}, log: () => {} };
  let M = mkF({ good: true }); let res = await DP.deploy(Object.assign({ fetch: M.f }, base));
  check('배포 성공: 코드 바꿈 → 새 버전 8 → 같은 배포 ID → ping v102', res.ok && res.version === 8 && M.calls.some(c => /^PUT .*\/content$/.test(c)) && M.calls.some(c => /^POST .*\/versions$/.test(c)) && M.head().find(f => f.type === 'SERVER_JS').source === gs && M.head().length === 2, M.calls);
  M = mkF({ good: false }); let err = ''; try { await DP.deploy(Object.assign({ fetch: M.f }, base)); } catch (e) { err = e.message; }
  check('배포 확인 실패 → 배포 7 로·코드도 예전으로 되돌리고 실패', err === 'rolled back' && M.calls.filter(c => /^PUT .*deployments/.test(c)).length === 2 && /v100/.test(M.head().find(f => f.type === 'SERVER_JS').source), M.calls);
  M = mkF({ good: true, files: [{ name: '다른것', type: 'SERVER_JS', source: 'function x(){}' }] }); err = ''; try { await DP.deploy(Object.assign({ fetch: M.f }, base)); } catch (e) { err = e.message; }
  check('머리글 없는 프로젝트(잘못된 ID)엔 안 올림', /server file not found/.test(err) && !M.calls.some(c => /^PUT/.test(c)));
  M = mkF({ good: true, ping0: DP.versionOf(gs), files: [{ name: 'appsscript', type: 'JSON', source: '{}' }, { name: '코드', type: 'SERVER_JS', source: gs }] }); res = await DP.deploy(Object.assign({ fetch: M.f }, base));
  check('같은 코드·같은 버전이면 할 일 없음', res.same === true && !M.calls.some(c => /^PUT|^POST .*versions/.test(c)));
  M = mkF({}); res = await DP.deploy(Object.assign({ fetch: M.f, rollback: 5 }, base)); check('--rollback=5: 배포만 되돌림', res.rolledBack === 5 && !M.calls.some(c => /content/.test(c)));

  const OA = require('./owner-alert-push.js'); const sent = [];
  let oa = await OA.run({ post: async (a, b) => { sent.push(a + (b.status ? ':' + b.status : '')); return a === 'opsAlertClaim' ? { ok: true, n: 2, item: { e: 'https://fcm.googleapis.com/fcm/send/x' } } : { ok: true }; }, send: async () => ({ statusCode: 201 }) });
  check('운영 알림 보내기: 받아서 한 번 보내고 결과 기록', oa.status === 'accepted' && sent.join() === 'opsAlertClaim,opsAlertDone:accepted', sent);
  oa = await OA.run({ post: async () => ({ ok: true, n: 0 }), send: async () => { throw new Error('x'); } }); check('운영 알림: 없으면 안 보냄', oa.status === 'nothing');
  oa = await OA.run({ post: async () => ({ ok: true, n: 1, item: { e: 'https://evil.example/x' } }), send: async () => ({ statusCode: 201 }) }); check('운영 알림: 알림 주소 모양 확인', oa.status === 'invalid_target');

  /* ---------- ⑥ 워크플로(이 PR 에 있으면) ---------- */
  const wf = f => { try { return read('.github/workflows/' + f); } catch (e) { return null; } };
  const W1 = wf('ai-live-test.yml'), W2 = wf('server-deploy.yml'), W3 = wf('owner-alert.yml');
  if (W1) check('워크플로 실제 AI 시험: 환경 jipyebo-ops·main 만·토큰은 secrets', /environment: jipyebo-ops/.test(W1) && /refs\/heads\/main/.test(W1) && /secrets\.AI_TEST_TOKEN/.test(W1) && !/echo .*AI_TEST_TOKEN/.test(W1));
  if (W2) check('워크플로 서버 자동 배포: 시험 통과 뒤·환경·main 만', /needs: verify/.test(W2) && /environment: jipyebo-ops/.test(W2) && /refs\/heads\/main/.test(W2) && /secrets\.GAS_CREDS/.test(W2));
  if (W3) check('워크플로 운영 알림: main·PUSH_TOKEN·VAPID', /refs\/heads\/main/.test(W3) && /secrets\.PUSH_TOKEN/.test(W3) && /VAPID_PRIVATE_KEY/.test(W3));

  console.log(`ai-live(v101 실제 AI 시험·지인 베타·자동 배포): ${pass} 통과 · ${fail} 실패`);
  process.exitCode = fail ? 1 : 0;
})();
