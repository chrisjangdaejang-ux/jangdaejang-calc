/* 집예보 AI 상담 서버(Cloudflare Workers) — 공통 정의 만들기.
   원본은 하나뿐: tools/agent-backend.gs(구글 서버). 시스템 지시문(LLM_SYS·규칙 27 등)·모델·단가·도구 이름·예산 규칙(llmReserve·llmAdd·betaReserve…)·
   개인정보 가리기(aiMask)·요청 본문(llmPayload)·응답 읽기(llmRead)를 그 파일에서 글자 그대로 잘라 worker/src/gas.gen.js 로 만들어요.
   → 구글 서버와 새 서버가 같은 정의를 씀(중복 정의 없음). gas.gen.js 는 저장소에 넣지 않음(.gitignore) — 배포·시험 때마다 새로 만듦.
   실행: node worker/build.js  (wrangler 가 배포 전에 자동 실행 — wrangler.toml [build]) */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
const GS = path.join(ROOT, 'tools', 'agent-backend.gs');

/* 구글 서버에서 가져올 이름(순서 = 선언 순서와 상관없음 — 함수 선언은 끌어올려지고, 상수는 아래 순서대로 놓음) */
const CONSTS = ['SITE_NAME', 'WK_STALE_MS', 'WEB_ROOT', 'AI_UNIT', 'LLM_OPEN', 'LLM_URL', 'LLM_MODEL', 'LLM_PRICE', 'LLM_FX0', 'LLM_MAX_OUT', 'LLM_MAX_BODY', 'LLM_TOOL_NAMES', 'LLM_SLOTS',
  'LLM_PUB_SHARE', 'CELEB_PRESS', 'LLM_SYS', 'LLM_V2_STYLE', 'LLM_SYS_V2', 'LLM_SYS_BASE', 'LLM_PLAN_SYS', 'LLM_PLAN_SCHEMA', 'llmFail', 'SERVER_VERSION', 'AI_TEST_DAY0', 'BETA_CAP0', 'AI_WHO', 'WEB_FEE_USD', 'WEB_LIST_SYS', 'WEB_LIST_SCHEMA'];
const FUNCS = ['ymd', 'parseJ', 'safeEq', 'aiMask', 'llmPublic', 'llmProps', 'llmUse', 'llmSave', 'llmWon', 'llmMail', 'llmReserve', 'llmAdd', 'llmBudgetLines',
  'wkUse', 'llmUserMsg', 'llmItems', 'llmFix', 'llmTools', 'llmPayload', 'llmPlanOut', 'llmRead',
  'aiWhoWon', 'aiWhoAdd', 'aiWhoRound', 'aiWhoLine', 'aiAlert', 'betaSeen', 'betaDevCount', 'betaReserve', 'betaAfter', 'betaLines', 'betaStat', 'webListPayload', 'webListRead', 'webTake', 'webFee'];
/* 새 서버가 대신 주는 것(구글 전용 기능): PropertiesService·CacheService·Utilities·MailApp·Session·withLock·hashOf·opsAlertQueue — worker/src/gasenv.js */
const SHIMS = ['PropertiesService', 'CacheService', 'Utilities', 'MailApp', 'Session', 'withLock', 'hashOf', 'opsAlertQueue'];

/** 맨 앞 칸에서 시작하는 선언 하나를 잘라냄: 다음 '맨 앞 칸 선언·주석' 줄 앞까지 */
function cut(lines, startRe, name) {
  const i = lines.findIndex(l => startRe.test(l));
  if (i < 0) throw new Error('구글 서버에서 찾지 못함: ' + name);
  let j = i + 1;
  while (j < lines.length && !/^(function |const |let |var |\/\*|\/\/|async function )/.test(lines[j])) j++;
  let block = lines.slice(i, j).join('\n').replace(/\s+$/, '');
  return block;
}
function generate(src) {
  src = src == null ? fs.readFileSync(GS, 'utf8') : src;
  const lines = src.split('\n'), seen = new Set(), parts = [];
  for (const n of CONSTS) {
    const re = new RegExp('^const (?:[^=]*,\\s*)?' + n + '\\s*=|^const ' + n + '\\s*=');
    const b = cut(lines, re, n);
    if (seen.has(b)) continue;
    seen.add(b); parts.push(b);
  }
  for (const n of FUNCS) {
    const b = cut(lines, new RegExp('^function ' + n + '\\('), n);
    if (seen.has(b)) continue;
    seen.add(b); parts.push(b);
  }
  /* 상수 한 줄에 여러 이름이 있는 줄(예: LLM_FX0 = …, LLM_BUDGET0 = …)은 통째로 들어옴 */
  const sha = crypto.createHash('sha256').update(src).digest('hex');
  const body = parts.join('\n');
  const names = CONSTS.concat(FUNCS).filter((x, i, a) => a.indexOf(x) === i);
  return `/* 자동 생성 파일 — 손으로 고치지 마세요. 원본: tools/agent-backend.gs (SERVER_VERSION 그대로), 만든 도구: worker/build.js
   구글 서버 원본 sha256 ${sha} */
export const GAS_SHA = '${sha}';
export function makeGas(G) {
  'use strict';
  const { ${SHIMS.join(', ')} } = G;
${body}
  return { ${names.join(', ')}, LLM_BUDGET0, LLM_DAY0, LLM_DEV_DAY0, LLM_SOL_SHARE, LLM_ROUNDS, LLM_EFFORT, LLM_MAX_TEXT, LLM_TURNS, LLM_TURN_LEN, LLM_PUB_DEV_DAY0, LLM_PUB_DAY_N0,
    AI_TEST_DEV_DAY0, BETA_DEV_WARN0, BETA_DAY_WARN0, BETA_EXPECT0, BETA_DEV_MAX0, BETA_N_WARN0, BETA_MIN_MAX, BETA_GRACE_MIN, BETA_GRACE_N };
}
`;
}
module.exports = { generate, CONSTS, FUNCS, SHIMS };
if (require.main === module) {
  const out = path.join(__dirname, 'src', 'gas.gen.js');
  fs.writeFileSync(out, generate());
  console.log('만듦:', path.relative(ROOT, out));
}
