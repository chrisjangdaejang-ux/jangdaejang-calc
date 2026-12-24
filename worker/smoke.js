/* 배포 직후 확인(.github/workflows/worker-deploy.yml): 두 AI 시험 토큰으로 실시간 답 1번 + wk4 일반 공개(코드 없음) 상태·답 1번(GPT-6 Luna, 합쳐 약 2~4원) — 첫 글자·완료 시간·정상 여부만 출력(질문·답 글은 출력 안 함).
   실행: AI_TEST_TOKEN=… node worker/smoke.js https://jipyebo-ai.<계정>.workers.dev */
'use strict';
const LLM = require('../assets/llm-gateway.js');
/** 새 서버 /chat 한 번(실시간 답) → 끝 결과(done) */
async function sse(url, body) {
  const r = await fetch(url + '/chat', { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8', Origin: 'https://chrisjangdaejang-ux.github.io' }, body: JSON.stringify(body), signal: AbortSignal.timeout(60000) });
  if (!/event-stream/.test(r.headers.get('content-type') || '')) return await r.json().catch(() => ({ ok: false, why: 'http' + r.status }));
  const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '', done = null;
  for (;;) { const x = await rd.read(); if (x.done) break; buf += dec.decode(x.value, { stream: true }); const m = /event: done\ndata: (.*)\n/.exec(buf); if (m) { done = JSON.parse(m[1]); } }
  return done || { ok: false, why: 'nodone' };
}
/** v2 실제 도구 왕복: 화면과 같은 llm-gateway(mode v2) + 집예보 도구(assistant-tools · 세금 엔진) */
async function v2Smoke(url, tok) {
  const AT = require('../assets/assistant-tools.js'), E = { T: require('../tax/tax-engine.js'), ADJ: require('../tax/adjusted-areas.js'), today: new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10) };
  const gw = LLM.create({ on: true, provider: 'server', code: tok, dev: 'smokev2' + Date.now().toString(36), post: b => sse(url, Object.assign({ ca: 1 }, b)) });
  const t0 = Date.now(), used = [];
  let r = null; try { r = await gw.chat({ mode: 'v2', text: '서울 강남구 상가 12억 사면 취득세 얼마야?', turns: [], pending: null, tools: AT.NAMES, today: E.today, hq: '', known: '', ctab: '', pre: [] },
    async (name, args) => { const o = await AT.run({ id: 'v2s', tool: name, args: args || {} }, E).catch(() => ({ ok: false, why: 'fail' })); used.push({ name, o }); return o; }); } catch (e) { r = { ok: false, why: 'err' }; }
  const tools = used.map(x => x.name), acq = used.find(x => x.name === 'acq_tax' && x.o && x.o.ok), ms = Date.now() - t0;
  if (!r || !r.ok) return { ok: false, why: (r && r.why) || 'fail', tools, ms };
  if (!acq) return { ok: false, why: 'acq_tax 미호출', tools, ms };
  const total = AT.won(acq.o.value.total);
  if (String(r.text || '').indexOf(total) < 0) return { ok: false, why: '답에 도구 합계(' + total + ') 없음', tools, ms };
  return { ok: true, tools, ms };
}
(async () => {
  const url = String(process.argv[2] || '').replace(/\/+$/, ''), tok = String(process.env.AI_TEST_TOKEN || '');
  if (!/^https:\/\/[a-z0-9.-]+\.workers\.dev$/.test(url) || tok.length < 24) { console.log('주소·시험 토큰이 없어요'); process.exit(2); }
  const body = { action: 'llm', kind: 'chat', tier: 'luna', round: 1, code: tok, dev: 'smoke' + Date.now().toString(36), ca: 1, tools: LLM.toolDefs(), start: { text: '전세가율이 뭐예요? 한 문장으로요.', turns: [], today: new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10) } };
  const t0 = Date.now();
  const r = await fetch(url + '/chat', { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8', Origin: 'https://chrisjangdaejang-ux.github.io' }, body: JSON.stringify(body), signal: AbortSignal.timeout(60000) });
  if (!/event-stream/.test(r.headers.get('content-type') || '')) { const j = await r.json().catch(() => ({})); console.log('실시간 답이 아니에요:', j.why || r.status); process.exit(1); }
  const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '', first = null, done = null;
  for (;;) { const x = await rd.read(); if (x.done) break; buf += dec.decode(x.value, { stream: true }); if (first == null && /event: (d|done)\n/.test(buf)) first = Date.now() - t0; const m = /event: done\ndata: (.*)\n/.exec(buf); if (m) done = JSON.parse(m[1]); }
  console.log(`확인: ${done && done.ok ? '정상' : '실패 ' + (done && done.why)} · 단계 ${done && done.step} · 첫 글자 ${first}ms · 완료 ${Date.now() - t0}ms · 약 ${done && done.won}원`);
  if (!(done && done.ok)) process.exit(1);
  /* v2 한 경로(mode v2 · LLM_SYS_V2) 실제 도구 왕복 + 수치 확인(독립 검토 12/24 — 스모크가 v2 도구 왕복을 보지 않던 것): 상가 12억 취득세 →
     AI 가 acq_tax 를 부르고(이 컴퓨터에서 집예보 세금 엔진으로 계산) 답에 도구 숫자(합계)가 그대로 있는지. Luna 2왕복 약 1~2원 */
  { const V2S = await v2Smoke(url, tok); console.log(`v2 확인: ${V2S.ok ? '정상' : '실패 ' + V2S.why} · 도구 ${V2S.tools.join('·') || '-'} · ${V2S.ms}ms`); if (!V2S.ok) process.exit(1); }
  /* wk4 일반 공개(코드 없는 방문자) — 상태 확인 + 실시간 답 1번(Luna, 약 1원). 대표가 LLM_PUBLIC=0 으로 꺼 두었으면 nocode 가 맞는 결과 */
  const dv = 'smokepub' + Date.now().toString(36), O = { 'Content-Type': 'text/plain;charset=utf-8', Origin: 'https://chrisjangdaejang-ux.github.io' };
  const st = await (await fetch(url + '/chat', { method: 'POST', headers: O, body: JSON.stringify({ action: 'llmStatus', code: '', dev: dv }), signal: AbortSignal.timeout(20000) })).json().catch(() => ({}));
  if (st.why === 'nocode') { console.log('일반 공개: 꺼짐(LLM_PUBLIC=0) — 새 서버도 nocode, 화면은 구글 서버로'); process.exit(0); }
  const t1 = Date.now(), r2 = await fetch(url + '/chat', { method: 'POST', headers: O, body: JSON.stringify(Object.assign({}, body, { code: '', dev: dv })), signal: AbortSignal.timeout(60000) });
  let b2 = '', f2 = null, d2 = null;
  if (/event-stream/.test(r2.headers.get('content-type') || '')) { const rd2 = r2.body.getReader(), dc2 = new TextDecoder(); for (;;) { const x = await rd2.read(); if (x.done) break; b2 += dc2.decode(x.value, { stream: true }); if (f2 == null && /event: (d|done)\n/.test(b2)) f2 = Date.now() - t1; const m = /event: done\ndata: (.*)\n/.exec(b2); if (m) d2 = JSON.parse(m[1]); } }
  else d2 = await r2.json().catch(() => ({ why: r2.status }));
  console.log(`일반 공개 확인: 상태 ${st.live ? 'live' : '꺼짐 ' + st.why}${st.pub ? '·pub' : ''} · 답 ${d2 && d2.ok ? '정상' : '실패 ' + (d2 && d2.why)} · 모델 ${d2 && d2.tier} · 첫 글자 ${f2}ms · 완료 ${Date.now() - t1}ms`);
  process.exit(st.live && st.pub === 1 && d2 && d2.ok && d2.tier === 'luna' ? 0 : 1);
})().catch(e => { console.log('확인 오류:', String(e && e.message).slice(0, 100)); process.exit(1); });
