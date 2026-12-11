/* 배포 직후 확인(.github/workflows/worker-deploy.yml): 두 AI 시험 토큰으로 실시간 답 1번(GPT-6 Luna, 약 1~3원) — 첫 글자·완료 시간·정상 여부만 출력(질문·답 글은 출력 안 함).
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
  process.exit(done && done.ok ? 0 : 1);
})().catch(e => { console.log('확인 오류:', String(e && e.message).slice(0, 100)); process.exit(1); });
