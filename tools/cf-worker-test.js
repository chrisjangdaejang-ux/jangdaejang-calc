/* 새 AI 상담 서버(Cloudflare Workers — worker/) + 화면 통로(assets/asst-stream.js)·실시간 답 숫자 검증(assets/llm-gateway.js liveText) 시험.
   대표 승인 2026-12-10 19:08, engine docs/collab/47-assistant-quality.md 24장. 실제 OpenAI·구글·Cloudflare 에는 접속하지 않아요(가짜 응답, 비용 0원).
   확인하는 것:
   ① 같은 정의: worker/build.js 가 tools/agent-backend.gs 의 지시문(규칙 27 포함)·도구 이름·모델·단가를 글자 그대로 가져옴 → 같은 요청에 구글 서버 llmCall 과 새 서버의 OpenAI 요청 본문이 같음(stream 만 다름)
   ② 흘려보내기: meta → lead(미리 계산 첫 줄) → d 조각 → done(구글 서버와 같은 모양) · 도구 단계 · OpenAI 오류·끊김
   ③ 인증: 시험 토큰은 구글 서버를 안 거침 · 처음 보는 코드만 구글 서버에 한 번 → 다음부터 바로 · 틀린 코드 기억 · 다른 주소(CORS)·127.0.0.1(시험 토큰만)·동의 없음 거절
   ④ 예산: 구글 서버 규칙 그대로(총액·시험 하루·베타 비상 상한·알림) · 10분 동기화로 구글 서버 사용량을 같은 예산에 더함 · 알림 대기열
   ⑤ 개인정보: 전화·메일·주민번호 가림, console 에 질문 글 없음
   ⑥ 화면 통로: 새 서버 실패·시간 초과 → 구글 서버로 자동 재시도(흘려보낸 글 지움) · 2번 실패면 5분 구글 서버 · 인증·예산 거절은 다시 안 보냄
   ⑦ 실시간 답 숫자 검증: 근거 없는 숫자 문장은 화면에 한 번도 안 나옴
   실행: node tools/cf-worker-test.js </dev/null */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), os = require('os');
const ROOT = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
function check(name, cond, extra) { if (cond) pass++; else { fail++; console.log('  실패:', name, extra !== undefined ? JSON.stringify(extra).slice(0, 700) : ''); } }

/* 'cloudflare:workers' 를 node 에서 흉내(DurableObject 바탕 클래스만) */
const Mod = require('module');
if (typeof Mod.register === 'function') {
  const hook = 'data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s === 'cloudflare:workers') return { url: 'data:text/javascript,' + encodeURIComponent('export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }'), shortCircuit: true }; return n(s, c); }`);
  Mod.register(hook);
}

/* 시험용 사본: worker/src 를 임시 폴더로 복사 + gas.gen.js 새로 만듦(저장소 안에 생성물 남기지 않음) */
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'cfwk-'));
for (const f of fs.readdirSync(path.join(ROOT, 'worker', 'src'))) if (/\.js$/.test(f) && f !== 'gas.gen.js') fs.copyFileSync(path.join(ROOT, 'worker', 'src', f), path.join(TMP, f.replace(/\.js$/, '.mjs')));
const B = require('../worker/build.js');
fs.writeFileSync(path.join(TMP, 'gas.gen.mjs'), B.generate());
for (const f of fs.readdirSync(TMP)) { const p = path.join(TMP, f); fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/from '\.\/([a-z0-9.]+)\.js'/g, "from './$1.mjs'")); }

const ORIGIN = 'https://chrisjangdaejang-ux.github.io', TEST_TOKEN = 'T'.repeat(30), OWNER = 'owner-code-123', BETA = 'betalinktoken1234567';
const AST = require('../assets/asst-stream.js'), LLM = require('../assets/llm-gateway.js');

/* ---------- 가짜 바깥(OpenAI·구글 서버) ---------- */
const NET = { oai: [], gas: [], oaiQ: [], gasUse: null, gasDown: false, wkSync: null };
const sse = evs => evs.map(e => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join('');
const usage = (i, c, o) => ({ input_tokens: i, input_tokens_details: { cached_tokens: c }, output_tokens: o });
function textStream(text, u) {
  const parts = text.match(/.{1,7}/gs) || [];
  return { status: 200, sse: sse([{ type: 'response.created' }].concat(parts.map(p => ({ type: 'response.output_text.delta', delta: p }))).concat([{ type: 'response.completed', response: { status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text }] }], usage: u || usage(3000, 2000, 200) } }])) };
}
function toolStream(calls) {
  const output = calls.map((c, i) => ({ type: 'function_call', call_id: 'call_' + i, name: c.name, arguments: JSON.stringify(c.args) }));
  return { status: 200, sse: sse(output.map(item => ({ type: 'response.output_item.done', item })).concat([{ type: 'response.completed', response: { status: 'completed', output, usage: usage(2500, 0, 80) } }])) };
}
function streamOf(s, cut) {
  const b = Buffer.from(s); let i = 0;
  return new ReadableStream({ pull(c) { if (cut && i >= cut) { c.error(new Error('cut')); return; } if (i >= b.length) { c.close(); return; } c.enqueue(new Uint8Array(b.subarray(i, i + 40))); i += 40; } });
}
async function fakeFetch(url, opt) {
  url = String(url);
  if (/api\.openai\.com/.test(url)) {
    const body = JSON.parse(opt.body); NET.oai.push({ body, auth: opt.headers.Authorization });
    const r = NET.oaiQ.shift() || textStream('기본 답이에요.');
    if (r.status !== 200) return new Response(JSON.stringify({ error: {} }), { status: r.status });
    if (!body.stream) return new Response(JSON.stringify(r.json), { status: 200, headers: { 'Content-Type': 'application/json' } });
    return new Response(streamOf(r.sse, r.cut), { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
  }
  if (/script\.google\.com/.test(url)) {
    const b = JSON.parse(opt.body); NET.gas.push(b);
    if (NET.gasDown) throw new Error('down');
    if (b.action === 'llmStatus') {
      if (b.code === OWNER) return new Response(JSON.stringify({ ok: true, live: true, left: 90 }));
      if (b.code === BETA) return new Response(JSON.stringify({ ok: true, live: true, who: 'beta' }));
      return new Response(JSON.stringify({ ok: false, why: 'code', live: false }));
    }
    if (b.action === 'aiUsage') return new Response(JSON.stringify(NET.gasUse || { ok: false, why: 'code' }));
    if (b.action === 'wkSync') { NET.wkSync = b; return new Response(JSON.stringify({ ok: true })); }
    return new Response(JSON.stringify({ ok: false, err: 'unknown' }));
  }
  throw new Error('막힌 주소: ' + url);
}

/* ---------- 가짜 Cloudflare(장부 Durable Object·waitUntil) ---------- */
function makeCF(W, Ledger, vars) {
  const store = new Map(), waits = [];
  const ctxDO = { storage: { get: async ks => new Map(ks.map(k => [k, store.has(k) ? JSON.parse(JSON.stringify(store.get(k))) : undefined])), put: async o => { Object.keys(o).forEach(k => store.set(k, JSON.parse(JSON.stringify(o[k])))); } }, blockConcurrencyWhile: fn => { ctxDO.ready = fn(); return ctxDO.ready; } };
  const env = Object.assign({ ALLOWED_ORIGINS: ORIGIN, GAS_URL: 'https://script.google.com/macros/s/TEST/exec', OPENAI_API_KEY: 'sk-test-secret', AI_TEST_TOKEN: TEST_TOKEN, LEDGER_SALT: 'salt' }, vars || {});
  let inst = null;
  env.LEDGER = { idFromName: () => 'main', get: () => inst };
  inst = new Ledger(ctxDO, env);
  const ctx = { waitUntil: p => waits.push(Promise.resolve(p).catch(() => null)) };
  const settle = async () => { for (let i = 0; i < 5; i++) { const w = waits.splice(0); if (!w.length) break; await Promise.all(w); } };
  return { env, ctx, store, settle, led: () => inst, reboot: () => { inst = new Ledger(ctxDO, env); return ctxDO.ready; }, ready: () => ctxDO.ready,
    call: async (pathname, body, origin) => {
      const req = new Request('https://jipyebo-ai.test' + pathname, { method: 'POST', headers: Object.assign({ 'Content-Type': 'text/plain;charset=utf-8' }, origin === null ? {} : { Origin: origin || ORIGIN }), body: JSON.stringify(body) });
      const res = await W.default.fetch(req, env, ctx);
      return res;
    } };
}
async function readSSE(res) {
  const txt = await res.text(), evs = AST.parseSSE(txt).evs;
  return { evs, done: (evs.filter(e => e.ev === 'done')[0] || {}).data, deltas: evs.filter(e => e.ev === 'd').map(e => e.data.t).join(''), lead: (evs.filter(e => e.ev === 'lead')[0] || {}).data };
}
const dev = 'devabc123456789';
const chatBody = (code, extra) => Object.assign({ action: 'llm', kind: 'chat', tier: 'luna', round: 1, code, dev, ca: 1, tools: LLM.toolDefs(), start: { text: '은마 매매 시세 알려줘', turns: [], today: '2026-12-10' } }, extra || {});

(async () => {
  globalThis.fetch = fakeFetch;
  const logs = []; const log0 = console.log; console.log = (...a) => { logs.push(a.join(' ')); };
  let W, LedgerMod, sha, gen;
  try {
    W = await import(path.join(TMP, 'index.mjs')); LedgerMod = await import(path.join(TMP, 'ledger.mjs')); sha = await import(path.join(TMP, 'sha256.mjs')); gen = await import(path.join(TMP, 'gas.gen.mjs'));
  } finally { console.log = log0; }
  if (!W) { console.log('새 서버 모듈을 불러오지 못했어요'); process.exit(1); }

  /* =============== ① 같은 정의 =============== */
  const gs = read('tools/agent-backend.gs');
  check('build: 구글 서버 원본 해시가 생성물에 있음', gen.GAS_SHA === crypto.createHash('sha256').update(gs).digest('hex'));
  const genSrc = B.generate();
  const sysGas = /const LLM_SYS = \[[\s\S]*?\]\.join\('\\n'\);/.exec(gs)[0], sysGen = /const LLM_SYS = \[[\s\S]*?\]\.join\('\\n'\);/.exec(genSrc)[0];
  check('build: 시스템 지시문(규칙 1~27)이 글자 그대로', sysGas === sysGen && /27\. <기억한 조건>/.test(sysGen));
  check('build: 생성물을 저장소에 넣지 않음(.gitignore)', /src\/gas\.gen\.js/.test(read('worker/.gitignore')));
  check('build: 지시문·도구 이름을 새 서버 파일에 따로 쓰지 않음(중복 정의 없음)', !/너는 부동산 정보 웹|danji_find/.test(read('worker/src/index.js') + read('worker/src/ledger.js') + read('worker/src/gasenv.js')));
  for (const n of B.FUNCS.concat(B.CONSTS)) check('build: 가져온 이름 ' + n, new RegExp('(function ' + n + '\\(|const (?:[^=\\n]*,\\s*)?' + n + '\\s*=)').test(genSrc));
  check('sha256: node crypto 와 같음', ['', 'abc', '한글 집예보 '.repeat(40), 'x'.repeat(55), 'y'.repeat(64)].every(s => sha.sha256hex(s) === crypto.createHash('sha256').update(s).digest('hex')));

  /* 같은 요청 → 구글 서버 llmCall 과 새 서버의 OpenAI 요청 본문 비교 */
  {
    const GASREQ = [];
    const E = require('./gs-harness')({ now: '2026-12-10T20:00:00+09:00', fetch: (url, opt) => { if (/openai/.test(url)) { GASREQ.push(JSON.parse(opt.payload)); return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: '답' }] }], usage: usage(10, 0, 5) }) }; } return null; } });
    E.props.OPENAI_API_KEY = 'k'; E.props.LLM_TEST_CODE = OWNER;
    const body = chatBody(OWNER, { start: { text: '제 번호 010-1234-5678, 메일 a@b.com 인데 은마 시세요', turns: [{ r: 'u', t: '안녕' }], today: '2026-12-10', known: '현금 3억' } });
    const g = E.post(body);
    check('비교: 구글 서버 시험 환경 응답', g.ok, g);
    const cf = makeCF(W, LedgerMod.Ledger); await cf.ready();
    NET.oai.length = 0; NET.oaiQ.push(textStream('답'));
    const r = await readSSE(await cf.call('/chat', body)); await cf.settle();
    const a = JSON.parse(JSON.stringify(GASREQ[0])), b2 = JSON.parse(JSON.stringify(NET.oai[0].body));
    check('비교: 새 서버만 stream:true', b2.stream === true && a.stream === undefined);
    delete b2.stream; delete a.safety_identifier; delete b2.safety_identifier;
    check('비교: OpenAI 요청 본문이 구글 서버와 같음(지시문·입력·도구·모델·한도·캐시 열쇠)', JSON.stringify(a) === JSON.stringify(b2), { gas: JSON.stringify(a).slice(0, 300), wk: JSON.stringify(b2).slice(0, 300) });
    check('개인정보: 전화·메일 가림', /\[전화\]/.test(b2.input[0].content) && /\[메일\]/.test(b2.input[0].content) && !/1234-5678|a@b\.com/.test(JSON.stringify(b2)));
    check('흘려보내기: done 이 구글 서버와 같은 모양', r.done && r.done.ok && r.done.step === 'final' && r.done.text === '답' && r.done.tier === 'luna' && r.done.model === 'gpt-6-luna', r.done);
    check('흘려보내기: 키는 Authorization 머리에만', NET.oai[0].auth === 'Bearer sk-test-secret' && !/sk-test-secret/.test(JSON.stringify(r)));
  }

  /* =============== ② 흘려보내기 =============== */
  const cf = makeCF(W, LedgerMod.Ledger); await cf.ready();
  {
    NET.oai.length = 0; NET.gas.length = 0;
    const ans = '은마 84㎡ 최근 거래는 24억이에요. 기준일은 2026-12-01이에요. 다른 단지와 비교할까요?';
    NET.oaiQ.push(textStream(ans));
    const pre = { type: 'function_call_output', call_id: 'pre_0_market_lookup', output: JSON.stringify({ ok: true, value: { head: '은마 84㎡ 최근 실거래 24억(2026-12-01)' } }) };
    const body = chatBody(TEST_TOKEN, { round: 2, items: [{ role: 'user', content: '<새 문장>은마 시세</새 문장>' }, { type: 'function_call', call_id: 'pre_0_market_lookup', name: 'market_lookup', arguments: '{"q":"은마 시세"}' }, pre] });
    const t0 = Date.now(); const res = await cf.call('/chat', body);
    check('SSE: 머리(text/event-stream·no-store·CORS)', /event-stream/.test(res.headers.get('content-type')) && res.headers.get('cache-control') === 'no-store' && res.headers.get('access-control-allow-origin') === ORIGIN);
    const r = await readSSE(res); await cf.settle();
    check('SSE: 순서 meta → lead → d … → done', r.evs[0].ev === 'meta' && r.evs[1].ev === 'lead' && r.evs[r.evs.length - 1].ev === 'done', r.evs.map(e => e.ev));
    check('SSE: lead = 미리 계산한 집예보 결과 첫 줄', r.lead && r.lead.t[0] === '은마 84㎡ 최근 실거래 24억(2026-12-01)');
    check('SSE: 조각을 이으면 최종 답과 같음', r.deltas === ans && r.done.text === ans);
    check('SSE: 시험 토큰은 구글 서버를 거치지 않음', NET.gas.length === 0, NET.gas);
    check('SSE: 비용(won)·걸린 시간(ms) 포함', r.done.won > 0 && r.done.ms >= 0 && Date.now() - t0 < 5000);
    /* 도구 단계 */
    NET.oaiQ.push(toolStream([{ name: 'danji_find', args: { name: '은마' } }, { name: 'recent_trades', args: { danji: '$s' } }]));
    const t = await readSSE(await cf.call('/chat', chatBody(TEST_TOKEN))); await cf.settle();
    check('도구 단계: step tool + calls 2 + items(입력+호출)', t.done.step === 'tool' && t.done.calls.length === 2 && t.done.items.length === 3 && t.done.items[1].type === 'function_call', t.done);
    /* 4번째 왕복은 tool_choice none(구글 서버 규칙 그대로) */
    NET.oaiQ.push(textStream('끝'));
    await readSSE(await cf.call('/chat', chatBody(TEST_TOKEN, { round: 4, items: t.done.items.concat([{ type: 'function_call_output', call_id: 'call_0', output: '{}' }]) }))); await cf.settle();
    check('도구 단계: 4번째 왕복 tool_choice none', NET.oai[NET.oai.length - 1].body.tool_choice === 'none');
    /* OpenAI 오류·끊김 */
    NET.oaiQ.push({ status: 500 });
    const e5 = await readSSE(await cf.call('/chat', chatBody(TEST_TOKEN))); await cf.settle();
    check('오류: OpenAI 500 → done fail(화면이 구글 서버로)', e5.done && e5.done.ok === false && e5.done.why === 'fail' && e5.done.code === 500);
    NET.oaiQ.push({ status: 429 });
    const e4 = await readSSE(await cf.call('/chat', chatBody(TEST_TOKEN))); await cf.settle();
    check('오류: 429 → busy', e4.done.why === 'busy');
    const cut = textStream('아주 긴 답이 중간에 끊겨요. '.repeat(10)); cut.cut = 400; NET.oaiQ.push(cut);
    const ec = await readSSE(await cf.call('/chat', chatBody(TEST_TOKEN))); await cf.settle();
    check('오류: 중간에 끊김 → done net(받은 조각은 있었음)', ec.done.why === 'net' && ec.deltas.length > 0, ec.done);
    /* 계획(JSON) */
    NET.oaiQ.push({ status: 200, json: { status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify({ goal: 'loan', say: '대출 한도를 볼게요', slots: [{ k: 'income', v: '6000' }], calls: [], ask: [], conf: 0.9 }) }] }], usage: usage(1000, 0, 50) } });
    const pr = await cf.call('/chat', Object.assign(chatBody(TEST_TOKEN), { kind: 'plan', req: { text: '연봉 6천 대출 한도' } }));
    const pj = await pr.json(); await cf.settle();
    check('계획: JSON 한 번에(구글 서버 모양)', pj.ok && pj.plan && pj.plan.goal === 'loan' && pj.plan.slots.income === 6000 && NET.oai[NET.oai.length - 1].body.text.format.type === 'json_schema', pj);
  }

  /* =============== ③ 인증·주소·동의 =============== */
  {
    NET.gas.length = 0;
    NET.oaiQ.push(textStream('대표님 답'));
    const r1 = await readSSE(await cf.call('/chat', chatBody(OWNER))); await cf.settle();
    check('인증: 처음 보는 대표 시험 코드 → 구글 서버에 한 번 확인 후 답', r1.done.ok && NET.gas.filter(x => x.action === 'llmStatus').length === 1, NET.gas);
    NET.oaiQ.push(textStream('두 번째'));
    const r2 = await readSSE(await cf.call('/chat', chatBody(OWNER))); await cf.settle();
    check('인증: 두 번째부터는 구글 서버를 거치지 않음', r2.done.ok && NET.gas.length === 1);
    check('인증: 장부에 코드 원문 없음(해시만)', !JSON.stringify([...cf.store.values()]).includes(OWNER));
    const bad = await (await cf.call('/chat', chatBody('wrong-code-999'))).json(); await cf.settle();
    const bad2 = await (await cf.call('/chat', chatBody('wrong-code-999'))).json(); await cf.settle();
    check('인증: 틀린 코드 → code, 다시 와도 구글 서버 한 번만(10분 기억)', bad.why === 'code' && bad2.why === 'code' && NET.gas.filter(x => x.code === 'wrong-code-999').length === 1);
    const st = await (await cf.call('/chat', { action: 'llmStatus', code: OWNER, dev })).json();
    check('상태 확인(llmStatus): 대표 → live·도구 목록·srv wk', st.ok && st.live && st.srv === 'wk' && st.tools.length === 71 && st.left >= 0, st);
    const stB = await (await cf.call('/chat', { action: 'llmStatus', code: BETA, dev })).json(); await cf.settle();
    check('상태 확인: 지인 베타 → who beta', stB.ok && stB.who === 'beta', stB);
    const nc = await (await cf.call('/chat', chatBody(OWNER, { ca: undefined }))).json();
    check('동의: 동의 표시(ca:1) 없으면 거절', nc.ok === false && nc.why === 'consent');
    const evil = await cf.call('/chat', chatBody(OWNER), 'https://evil.example');
    check('주소: 다른 주소는 403·CORS 머리 없음', evil.status === 403 && !evil.headers.get('access-control-allow-origin'));
    const noO = await cf.call('/chat', chatBody(OWNER), null);
    check('주소: Origin 없는 요청 거절', noO.status === 403);
    const loc = await cf.call('/chat', chatBody(OWNER), 'http://127.0.0.1:8123');
    check('주소: 127.0.0.1 은 시험 토큰이 아니면 거절', loc.status === 403);
    NET.oaiQ.push(textStream('시험'));
    const locT = await cf.call('/chat', chatBody(TEST_TOKEN), 'http://127.0.0.1:8123'); await readSSE(locT); await cf.settle();
    check('주소: 127.0.0.1 + 시험 토큰은 받음(두 AI 실제 AI 시험)', locT.status === 200 && locT.headers.get('access-control-allow-origin') === 'http://127.0.0.1:8123');
    const pre = await W.default.fetch(new Request('https://x/chat', { method: 'OPTIONS', headers: { Origin: ORIGIN } }), cf.env, cf.ctx);
    check('주소: OPTIONS 미리 확인 응답', pre.status === 204 && pre.headers.get('access-control-allow-origin') === ORIGIN);
    const h = await (await W.default.fetch(new Request('https://x/health'), cf.env, cf.ctx)).json();
    check('health: 버전·키 있음 표시만(키 값 없음)', h.ok && h.key === true && h.gas === /const SERVER_VERSION = '(v\d+)'/.exec(gs)[1] && !/sk-/.test(JSON.stringify(h)));
    /* 구글 서버가 죽어 있으면: 처음 보는 코드는 fail(화면이 구글 경로로), 이미 아는 코드는 그대로 */
    NET.gasDown = true;
    const down = await (await cf.call('/chat', chatBody('another-code-77'))).json();
    NET.oaiQ.push(textStream('그대로'));
    const known = await readSSE(await cf.call('/chat', chatBody(OWNER))); await cf.settle();
    NET.gasDown = false;
    check('구글 서버 장애: 처음 코드 fail · 아는 코드는 계속 답', down.why === 'fail' && known.done.ok);
    /* 기억이 10분 지나면 뒤에서 다시 확인 — 베타를 끈 뒤엔 다음 요청부터 거절 */
    const ch = sha.sha256hex('wk|' + BETA); cf.led().auth[ch].at -= 11 * 60e3;
    const prevStatus = NET.gas.length;
    NET.oaiQ.push(textStream('베타 답'));
    const savedFetch = globalThis.fetch;
    globalThis.fetch = async (u, o) => { if (/script/.test(String(u)) && JSON.parse(o.body).code === BETA) { NET.gas.push(JSON.parse(o.body)); return new Response(JSON.stringify({ ok: false, why: 'code', beta: 'off' })); } return savedFetch(u, o); };
    const b1 = await readSSE(await cf.call('/chat', chatBody(BETA))); await cf.settle();
    const b2 = await (await cf.call('/chat', chatBody(BETA))).json(); await cf.settle();
    globalThis.fetch = savedFetch;
    check('재확인: 10분 지난 기억 → 이번엔 답 + 뒤에서 확인 → 다음부터 거절(베타 끄기·링크 바꾸기 따라감)', b1.done.ok && b2.why === 'code' && NET.gas.length === prevStatus + 1, { b1: b1.done, b2 });
  }

  /* =============== ③-2 wk4 일반 공개(코드 없는 방문자·대표 기기) — 구글 서버를 거치지 않고 일반 방문자 몫(Luna) =============== */
  {
    const cp = makeCF(W, LedgerMod.Ledger); await cp.ready();
    NET.gas.length = 0; NET.oai.length = 0;
    NET.oaiQ.push(textStream('일반 방문자 답'));
    const p1 = await readSSE(await cp.call('/chat', chatBody('', { tier: 'sol' }))); await cp.settle();
    check('일반 공개: 코드 없음 → 바로 실제 AI 답(구글 서버에 묻지 않음)', p1.done && p1.done.ok && p1.done.step === 'final' && NET.gas.length === 0, { done: p1.done, gas: NET.gas });
    check('일반 공개: 일반 방문자는 Luna 만(sol 요청도)', p1.done.tier === 'luna' && NET.oai.length === 1 && /luna/.test(NET.oai[0].body.model), NET.oai[0] && NET.oai[0].body.model);
    const ps = await (await cp.call('/chat', { action: 'llmStatus', code: '', dev })).json();
    check('일반 공개: 상태 확인 live·pub 표시', ps.ok && ps.live && ps.pub === 1 && ps.srv === 'wk' && /^wk(1[1-9]|[2-9]\d)$/.test(String(ps.v)), ps);
    let s0 = await cp.led().stat();
    check('일반 공개: 사용액이 하나의 예산 pub 칸에', s0.who.pub && s0.who.pub.n === 1 && s0.who.pub.won > 0 && s0.self.main > 0, s0.who);
    cp.led().props.LLM_PUB_DEV_DAY = '1';
    const pd = await (await cp.call('/chat', chatBody(''))).json(); await cp.settle();
    const pds = await (await cp.call('/chat', { action: 'llmStatus', code: '', dev })).json();
    check('일반 공개: 기기당 하루 상한 → dev(구글 서버 llmReserve 그대로)', pd.why === 'dev' && pds.live === false && pds.why === 'dev', { pd, pds });
    cp.led().props.LLM_PUB_DEV_DAY = '100'; cp.led().props.LLM_BUDGET_KRW = '1';
    const pc = await (await cp.call('/chat', chatBody('', { dev: 'otherdev12345678' }))).json(); await cp.settle();
    check('일반 공개: 하나의 월 예산 다 쓰면 pubcap', pc.why === 'pubcap', pc);
    cp.led().props.LLM_BUDGET_KRW = '500000'; cp.led().props.LLM_PUBLIC = '0';
    const off = await (await cp.call('/chat', chatBody(''))).json();
    const offS = await (await cp.call('/chat', { action: 'llmStatus', code: '', dev })).json();
    check('일반 공개: 구글 서버에서 LLM_PUBLIC=0 으로 끄면 새 서버도 nocode(화면은 구글 서버로)', off.why === 'nocode' && offS.why === 'nocode' && offS.live === false, { off, offS });
    NET.gasUse = { ok: true, v: 'v123', main: { won: 0, budget: 500000 }, test: { dayCap: 15000 }, who: {}, pub: { on: true, devDay: 77, dayN: 4000 } };
    await W.syncOnce(cp.env);
    check('일반 공개: 10분 동기화로 스위치·한도 따라감(v123 aiUsage.pub)', cp.led().props.LLM_PUBLIC === '1' && cp.led().props.LLM_PUB_DEV_DAY === '77' && cp.led().props.LLM_PUB_DAY_N === '4000', cp.led().props);
    NET.gasUse = null;
  }
  {
    const E = require('./gs-harness')({ now: '2026-12-12T15:00:00+09:00' });
    E.props.AI_TEST_TOKEN = TEST_TOKEN;
    const u = E.post({ action: 'aiUsage', code: TEST_TOKEN });
    check('v123 aiUsage: 일반 공개 스위치·한도(숫자만)를 새 서버에 넘김', u.ok && u.pub && u.pub.on === true && u.pub.devDay === 100 && u.pub.dayN === 5000, u.pub);
  }

  /* =============== ④ 예산(구글 서버 규칙 그대로)·동기화 =============== */
  {
    const c2 = makeCF(W, LedgerMod.Ledger); await c2.ready();
    const L = c2.led(); L.props.LLM_BUDGET_KRW = '15';   // 15원(12/26 메인 결정 — 시험 예산값만 올림, 실제 비용 0원 · 도구당 설명 600자 한도는 그대로. 이전: price_check 확장 14원, 12/24 도구 층 v2 12원 — 4번째 요청에서 총액 한도에 닿는 시험 뜻은 그대로)
    NET.oaiQ.push(textStream('첫 답', usage(100000, 0, 2000)));   // 약 2.9원
    const a1 = await readSSE(await c2.call('/chat', chatBody(TEST_TOKEN))); await c2.settle();
    for (let i = 0; i < 3; i++) { NET.oaiQ.push(textStream('또', usage(100000, 0, 2000))); await readSSE(await c2.call('/chat', chatBody(TEST_TOKEN))); await c2.settle(); }
    const stop = await (await c2.call('/chat', chatBody(TEST_TOKEN))).json(); await c2.settle();
    check('예산: 총액 한도 → budget(구글 서버 llmReserve 그대로)', a1.done.ok && stop.why === 'budget', stop);
    check('예산: 70·80·90% 알림이 대기열에(메일·휴대폰 표시)', L.alerts.some(x => /90%/.test(x.sub) && x.phone === 1) && L.alerts.some(x => /총액 한도/.test(x.sub)), L.alerts.map(x => x.sub));
    /* 10분 동기화: 구글 서버 사용량을 같은 예산에 + 알림 넘기기 */
    const c3 = makeCF(W, LedgerMod.Ledger); await c3.ready();
    NET.gasUse = { ok: true, v: 'v102', main: { won: 30000, budget: 50000 }, test: { dayCap: 15000 }, beta: { open: true, cap: 50000, warn: { dev: 60, day: 3000, expect: 1500, devices: 8, devMax: 300 } }, who: { owner: { n: 100, won: 20000 }, test: { n: 50, won: 10000 }, beta: { n: 10, won: 2000 } }, mon: { m: new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 7), who: { beta: { n: 10, won: 2000 } } } };
    c3.led().alerts.push({ at: 1, sub: '시험 알림', body: 'x', phone: 1 });
    await W.syncOnce(c3.env);
    let s = await c3.led().stat();
    check('동기화: 처음 한 번 구글 서버 누적을 통합 예산에(대표·시험 30,000 + 베타 2,000)', s.won === 32000 && s.who.owner.won === 20000 && s.mon.who.beta.won === 2000, s);
    check('동기화: 스크립트 속성 따라감(예산·베타 상한·베타 켜짐)', c3.led().props.LLM_BUDGET_KRW === '50000' && c3.led().props.BETA_OPEN === '1' && c3.led().props.AI_TEST_DAY_KRW === '15000');
    check('동기화: 새 서버 사용량·알림을 구글 서버(wkSync)로, 넘긴 알림은 지움', NET.wkSync && NET.wkSync.alerts.length === 1 && s.alerts.length === 0 && NET.wkSync.self && NET.wkSync.code === TEST_TOKEN);
    NET.gasUse.who.owner = { n: 110, won: 21000 };
    await W.syncOnce(c3.env); s = await c3.led().stat();
    check('동기화: 다음부터는 늘어난 몫만(+1,000)', s.won === 33000 && s.who.owner.won === 21000 && s.day.won === 1000, s);
    NET.gasUse.main.budget = 31000;
    await W.syncOnce(c3.env);
    NET.oaiQ.push(textStream('x'));
    const over = await (await c3.call('/chat', chatBody(OWNER))).json(); await c3.settle();
    check('동기화: 통합 예산 — 구글 서버에서 쓴 몫 때문에 새 서버도 멈춤', over.why === 'budget', over);
    /* 장부는 다시 켜져도 남음 */
    await c3.reboot(); s = await c3.led().stat();
    check('장부: 다시 켜져도 사용량 유지(Durable Object 저장)', s.won === 33000);
    check('장부: 대화 글 저장 없음', !/은마|시세/.test(JSON.stringify([...c3.store.values(), ...c2.store.values(), ...cf.store.values()])));
    /* 베타 끔(구글 서버 BETA_OPEN=0) → 베타 거절 */
    const c4 = makeCF(W, LedgerMod.Ledger); await c4.ready();
    await c4.led().learn({ ch: sha.sha256hex('wk|' + BETA), who: 'beta' }); c4.led().props.BETA_OPEN = '0';   // 그 뒤 동기화로 꺼짐
    const boff = await (await c4.call('/chat', chatBody(BETA))).json();
    check('베타: 구글 서버에서 베타를 끄면 새 서버도 거절', boff.why === 'code' && boff.beta === 'off', boff);
    /* /usage 는 시험 토큰만 */
    const u1 = await W.default.fetch(new Request('https://x/usage', { method: 'POST', body: JSON.stringify({ code: 'nope' }) }), c3.env, c3.ctx);
    const u2 = await (await W.default.fetch(new Request('https://x/usage', { method: 'POST', body: JSON.stringify({ code: TEST_TOKEN }) }), c3.env, c3.ctx)).json();
    check('/usage: 시험 토큰만(숫자만)', u1.status === 403 && u2.ok && u2.won === 33000);
  }
  /* 구글 서버 v103 wkSync: 새 서버 자체 사용액을 같은 예산에 + 알림을 기존 경로로(같은 알림 한 번) */
  {
    const E = require('./gs-harness')({ now: '2026-12-10T21:00:00+09:00', fetch: (url) => /openai/.test(url) ? { getResponseCode: () => 200, getContentText: () => JSON.stringify({ status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: '답' }] }], usage: usage(10, 0, 5) }) } : (/api\.github\.com/.test(url) ? { getResponseCode: () => 204, getContentText: () => '' } : null) });
    E.props.OPENAI_API_KEY = 'k'; E.props.LLM_TEST_CODE = OWNER; E.props.AI_TEST_TOKEN = TEST_TOKEN; E.props.LLM_BUDGET_KRW = '50000';   // 통합 예산 시험은 5만 원 기준(v104 기본값 15만 원과 별개)
    const bad = E.post({ action: 'wkSync', code: 'x'.repeat(30), self: { main: 1 } });
    check('v103 wkSync: 시험 토큰 없으면 거절', bad.ok === false && bad.why === 'code');
    const al = { at: 123, sub: '새 서버 예산 90% 알림', body: '첫 줄\n둘째 줄', phone: 1 };
    const r1 = E.post({ action: 'wkSync', code: TEST_TOKEN, self: { main: 49999, beta: 100, bm: '2026-12', n: 9 }, alerts: [al] });
    const r2 = E.post({ action: 'wkSync', code: TEST_TOKEN, self: { main: 49999, beta: 100, bm: '2026-12', n: 9 }, alerts: [al] });
    check('v103 wkSync: 알림 메일·대표 휴대폰 대기열, 같은 알림은 한 번만', r1.ok && r1.sent === 1 && r2.sent === 0 && E.mails.length === 1 && /새 서버 예산 90%/.test(E.props.OPS_ALERT_Q || ''), { r1, r2, mails: E.mails.length });
    const st = E.post(chatBody(OWNER));
    check('v103 통합 예산: 새 서버가 쓴 몫 때문에 구글 서버도 budget', st.ok === false && st.why === 'budget', st);
    E.now += 3 * 3600e3;
    const st2 = E.post(chatBody(OWNER));
    check('v103: 새 서버 소식이 2시간 넘게 없으면 0으로 보고 구글 서버 혼자 예산', st2.ok === true, st2);
    check('v103: 저장한 값은 숫자만(대화 글 없음)', !/은마/.test(E.props.WK_USE) && JSON.parse(E.props.WK_USE).main === 49999);
  }
  check('개인정보: console 에 질문 글·코드 없음', !logs.some(l => /은마|010-|wrong-code|owner-code/.test(l)), logs.slice(0, 3));

  /* =============== ⑥ 화면 통로(assets/asst-stream.js) =============== */
  {
    const mkRes = (status, ctype, body) => ({ status, headers: { get: k => (/content-type/i.test(k) ? ctype : null) }, json: async () => JSON.parse(body), body: { getReader: () => { const b = Buffer.from(body); let i = 0; return { read: async () => { if (i >= b.length) return { done: true }; const v = b.subarray(i, i + 25); i += 25; return { done: false, value: v }; } }; } } });
    let wkMode = 'ok', gasN = 0, wkN = 0, t = 0;
    const doneOk = { ok: true, live: true, step: 'final', text: '새 서버 답' };
    const Fk = async (url, opt) => {
      wkN++;
      if (wkMode === 'ok') return mkRes(200, 'text/event-stream', sse([{ type: 'meta' }]).replace(/event: meta/, 'event: meta') + 'event: d\ndata: {"t":"새 "}\n\nevent: d\ndata: {"t":"서버 답"}\n\nevent: done\ndata: ' + JSON.stringify(doneOk) + '\n\n');
      if (wkMode === 'fail') return mkRes(200, 'text/event-stream', 'event: d\ndata: {"t":"반쯤"}\n\nevent: done\ndata: {"ok":false,"why":"fail"}\n\n');
      if (wkMode === 'budget') return mkRes(200, 'application/json', '{"ok":false,"why":"budget"}');
      throw new Error('network');
    };
    const T = AST.create({ fetch: Fk, url: () => 'https://jipyebo-ai.example.workers.dev', ep: () => 'worker', gas: async b => { gasN++; return { ok: true, step: 'final', text: '구글 답', b }; }, now: () => t });
    const got = []; let reset = 0;
    const r1 = await T.post({ action: 'llm' }, { onDelta: d => got.push(d), onReset: () => reset++ });
    check('통로: 새 서버 흘려보내기 → 조각·최종 답(via wk)', r1.ok && r1.text === '새 서버 답' && got.join('') === '새 서버 답' && r1.via === 'wk' && gasN === 0);
    wkMode = 'fail'; got.length = 0;
    const r2 = await T.post({ action: 'llm' }, { onDelta: d => got.push(d), onReset: () => reset++ });
    check('통로: 새 서버 실패 → 흘린 글 지우고 구글 서버로 자동 재시도(끊김 없이)', r2.text === '구글 답' && r2.via === 'gas-fb' && reset === 1 && gasN === 1);
    wkMode = 'throw';
    const r3 = await T.post({ action: 'llm' }, {});
    check('통로: 2번 연속 실패 → 구글 서버 + 5분 회로 차단', r3.via === 'gas-fb' && T.state.until > t);
    const n0 = wkN; await T.post({ action: 'llm' }, {});
    check('통로: 차단 중에는 새 서버를 부르지 않음', wkN === n0 && gasN === 3);
    t += AST.BREAK_MS + 1; wkMode = 'budget';
    const r5 = await T.post({ action: 'llm' }, {});
    check('통로: 예산 거절은 구글 서버로 다시 보내지 않음(중복 과금 방지)', r5.why === 'budget' && gasN === 3);
    await T.post({ action: 'betaJoin' }, {});
    check('통로: 베타 링크·결제 등 나머지 요청은 늘 구글 서버', gasN === 4);
    { /* wk4: 새 서버가 코드 없는 방문자를 nocode 로 거절(일반 공개 꺼짐·옛 서버) → 구글 서버가 대표 기기(oid) 확인 */
      const g0 = gasN, Tn = AST.create({ fetch: async () => mkRes(200, 'application/json', '{"ok":false,"why":"nocode","srv":"wk"}'), url: () => 'https://jipyebo-ai.example.workers.dev', ep: () => 'worker', gas: async () => { gasN++; return { ok: true, step: 'final', text: '구글 답' }; }, now: () => t });
      const rn = await Tn.post({ action: 'llm', oid: 'a'.repeat(32) }, {});
      check('통로: 새 서버 nocode → 구글 서버로(대표 기기 확인은 구글 서버만)', rn.via === 'gas-fb' && rn.text === '구글 답' && gasN === g0 + 1, rn);
    }
    const T2 = AST.create({ fetch: Fk, url: () => '', ep: () => 'worker', gas: async () => { gasN++; return { ok: true }; } });
    await T2.post({ action: 'llm' }, {});
    check('통로: 주소(AI_WORKER_URL)가 비면 구글 서버', gasN === 6);
  }

  /* =============== ⑦ 실시간 답 숫자 검증 =============== */
  {
    const src = ['{"value":{"head":"은마 84㎡ 24억"}}'], seen = [];
    const view = (t) => seen.push(t);
    const sv = LLM.streamView(view, () => src, null, Date.now()), h = sv.round();
    '은마 84㎡ 최근 거래는 24억이에요. 내년엔 31억까지 갈 수 있어요. 다른 단지도 볼까요?'.match(/.{1,3}/gs).forEach(h.onDelta);
    check('실시간: 근거 없는 숫자(31억)는 한 번도 화면에 안 나옴', seen.length > 5 && !seen.some(x => /31/.test(x)), seen.slice(-3));
    check('실시간: 근거 있는 숫자 문장·숫자 없는 문장은 나옴', /24억이에요/.test(seen[seen.length - 1]) && /다른 단지도 볼까요/.test(seen[seen.length - 1]));
    check('실시간: 쓰는 중인 문장에 숫자가 있으면 끝날 때까지 숨김', !seen.some(x => /최근 거래는 2$|최근 거래는 24$/.test(x)));
    const page = read('assistant/index.html');
    check('화면: 통로·실시간 말풍선 연결', /assets\/asst-stream\.js\?v=\d+/.test(page) && /JDJ_ASTREAM_VIEW/.test(page) && /AST\.post\(body, h\)/.test(page) && /ca: 1/.test(page));
    check('화면: 동의 확인 뒤에만 ca:1', /CONS\.aiAllowed[\s\S]{0,400}ca: 1/.test(page));
    const cfg = read('assets/config.js');
    check('설정: AI_ENDPOINT·AI_WORKER_URL 있음(되돌리기 gas)', /AI_ENDPOINT: '(gas|worker)'/.test(cfg) && /AI_WORKER_URL: '/.test(cfg));
    check('설정: 일반 공개 LLM_PUBLIC 켜짐(대표 12/12 08:14~08:22)', /LLM_PUBLIC: true/.test(cfg));
  }
  /* 비밀값이 저장소에 없음 */
  const wfiles = ['worker/wrangler.toml', 'worker/src/index.js', 'worker/src/ledger.js', 'worker/src/gasenv.js', 'assets/asst-stream.js'].map(read).join('\n');
  check('보안: 저장소에 키·토큰 값 없음', !/sk-[A-Za-z0-9]{10,}|OPENAI_API_KEY\s*=\s*"/.test(wfiles));
  fs.rmSync(TMP, { recursive: true, force: true });
  console.log(`새 AI 상담 서버 시험: 통과 ${pass} · 실패 ${fail}`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('시험 오류:', e && e.stack || e); process.exit(1); });
