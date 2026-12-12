/* 배포 직후 확인(.github/workflows/worker-deploy.yml): 두 AI 시험 토큰으로 실시간 답 1번 + wk4 일반 공개(코드 없음) 상태·답 1번(GPT-6 Luna, 합쳐 약 2~4원) — 첫 글자·완료 시간·정상 여부만 출력(질문·답 글은 출력 안 함).
   실행: AI_TEST_TOKEN=… node worker/smoke.js https://jipyebo-ai.<계정>.workers.dev */
'use strict';
const LLM = require('../assets/llm-gateway.js');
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
