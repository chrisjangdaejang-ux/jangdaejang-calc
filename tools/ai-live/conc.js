/* 기존 구글 서버 ↔ 새 AI 상담 서버 동시 접속·속도 비교(대표 2026-12-10 19:08 ⑧ — engine 47 문서 24장).
   같은 질문 묶음을 두 서버에 똑같이 N개 동시에 보내 첫 글자 시간·완료 시간(중간값·95%)·정상률·비용을 잼. 화면 없이 서버만(브라우저 시간 빼고 서버 차이만 봄).
   비용: 질문 1개 = 도구 고르기 1번(GPT-6 Luna, 약 1~3원) → 20동시 × 2서버 ≈ 120원 안팎. 서버가 '두 AI 시험' 몫으로 셈.
   실행(Actions '실제 AI 시험' conc 입력 또는 손으로): AI_TEST_TOKEN=… node tools/ai-live/conc.js --wk=https://jipyebo-ai.….workers.dev --n=20 --out=out */
'use strict';
const fs = require('fs'), path = require('path');
const LLM = require('../../assets/llm-gateway.js');
const { args } = require('./run.js');
const SITE = 'https://chrisjangdaejang-ux.github.io';
const QS = ['전세가율이 뭐예요?', '은마아파트 최근 매매 시세 알려줘', '연봉 6천인데 대출 얼마나 받을 수 있어?', '1주택자가 집 팔 때 양도세 비과세 조건', '청약 가점은 어떻게 계산해?'];

function wkUrl() { const m = /AI_WORKER_URL: '([^']*)'/.exec(fs.readFileSync(path.join(__dirname, '..', '..', 'assets', 'config.js'), 'utf8')); return m ? m[1] : ''; }
function gasUrl() { const m = /const API = '([^']+)'/.exec(fs.readFileSync(path.join(__dirname, '..', '..', 'assets', 'agents.js'), 'utf8')); return m ? m[1] : ''; }
function body(code, i, q) {
  return { action: 'llm', kind: 'chat', tier: 'luna', round: 1, code, dev: ('conc' + i + 'x' + Date.now().toString(36)).replace(/[^a-z0-9]/g, '').slice(0, 24).padEnd(12, '0'), ca: 1, tools: LLM.toolDefs(),
    start: { text: q, turns: [], today: new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10) } };
}
async function wk(url, b) {
  const t0 = Date.now();
  try {
    const r = await fetch(url.replace(/\/+$/, '') + '/chat', { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8', Origin: SITE }, body: JSON.stringify(b), signal: AbortSignal.timeout(90000) });
    if (!/event-stream/.test(r.headers.get('content-type') || '')) { const j = await r.json(); return { ok: false, why: j.why || 'http' + r.status, first: null, total: Date.now() - t0 }; }
    const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '', first = null, done = null;
    for (;;) { const x = await rd.read(); if (x.done) break; buf += dec.decode(x.value, { stream: true }); if (first == null && /event: (d|done)\n/.test(buf)) first = Date.now() - t0; const m = /event: done\ndata: (.*)\n/.exec(buf); if (m) done = JSON.parse(m[1]); }
    return { ok: !!(done && done.ok), why: done ? done.why || '' : 'cut', step: done && done.step, first, total: Date.now() - t0, won: done && +done.won || 0 };
  } catch (e) { return { ok: false, why: 'net', first: null, total: Date.now() - t0 }; }
}
async function gas(url, b) {
  const t0 = Date.now();
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(b), redirect: 'follow', signal: AbortSignal.timeout(90000) });
    const j = await r.json(), ms = Date.now() - t0;
    return { ok: !!j.ok, why: j.why || '', step: j.step, first: ms, total: ms, won: +j.won || 0 };   // 구글 서버는 다 만든 뒤 한 번에 → 첫 글자 = 완료
  } catch (e) { return { ok: false, why: 'net', first: null, total: Date.now() - t0 }; }
}
const pct = (xs, p) => { const s = xs.filter(x => x != null).sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : null; };
function sum(rows) {
  return { n: rows.length, ok: rows.filter(r => r.ok).length, rate: Math.round(rows.filter(r => r.ok).length / Math.max(1, rows.length) * 100), first50: pct(rows.map(r => r.first), 0.5), first95: pct(rows.map(r => r.first), 0.95),
    total50: pct(rows.map(r => r.total), 0.5), total95: pct(rows.map(r => r.total), 0.95), won: Math.round(rows.reduce((a, r) => a + (r.won || 0), 0) * 10) / 10, why: rows.filter(r => !r.ok).map(r => r.why).slice(0, 10) };
}
async function main() {
  const o = args(process.argv.slice(2)), TOKEN = String(process.env.AI_TEST_TOKEN || '').trim(), n = Math.max(1, Math.min(50, +o.n || 20)), out = path.resolve(o.out || 'out');
  if (TOKEN.length < 24) { console.log('AI_TEST_TOKEN 이 없어요'); process.exitCode = 2; return; }
  fs.mkdirSync(out, { recursive: true });
  require('./pii-mask.js').install({ out, raw: path.join(out, '..', 'ai-live-raw') });   // 12/27 공개 가지·로그에 실지번 안 남게
  const res = {};
  /* 1) 하나씩(평소 속도) 5개 → 2) n개 동시 — 두 서버 번갈아(같은 시간대 조건) */
  for (const [name, fn, url] of [['gas', gas, gasUrl()], ['worker', wk, o.wk || wkUrl()]]) {
    if (!url) { res[name] = { skip: 'no url' }; continue; }
    const seq = []; for (let i = 0; i < QS.length; i++) seq.push(await fn(url, body(TOKEN, i, QS[i])));
    const t0 = Date.now(), con = await Promise.all(Array.from({ length: n }, (_, i) => fn(url, body(TOKEN, 100 + i, QS[i % QS.length]))));
    res[name] = { seq: sum(seq), conc: Object.assign(sum(con), { wall: Date.now() - t0 }) };
  }
  const s = x => x == null ? '-' : (x / 1000).toFixed(2) + '초';
  const line = (k, r) => r.skip ? `| ${k} | 건너뜀(${r.skip}) |||||` : `| ${k} 하나씩 | ${r.seq.ok}/${r.seq.n} | ${s(r.seq.first50)} · ${s(r.seq.first95)} | ${s(r.seq.total50)} · ${s(r.seq.total95)} | ${r.seq.won}원 |\n| ${k} ${n}동시 | ${r.conc.ok}/${r.conc.n} | ${s(r.conc.first50)} · ${s(r.conc.first95)} | ${s(r.conc.total50)} · ${s(r.conc.total95)} | ${r.conc.won}원 |`;
  const md = [`# 서버 비교(첫 도구 고르기 1번 — 같은 질문) ${new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 16).replace('T', ' ')} KST`, '', '| 서버 | 정상 | 첫 글자 중간값 · 95% | 완료 중간값 · 95% | 비용 |', '|---|---|---|---|---|', line('기존 구글', res.gas), line('새 Workers', res.worker), '',
    '- 구글 서버는 답을 다 만든 뒤 한 번에 보내서 첫 글자 = 완료. 새 서버는 글이 만들어지는 대로 흘려보냄.', `- 실패 이유: 구글 ${JSON.stringify((res.gas.conc || {}).why || [])} · 새 서버 ${JSON.stringify((res.worker.conc || {}).why || [])}`].join('\n');
  fs.writeFileSync(path.join(out, 'conc.json'), JSON.stringify(res, null, 1)); fs.writeFileSync(path.join(out, 'conc.md'), md);
  if (process.env.GITHUB_STEP_SUMMARY) try { fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, '\n' + md + '\n'); } catch (e) {}
  console.log(md);
}
module.exports = { sum, pct, body };
if (require.main === module) main().catch(e => { console.log('비교 오류: ' + String(e && e.message || e).slice(0, 200)); process.exitCode = 1; });
