/* 집예보 AI 상담 서버(Cloudflare Workers) — 대표 승인 2026-12-10 19:08, engine docs/collab/47-assistant-quality.md 24장.
   기존 구글 서버(Apps Script)는 결제·회원·알림 등 그대로. 이 서버는 '내 비서' 실제 AI 상담(action=llm · llmStatus)만 맡아요.
   - 같은 정의: 시스템 지시문·도구 이름·모델·단가·예산 규칙·개인정보 가리기는 tools/agent-backend.gs 에서 글자 그대로 가져옴(worker/build.js → gas.gen.js).
   - 빠르게: 답을 실시간으로 흘려보냄(SSE). 인증·예산 확인은 이 서버의 장부(Durable Object)에서 — 구글 서버를 기다리지 않음.
       처음 보는 시험 코드·지인 베타 링크만 구글 서버에 한 번 물어 해시로 기억(10분마다 뒤에서 다시 확인, 6시간 지나면 다시 물음).
   - 통합 비용: 10분마다 구글 서버 사용량을 받아 같은 예산에 더하고, 새 서버 사용량·알림은 구글 서버로 넘김(응답 경로와 따로).
   - 개인정보: 질문 원문을 어디에도 저장·기록하지 않음(console 에도 숫자만). 보내기 전에 구글 서버와 같은 aiMask 로 한 번 더 가림.
     집예보 주소(ALLOWED_ORIGINS)에서 온 요청만, 화면의 '실제 AI 상담' 동의 표시(ca:1)가 없으면 거절.
   - 화면은 이 서버가 실패·시간 초과면 구글 서버로 자동 재시도(assets/asst-stream.js). */
import { makeEnv } from './gasenv.js';
import { sha256hex, eqConst } from './sha256.js';
import { GAS_SHA } from './gas.gen.js';
export { Ledger } from './ledger.js';
import { histOp, purgeGone, auditChats, HIST } from './chatstore.js';
import { morning, omTest, omAckCheck, ready as omReady } from './morning.js';
import { replies } from './reply.js';
import { txFile } from './txfile.js';
export { ChatStore } from './chatstore.js';

const S0 = makeEnv({ props: {}, dirty: new Set(), cache: new Map(), alerts: [], salt: '' });   // 순수 함수만 씀(지시문·가리기·요청 본문·응답 읽기)
const WK_VERSION = 'wk17';   // wk17 원장 줄 필수값(mid·msha 또는 request·sha·시각) 검사(#696 반례 ①) · wk16 원장 줄 모양 검사(틀리면 안 보냄)·시험 알림에 요청 번호(req)(engine #132 ChatGPT 반례 2·3, 12/26) · wk15 대표 아침 원고 단일 기기 강제(서버가 정한 정확히 1대일 때만)·결과 불명(응답 없음) 기록·접수/불명/보내는 중 원고 재청구·자동 재발송 금지(engine #132 안전 조건 12/25) · wk14 대표 아침 원고 08:00 첫 발송이 절전 휴대폰에 안 가던 것(12/23·12/24) — Topic 없음(다시 보냄이 첫 발송을 바꿔치기하지 않게)·TTL 4시간·몇 번째 발송(sq)·보낸 시각(st) 실음·미수신 판단 8분(08:10 에 다시 보냄)·첫 발송 응답 번호 기록 · wk13 시험 알림(omt) 기기마다 푸시 서비스 응답 번호 기록(서버 v206 — 대표 12/23 '비서톡 알림 안 왔는데?') · wk12 대표 원고를 대표 기기 모두에·기기마다 접수 기록(to)·08:20 미수신이면 수신 없는 대표 기기에 한 번 다시(서버 v204, 대표 12/23 08:44) · wk11 필지 공시 자료 GET /vw/land(브이월드 — 한국 데이터센터, 비밀값 VWORLD_KEY, #493) · wk10 거래 원자료 보관 파일 읽기 전용 GET /tx/…·/silv/… (R2 jipyebo-data, calc #454 대표 12/20 20:59) · wk9 대표 원고 알림 기기 수신 확인 점검 — 발송 뒤 10분 넘게 휴대폰 수신 확인(서버 v185 pushAck)이 없으면 원고마다 한 번 운영 메일(대표 12/20 09:00) · wk8 고객 제보 회신(두 AI 교차 검증 통과분)을 제보한 기기에 알림으로(09~21시, engine #410) · wk7 대표 휴대폰 시험 알림(10분 실행이 요청을 가져가 08:00 과 같은 길로)·발송 전 '보내는 중' 칸·07:30 원고 점검(대표 12/18 16:35) · wk6 모든 사용자 공용 아침 원고(daily-msg.json)도 08:00 직접 발송(대표 12/18 13:02) · wk5 대표 아침 비서톡 08:00 직접 발송(원고를 알림에 실어 — morning.js, 대표 12/18) · wk4 일반 공개(코드 없는 방문자·대표 기기)도 이 서버에서 — 하나의 월 예산 · wk3 /vwprobe — 브이월드 해외 접속 차단 우회 확인(#316)
const FIRST_BYTE_MS = 20000, TOTAL_MS = 100000;   // 12/22 답 전체(일반 ChatGPT 길이 — 출력 최대 4,000 토큰)까지 기다림
const enc = new TextEncoder();

/* ---------- 주소 확인(CORS) ---------- */
function originKind(origin, env) {
  if (!origin) return '';
  const allow = String(env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  if (allow.indexOf(origin) >= 0) return 'site';
  if (/^http:\/\/(127\.0\.0\.1|localhost)(:\d{2,5})?$/.test(origin)) return 'local';   // 두 AI 실제 AI 시험(러너가 사이트를 127.0.0.1 로 띄움) — 시험 토큰일 때만 받음
  return '';
}
function cors(origin) { return origin ? { 'Access-Control-Allow-Origin': origin, 'Vary': 'Origin', 'Access-Control-Allow-Methods': 'POST, GET, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' } : {}; }
function json(o, origin, status) { return new Response(JSON.stringify(o), { status: status || 200, headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, cors(origin)) }); }
/* 시험 토큰은 앞뒤 빈칸·줄바꿈을 떼고 비교(12/11 진단: GitHub 비밀값 끝 줄바꿈 때문에 시험 러너(127.0.0.1) 요청이 '시험 토큰 아님'으로 CORS 없이 거절 → 화면은 늘 구글 서버로 전환되던 원인. 10분 동기화도 같은 이유로 거절될 수 있었음) */
const testTok = env => String((env && env.AI_TEST_TOKEN) || '').trim();
const fail = (why, extra) => Object.assign({ ok: false, why: why, srv: 'wk' }, extra || {});

/* ---------- 구글 서버 부르기(처음 보는 코드 확인 · 10분 동기화만 — 응답 경로에서 기다리지 않음) ---------- */
async function gasPost(env, body, ms) {
  if (!env.GAS_URL) return null;
  try {
    const r = await fetch(env.GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), redirect: 'follow', signal: AbortSignal.timeout(ms || 15000) });
    return await r.json();
  } catch (e) { return null; }
}
/** 시험 코드·베타 링크 확인(구글 서버 llmStatus 그대로) → { who } | { neg } | null(확인 못 함) */
async function gasVerify(env, code, dev) {
  const j = await gasPost(env, { action: 'llmStatus', code: code, dev: dev }, 12000);
  if (!j) return null;
  if (j.ok && !j.pub) return { who: j.who === 'beta' ? 'beta' : j.who === 'test' ? 'test' : 'owner' };
  if (j.ok === false && /^(code|nocode|bad)$/.test(String(j.why || ''))) return { neg: 1 };
  if (j.ok && j.pub) return { neg: 1 };   // 일반 공개 방문자로 본 것 = 시험 코드가 아님(이 서버는 일반 공개를 받지 않음)
  return null;
}
function ledger(env) { return env.LEDGER.get(env.LEDGER.idFromName('main'), { locationHint: env.LEDGER_HINT || 'apac' }); }

/** 인증 + (예약) — 처음 보는 코드면 구글 서버에 한 번 물어 기억 */
async function gate(env, ctx, L, b, o, ip) {
  let g = await L.gate(o);
  if (g.unknown) {
    const t = await L.tryVerify({ ip: ip });
    if (!t.ok) return { why: 'code' };
    /* 확인·기억은 ctx.waitUntil 안에서 끝까지 — 화면이 기다리다 끊어도(첫 응답 시간 제한) 결과를 기억해 다음 요청은 바로 새 서버로(12/11: 끊기면 기억이 안 남아 매번 처음 보는 코드 → 매번 구글 서버로 전환) */
    const vp = gasVerify(env, String(b.code || '').trim(), String(b.dev || '')).then(async v => { if (v) await L.learn(Object.assign({ ch: o.ch }, v)); return v; }).catch(() => null);
    ctx.waitUntil(vp);
    const v = await vp;
    if (!v) return { why: 'fail' };   // 구글 서버에 묻지 못함 → 화면이 구글 서버 경로로 다시 시도
    if (v.neg) return { why: 'code' };
    g = await L.gate(o);
  } else if (g.stale) {
    /* 10분 지난 기억: 이번 요청은 그대로 받고, 뒤에서 다시 확인(링크 새로 만들기·베타 끄기를 따라감) */
    ctx.waitUntil(gasVerify(env, String(b.code || '').trim(), String(b.dev || '')).then(v => v ? L.learn(Object.assign({ ch: o.ch }, v)) : null).catch(() => null));
  }
  return g;
}

/* ---------- 요청 → OpenAI 입력(구글 서버 llmCall 과 같은 순서·같은 확인) ---------- */
function buildInput(b) {
  const S = S0;
  const kind = b.kind === 'chat' ? 'chat' : 'plan', round = Math.max(1, Math.min(S.LLM_ROUNDS, Number(b.round) || 1));
  let input;
  const fx = kind === 'chat' ? S.llmFix(b.fix) : null;
  if (kind === 'plan' || round === 1 || (fx && !Array.isArray(b.items))) input = [S.llmUserMsg(b.start || b.req)];
  else input = S.llmItems(b.items);
  if (!input.length || !input[0] || (kind === 'chat' && round > 1 && !fx && !input.some(x => x.type === 'function_call_output'))) return null;
  if (fx) input = input.concat(fx);
  const tools = kind === 'chat' ? S.llmTools(b.tools) : null;
  const want = b.tier === 'sol' ? 'sol' : 'luna';
  const estIn = Math.ceil((JSON.stringify(input).length + JSON.stringify(tools || []).length) * 0.9) + 2500;
  return { kind, round, input, tools, want, estIn };
}
/** 화면이 미리 계산한 도구 결과(call_id pre_…)의 첫 줄 — 집예보 계산 결과라 숫자를 그대로 먼저 보여 줘도 됨 */
function leadOf(input) {
  const out = [];
  (input || []).forEach(x => {
    if (!x || x.type !== 'function_call_output' || !/^pre_/.test(String(x.call_id || '')) || out.length >= 2) return;
    try { const j = JSON.parse(x.output); const h = j && j.ok && j.value && typeof j.value.head === 'string' ? j.value.head.trim() : ''; if (h) out.push(h.slice(0, 160)); } catch (e) {}
  });
  return out;
}

/* ---------- /chat ---------- */
async function handleChat(req, env, ctx) {
  const origin = req.headers.get('Origin') || '', ok = originKind(origin, env);
  if (!ok) return json(fail('origin'), '', 403);
  const raw = await req.text();
  if (raw.length > S0.LLM_MAX_BODY) return json(fail('long'), origin);
  let b; try { b = JSON.parse(raw); } catch (e) { return json(fail('bad'), origin); }
  if (!b || typeof b !== 'object') return json(fail('bad'), origin);
  const code = String(b.code || '').trim(), dev = String(b.dev || '');
  if (!/^[a-z0-9]{12,40}$/.test(dev)) return json(fail('bad'), origin);
  const isTest = !!testTok(env) && code.length >= 24 && eqConst(sha256hex('wk|' + code), sha256hex('wk|' + testTok(env)));
  if (ok === 'local' && !isTest) return json(fail('origin'), '', 403);
  /* wk4 일반 공개(대표 12/12 08:14 공개 승인 · 58 문서 1순위 'Worker 전환'): 시험 코드가 없는 방문자(대표 기기 포함)는 일반 방문자 몫(who=pub)으로 —
     구글 서버 llmGate 와 같은 규칙(LLM_PUBLIC 이 '0' 이 아니면 켜짐 · 하나의 월 예산 LLM_BUDGET_KRW · 기기당 하루 LLM_PUB_DEV_DAY · 하루 전체 LLM_PUB_DAY_N · Luna 만). 구글 서버를 기다리지 않음 */
  const pub = code.length < 6;
  if (pub && !(await ledger(env).pubOn())) return json(fail('nocode', { live: false }), origin);
  const ch = sha256hex('wk|' + (pub ? 'pub' : code)), ip = req.headers.get('CF-Connecting-IP') || '';
  const L = ledger(env);
  const whoIn = isTest ? 'test' : pub ? 'pub' : '';

  if (b.action === 'llmStatus') {
    const g = await gate(env, ctx, L, b, { ch, dev, who: whoIn, dry: 1 }, ip);
    if (g.why) return json(Object.assign(fail(g.why), { live: false }), origin);
    const key = !!env.OPENAI_API_KEY, why = !key ? 'nokey' : g.pubWhy || '';
    return json(Object.assign({ ok: true, live: !why, why: why, who: g.who === 'owner' || g.who === 'pub' ? undefined : g.who, left: g.left, models: S0.LLM_MODEL, tools: S0.LLM_TOOL_NAMES, srv: 'wk', v: WK_VERSION }, g.who === 'pub' ? { pub: 1 } : {}), origin);
  }
  /* v162 웹 매물 칸(대표 12/17 14:23·14:25): 매물 질문에만 화면이 따로 부름 — 같은 동의·확인·예산, 검색 최대 3회, 하루 웹 칸 한도 */
  if (b.action === 'webList') {
    if (b.ca !== 1) return json(fail('consent'), origin);
    if (!env.OPENAI_API_KEY) return json(fail('nokey'), origin);
    const q = S0.aiMask(String(b.q || '')).slice(0, 300).trim(); if (!q) return json(fail('bad'), origin);
    const g = await gate(env, ctx, L, b, { ch, dev, who: whoIn, tier: 'luna', estIn: 12000 }, ip);
    if (g.why) return json(fail(g.why, g.beta ? { beta: g.beta } : null), origin);
    if (g.stop) return json(fail(g.stop), origin);
    const t = await L.webTake(g.devKey); if (t && t.stop) return json(fail('webcap', { why: t.stop }), origin);
    let res;
    try { res = await fetch(oaiUrl(env), { method: 'POST', headers: { Authorization: 'Bearer ' + env.OPENAI_API_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(S0.webListPayload(q, S0.aiMask(String(b.ctx || '')), g.devKey)), signal: AbortSignal.timeout(TOTAL_MS) }); }
    catch (e) { ctx.waitUntil(L.add({ tier: 'luna', who: g.who, failed: 1 }).catch(() => null)); return json(fail('net'), origin); }
    if (res.status !== 200) { ctx.waitUntil(L.add({ tier: 'luna', who: g.who, failed: 1, code: res.status }).catch(() => null)); return json(fail(res.status === 429 ? 'busy' : 'fail', { code: res.status }), origin); }
    let j; try { j = await res.json(); } catch (e) { return json(fail('bad'), origin); }
    const r = S0.webListRead(j), u = await L.add({ tier: 'luna', who: g.who, tin: r.tin, tcin: r.tcin, tout: r.tout, search: r.n }).catch(() => null);
    return json({ ok: true, live: true, items: r.items, note: r.note, n: r.n, won: u && u.won || 0, srv: 'wk' }, origin);
  }
  if (b.action !== 'llm') return json(fail('bad'), origin);
  if (b.ca !== 1) return json(fail('consent'), origin);           // 화면의 '실제 AI 상담' 동의가 있어야
  if (!env.OPENAI_API_KEY) return json(fail('nokey'), origin);
  const I = buildInput(b);
  if (!I) return json(fail('bad'), origin);
  const g = await gate(env, ctx, L, b, { ch, dev, who: whoIn, tier: pub ? 'luna' : I.want, estIn: I.estIn }, ip);   // 일반 방문자는 Luna 만(구글 서버와 같음)
  if (g.why) return json(fail(g.why, g.beta ? { beta: g.beta } : null), origin);
  if (g.stop) return json(fail(g.stop), origin);
  const tier = g.tier, who = g.who;
  const payload = S0.llmPayload(I.kind, tier, I.input, I.tools, I.round, g.devKey, b.mode === 'v2' ? 'v2' : '');   // v212 답변 파이프라인 v2
  const base = { ok: true, live: true, tier: tier, model: S0.LLM_MODEL[tier], pct: g.pct, round: I.round, srv: 'wk' };
  const addUse = o => ctx.waitUntil(L.add(Object.assign({ tier, who }, o)).catch(() => null));

  if (I.kind === 'plan') {   // 계획(JSON) — 흘려보낼 글이 없어 한 번에
    let res;
    try { res = await fetch(oaiUrl(env), { method: 'POST', headers: { Authorization: 'Bearer ' + env.OPENAI_API_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: AbortSignal.timeout(TOTAL_MS) }); }
    catch (e) { addUse({ failed: 1 }); return json(fail('net'), origin); }
    if (res.status !== 200) { addUse({ failed: 1, code: res.status }); return json(fail(res.status === 429 ? 'busy' : 'fail', { code: res.status }), origin); }
    let j; try { j = await res.json(); } catch (e) { addUse({ failed: 1 }); return json(fail('bad'), origin); }
    const r = S0.llmRead(j); addUse({ tin: r.tin, tcin: r.tcin, tout: r.tout });
    let pj = null; try { pj = JSON.parse(r.text); } catch (e) { pj = null; }
    const plan = S0.llmPlanOut(pj);
    return json(plan ? Object.assign(base, { won: wonOf(tier, r), plan: plan }) : fail('bad'), origin);
  }

  /* 상담(chat) — SSE: meta → (lead) → d(글 조각)… → done(구글 서버 응답과 같은 모양) */
  payload.stream = true;
  const ts = new TransformStream(), w = ts.writable.getWriter();
  const send = (ev, o) => w.write(enc.encode('event: ' + ev + '\ndata: ' + JSON.stringify(o) + '\n\n'));
  const ac = new AbortController();
  ctx.waitUntil((async () => {
    let closed = false;
    const safe = async (ev, o) => { if (closed) return; try { await send(ev, o); } catch (e) { closed = true; ac.abort(); } };   // 화면이 떠나면 OpenAI 도 멈춤(남은 비용 줄임)
    await safe('meta', { tier: tier, model: base.model, round: I.round, pct: g.pct, srv: 'wk' });
    const lead = leadOf(I.input); if (lead.length) await safe('lead', { t: lead });
    let res, t0 = Date.now();
    try {
      const fb = setTimeout(() => ac.abort(), FIRST_BYTE_MS);
      res = await fetch(oaiUrl(env), { method: 'POST', headers: { Authorization: 'Bearer ' + env.OPENAI_API_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: ac.signal });
      clearTimeout(fb);
    } catch (e) { addUse({ failed: 1 }); await safe('done', fail(closed ? 'gone' : 'timeout')); try { await w.close(); } catch (x) {} return; }
    if (res.status !== 200) { addUse({ failed: 1, code: res.status }); await safe('done', fail(res.status === 429 ? 'busy' : 'fail', { code: res.status })); try { await w.close(); } catch (x) {} return; }
    const all = setTimeout(() => ac.abort(), TOTAL_MS);
    let final = null, bad = '';
    try {
      const rd = res.body.getReader(), dec = new TextDecoder();
      let buf = '';
      for (;;) {
        const { value, done } = await rd.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, i).replace(/\r$/, ''); buf = buf.slice(i + 1);
          if (line.charCodeAt(0) !== 100 || !line.startsWith('data:')) continue;   // 'd'ata 줄만
          const d = line.slice(5).trim(); if (!d || d === '[DONE]') continue;
          let ev; try { ev = JSON.parse(d); } catch (e) { continue; }
          const ty = ev.type;
          if (ty === 'response.output_text.delta') { if (ev.delta) await safe('d', { t: ev.delta }); }
          else if (ty === 'response.completed' || ty === 'response.incomplete') final = ev.response;
          else if (ty === 'response.failed' || ty === 'error') bad = 'fail';
        }
        if (closed) break;
      }
    } catch (e) { bad = closed ? 'gone' : 'net'; }
    clearTimeout(all);
    if (!final) { addUse({ failed: 1 }); await safe('done', fail(bad || 'net')); try { await w.close(); } catch (x) {} return; }
    const r = S0.llmRead(final);
    addUse({ tin: r.tin, tcin: r.tcin, tout: r.tout });
    const won = wonOf(tier, r), ms = Date.now() - t0;
    let out;
    if (r.calls.length && I.round < S0.LLM_ROUNDS) out = Object.assign({}, base, { won, ms, step: 'tool', calls: r.calls.slice(0, 6), items: I.input.concat(r.keep) });
    else if (!r.text) out = fail('bad');
    else out = Object.assign({}, base, { won, ms, step: 'final', text: r.text });
    await safe('done', out);
    try { await w.close(); } catch (x) {}
  })());
  return new Response(ts.readable, { headers: Object.assign({ 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' }, cors(origin)) });
}
/* 로컬 시험(wrangler dev)에서만 가짜 OpenAI(127.0.0.1)로 — 그 밖의 값은 무시하고 늘 공식 주소 */
function oaiUrl(env) { return /^http:\/\/127\.0\.0\.1:\d+\//.test(String(env.OPENAI_URL || '')) ? env.OPENAI_URL : S0.LLM_URL; }
function wonOf(tier, r) { return Math.round(S0.llmWon(tier, r.tin, r.tcin, r.tout, S0.LLM_FX0) * 100) / 100; }

/* ---------- /hist/push · /hist/pull · /hist/wipe — 대화 기록 계정 저장(대표 12/15, worker/src/chatstore.js) ----------
   집예보 주소에서 온 요청만. 회원 세션 s 를 구글 서버 chatAuth 로 매번 확인 + 동의일이 있어야(지우기는 세션만). 대화 글은 console 에 남기지 않음 */
async function handleHist(req, env, op) {
  const origin = req.headers.get('Origin') || '', ok = originKind(origin, env);
  if (ok !== 'site') return json(fail('origin'), '', 403);
  const raw = await req.text();
  if (raw.length > HIST.BODY_MAX) return json(fail('long'), origin, 413);
  let b; try { b = JSON.parse(raw); } catch (e) { return json(fail('bad'), origin, 400); }
  if (!b || typeof b !== 'object') return json(fail('bad'), origin, 400);
  const r = await histOp(env, op, b);
  return json(r.body, origin, r.status);
}

/* ---------- /hist/gone — 구글 서버만(두 AI 시험 토큰): 방금 탈퇴한 회원의 대화 기록을 바로 막고 지움. 회원 해시만 받고 지운 해시만 답함 ---------- */
async function handleGone(req, env) {
  let b = {}; try { b = JSON.parse(await req.text()); } catch (e) {}
  const code = String((b && b.code) || '');
  if (!(testTok(env) && code.length >= 24 && eqConst(sha256hex('wk|' + code), sha256hex('wk|' + testTok(env))))) return json(fail('code'), '', 403);
  return json({ ok: true, done: await purgeGone(env, b.gone) }, '');
}

/* ---------- /hist/audit — 서버끼리의 열쇠(PUSH_TOKEN)만 — 시험 토큰으로는 안 됨: 회원과 이어지지 않는 대화 저장소 '개수'만(지우지 않음 · 글·회원 번호를 돌려주지 않음). 회원 목록을 못 받으면 세지 않음 ---------- */
async function handleAudit(req, env) {
  let b = {}; try { b = JSON.parse(await req.text()); } catch (e) {}
  const tok = String(env.PUSH_TOKEN || ''), got = String((b && b.tok) || '');
  if (!(tok.length >= 24 && got.length >= 24 && eqConst(sha256hex('wk|' + got), sha256hex('wk|' + tok)))) return json(fail('code'), '', 403);
  const ids = Array.isArray(b.ids) ? b.ids.map(String) : []; if (!env.CHATS || !ids.length || ids.length > 100 || ids.some(x => !/^[0-9a-f]{64}$/.test(x))) return json(fail('bad'), '', 400);
  const L = await gasPost(env, { action: 'wdChatLive', tok: tok }, 25000);
  if (!L || L.ok !== true || !Array.isArray(L.live) || !L.live.length || !Array.isArray(L.doing)) return json(fail('gas'), '', 503);
  return json(Object.assign({ ok: true }, await auditChats(env, ids, L)), '');
}

/* ---------- /usage — 두 AI 시험 토큰만: 새 서버 사용량 숫자(보고·비교용) ---------- */
async function handleUsage(req, env) {
  let b = {}; try { b = JSON.parse(await req.text()); } catch (e) {}
  const code = String((b && b.code) || '');
  if (!(testTok(env) && code.length >= 24 && eqConst(sha256hex('wk|' + code), sha256hex('wk|' + testTok(env))))) return json(fail('code'), '', 403);
  return json(await ledger(env).stat(), '');
}

/* ---------- 10분마다: 구글 서버와 사용량·알림 주고받기(통합 예산) ---------- */
export async function syncOnce(env) {
  const L = ledger(env);
  if (!testTok(env)) return L.sync({});
  const gas = await gasPost(env, { action: 'aiUsage', code: testTok(env) }, 20000);
  const st = await L.stat();
  /* 새 서버 자체 사용액(숫자만)·알림을 구글 서버로(v103 wkSync — 구글 서버도 같은 예산으로 확인, 알림은 기존 메일·대표 휴대폰 경로). v103 전이면 알림이 장부에 쌓여 있다가 배포 뒤 한꺼번에 */
  const r = await gasPost(env, { action: 'wkSync', code: testTok(env), self: st.self || { main: 0, beta: 0, bm: '', n: 0 }, alerts: st.alerts.slice(0, 20) }, 20000);
  /* 탈퇴한 회원의 대화 기록: 목록(해시만)을 받아 지우고, 지운 것만 바로 알려 줌 */
  if (r && r.ok && Array.isArray(r.gone) && r.gone.length) { const done = await purgeGone(env, r.gone); if (done.length) await gasPost(env, { action: 'wkGone', code: testTok(env), gone: done }, 20000); }
  return L.sync({ gas: gas && gas.ok ? gas : null, sent: r && r.ok ? Math.min(20, st.alerts.length) : 0 });
}

/* wk3 브이월드 접속 확인(#316 — 브이월드가 구글·GitHub 서버(해외)는 막고 한국 PC 는 됨, 대표 12/12 10:04 확인).
   Workers 의 바깥 호출은 요청을 받은 데이터센터(colo)에서 나감 → 한국에서 열면 보통 ICN(인천). 키 없이 첫 화면·주소 API 응답만 봄(값 없음).
   1분에 한 번만 새로 묻고(데이터센터별 메모리), 결과: colo·요청 나라·첫 화면 HTTP·API HTTP·API 오류 코드(키 없음 오류면 '연결은 됨'). */
let VWP = null;
async function vwProbe(req) {
  const cf = req.cf || {}, now = Date.now();
  if (VWP && now - VWP.t < 60000) return Object.assign({}, VWP.o, { cached: true });
  const hit = async u => { try { const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(10000) }); const t = (await r.text()).slice(0, 4000); return { http: r.status, code: ((t.match(/"code"\s*:\s*"([A-Z_]+)"/) || [])[1]) || '' }; } catch (e) { return { fail: String((e && e.name) || 'error').slice(0, 40) }; } };
  const home = await hit('https://www.vworld.kr/'), api = await hit('https://api.vworld.kr/req/address?service=address&request=getcoord&version=2.0&type=road&format=json&query=' + encodeURIComponent('서울특별시 중구 세종대로 110'));
  const reach = x => x && !x.fail && x.http < 500;
  const o = { ok: true, v: WK_VERSION, colo: String(cf.colo || ''), country: String(cf.country || ''), at: new Date(now + 9 * 3600e3).toISOString().slice(0, 16).replace('T', ' '), home, api, vworld: reach(home) && reach(api) ? 'reachable' : 'blocked' };
  VWP = { t: now, o };
  return o;
}

/* wk11 필지 공시 자료(#493 — 대표 12/21: 공시지가·토지특성·토지이용계획): 구글 서버(미국)에서는 브이월드가 막혀 있어, 한국 사용자가 부르면 가까운 데이터센터(보통 ICN)에서
   브이월드 데이터 API 를 대신 부름. 비밀값 VWORLD_KEY(Cloudflare 대시보드에 대표가 한 번 넣음), 등록 주소 VWORLD_DOMAIN(없으면 github.io). 받은 PNU 는 저장·기록하지 않음.
   GET /vw/land?pnu=19자리 → { ok, colo, feat:{…}, price:[[연도, 원/㎡]], use:[[이름, 포함/저촉]] } · 키가 없으면 { ok:false, why:'nokey' } */
const VW_LAND = { feat: ['getLandCharacteristics', ['stdrYear', 'lndpclAr', 'lndcgrCodeNm', 'prposArea1Nm', 'prposArea2Nm', 'ladUseSittnNm', 'tpgrphHgCodeNm', 'tpgrphFrmCodeNm', 'roadSideCodeNm', 'pblntfPclnd']],
  price: ['getIndvdLandPriceAttr', ['stdrYear', 'pblntfPclnd']], use: ['getLandUseAttr', ['prposAreaDstrcCodeNm', 'cnflcAtNm']] };
async function vwLand(url, env, req) {
  const pnu = String(url.searchParams.get('pnu') || '').replace(/\D/g, '');
  if (pnu.length !== 19) return { ok: false, why: 'pnu' };
  if (!env || !env.VWORLD_KEY) return { ok: false, why: 'nokey' };
  const host = String((env && env.VWORLD_DOMAIN) || 'chrisjangdaejang-ux.github.io');
  const one = async k => { const d = VW_LAND[k]; try {
      const r = await fetch('https://api.vworld.kr/ned/data/' + d[0] + '?key=' + encodeURIComponent(env.VWORLD_KEY) + '&domain=' + encodeURIComponent(host) + '&pnu=' + pnu + '&format=json&numOfRows=50&pageNo=1', { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(8000) });
      if (!r.ok) return { err: 'http' + r.status };
      const j = await r.json(); let arr = null; (function f(o, n) { if (!o || typeof o !== 'object' || n > 4 || arr) return; if (Array.isArray(o.field)) { arr = o.field; return; } Object.keys(o).forEach(x => f(o[x], n + 1)); })(j, 0);
      return { rows: (arr || []).map(x => { const y = {}; d[1].forEach(c => { if (x[c] !== undefined && x[c] !== '') y[c] = x[c]; }); return y; }) };
    } catch (e) { return { err: String((e && e.name) || 'fail').slice(0, 30) }; } };
  const [fe, pr, us] = await Promise.all([one('feat'), one('price'), one('use')]);
  const by = rows => { const m = {}; (rows || []).forEach(x => { const y = String(x.stdrYear || ''); if (y) m[y] = x; }); return Object.keys(m).sort().map(y => m[y]); };
  const f = fe.rows ? by(fe.rows).pop() : null;
  const o = { ok: !!(f || (pr.rows && pr.rows.length) || (us.rows && us.rows.length)), colo: String(((req && req.cf) || {}).colo || ''), err: [fe.err, pr.err, us.err].filter(Boolean) };
  if (f) o.feat = { year: f.stdrYear, area: +f.lndpclAr || null, jimok: f.lndcgrCodeNm || '', zone: [f.prposArea1Nm, f.prposArea2Nm].filter(Boolean).join(', '), use: f.ladUseSittnNm || '', height: f.tpgrphHgCodeNm || '', shape: f.tpgrphFrmCodeNm || '', road: f.roadSideCodeNm || '', lp: +f.pblntfPclnd || null };
  if (pr.rows) o.price = by(pr.rows).map(x => [String(x.stdrYear), +x.pblntfPclnd || null]).filter(x => x[1]).slice(-10);
  if (us.rows) { const m = {}; us.rows.forEach(x => { const k = x.prposAreaDstrcCodeNm; if (k && !m[k]) m[k] = x.cnflcAtNm || ''; }); o.rules = Object.keys(m).slice(0, 30).map(k => [k, m[k]]); }
  if (!o.ok) o.why = o.err.length ? 'blocked' : 'empty';
  return o;
}

/* 필지 경계(대표 12/26 05:20 '지번·도로명·필지 경계'): 브이월드 연속지적도(LP_PA_CBND_BUBUN, 국토교통부 — 공개 공간정보) 한 필지 모양.
   /vw/land 와 같은 비밀값 VWORLD_KEY·한국 데이터센터 조건. 좌표는 경위도 소수 여섯째 자리, 점 400개까지. 받은 PNU 는 저장·기록하지 않음.
   GET /vw/bound?pnu=19자리 → { ok, ring: [[[경도, 위도]…]…] } · 키가 없으면 { ok:false, why:'nokey' } */
async function vwBound(url, env) {
  const pnu = String(url.searchParams.get('pnu') || '').replace(/\D/g, '');
  if (pnu.length !== 19) return { ok: false, why: 'pnu' };
  if (!env || !env.VWORLD_KEY) return { ok: false, why: 'nokey' };
  const host = String((env && env.VWORLD_DOMAIN) || 'chrisjangdaejang-ux.github.io');
  try {
    const r = await fetch('https://api.vworld.kr/req/data?service=data&request=GetFeature&version=2.0&data=LP_PA_CBND_BUBUN&format=json&size=1&page=1&geometry=true&attribute=false&crs=EPSG:4326&attrFilter=' + encodeURIComponent('pnu:=:' + pnu) + '&key=' + encodeURIComponent(env.VWORLD_KEY) + '&domain=' + encodeURIComponent(host), { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) return { ok: false, why: 'http' + r.status };
    const j = await r.json(), f = ((((j || {}).response || {}).result || {}).featureCollection || {}).features || [];
    const g = f[0] && f[0].geometry; if (!g || !Array.isArray(g.coordinates)) return { ok: false, why: 'empty' };
    const polys = g.type === 'MultiPolygon' ? g.coordinates : g.type === 'Polygon' ? [g.coordinates] : [];
    let n = 0; const R = x => Math.round(+x * 1e6) / 1e6;
    const ring = []; polys.forEach(P => (P || []).forEach(rg => { if (n > 400 || !Array.isArray(rg)) return; const pts = rg.slice(0, 400 - n).map(c => [R(c[0]), R(c[1])]); n += pts.length; if (pts.length >= 3) ring.push(pts); }));
    return ring.length ? { ok: true, ring } : { ok: false, why: 'empty' };
  } catch (e) { return { ok: false, why: String((e && e.name) || 'fail').slice(0, 30) }; }
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), origin = req.headers.get('Origin') || '';
    if (req.method === 'OPTIONS') { const k = originKind(origin, env); return new Response(null, { status: k ? 204 : 403, headers: k ? cors(origin) : {} }); }
    if (url.pathname === '/health') return json({ ok: true, v: WK_VERSION, gas: S0.SERVER_VERSION, sha: GAS_SHA.slice(0, 12), key: !!env.OPENAI_API_KEY, test: !!testTok(env), om: omReady(env), tx: !!(env && env.TXB) }, originKind(origin, env) ? origin : '');
    if (req.method === 'POST' && url.pathname === '/chat') {
      try { return await handleChat(req, env, ctx); } catch (e) { return json(fail('server'), originKind(origin, env) ? origin : ''); }
    }
    if (req.method === 'POST' && /^\/hist\/(push|pull|wipe)$/.test(url.pathname)) {
      try { return await handleHist(req, env, url.pathname.slice(6)); } catch (e) { return json(fail('server'), originKind(origin, env) === 'site' ? origin : '', 500); }
    }
    if (req.method === 'POST' && url.pathname === '/hist/audit') return handleAudit(req, env);
    if (req.method === 'POST' && url.pathname === '/hist/gone') return handleGone(req, env);
    if (req.method === 'POST' && url.pathname === '/usage') return handleUsage(req, env);
    if ((req.method === 'GET' || req.method === 'HEAD') && /^\/(tx|silv)\//.test(url.pathname)) return txFile(req, env, ctx, originKind(origin, env) ? cors(origin) : {});   // wk10 보관 거래 파일(읽기 전용)
    if (req.method === 'GET' && url.pathname === '/vwprobe') return json(await vwProbe(req), '');   // wk3 공개(값·키 없음)
    if (req.method === 'GET' && url.pathname === '/vw/bound') return json(await vwBound(url, env), originKind(origin, env) ? origin : '');   // 필지 경계(연속지적도)
    if (req.method === 'GET' && url.pathname === '/vw/land') return json(await vwLand(url, env, req), originKind(origin, env) ? origin : '');   // wk11 필지 공시 자료(한국 데이터센터에서 브이월드)
    return json(fail('notfound'), '', 404);
  },
  async scheduled(ev, env, ctx) {
    ctx.waitUntil(syncOnce(env).catch(() => null));
    if (omReady(env)) ctx.waitUntil(morning(env, ev && ev.scheduledTime || Date.now(), { dailyNow: Date.now, dailyArm: () => env.LEDGER.get(env.LEDGER.idFromName('daily-send'), { locationHint: env.LEDGER_HINT || 'apac' }).dailyArm() }).then(r => { if (r && (r.act !== 'skip' || r.dy && r.dy.act !== 'skip')) console.log('om', JSON.stringify(r)); }).catch(e => console.log('om-err', String(e && e.message || e).slice(0, 80))));   // 대표 아침 비서톡 08:00 직접 발송·07:00 점검(대표 12/18)
    if (omReady(env)) ctx.waitUntil(omTest(env, ev && ev.scheduledTime || Date.now()).then(r => { if (r && r.act !== 'skip') console.log('omt', JSON.stringify(r)); }).catch(e => console.log('omt-err', String(e && e.message || e).slice(0, 80))));   // wk7 대표 휴대폰 시험 알림(요청이 있을 때만)
    if (omReady(env)) ctx.waitUntil(omAckCheck(env, ev && ev.scheduledTime || Date.now()).then(r => { if (r && r.act !== 'skip') console.log('oma', JSON.stringify(r)); }).catch(e => console.log('oma-err', String(e && e.message || e).slice(0, 80))));   // wk9 기기 수신 확인 점검(08:00~10:59)
    if (omReady(env)) ctx.waitUntil(replies(env, ev && ev.scheduledTime || Date.now()).then(r => { if (r && r.act === 'send') console.log('rp', JSON.stringify(r)); }).catch(e => console.log('rp-err', String(e && e.message || e).slice(0, 80))));   // 고객 제보 회신(engine #410)
  }
};
