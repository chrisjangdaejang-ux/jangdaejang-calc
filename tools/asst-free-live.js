/* 내 비서 상담형 질문 — 운영(또는 BASE) 화면에서 사용자처럼 실제 AI 로 묻고 답·시간·비용을 모음(대표 12/22 10:19 '챗지피티 답변을 수치 빼고 그대로')
   실제 AI 호출(action=llm·llmStatus·새 AI 상담 서버)만 통과, 나머지 쓰기·결제·웹 매물 검색은 prodGuard 가 가짜 응답으로 막음. CI 에서는 돌리지 않음(-test.js 아님).
   실행: NODE_USE_ENV_PROXY=1 node tools/asst-free-live.js 질문.json 결과.json [--shot=제주질문id:경로.png] [--cap=3000]
   질문.json: [{ id, qs: ['첫 질문', '이어 묻기', …] }]  · 환경 BASE(기본 운영 주소)·CONC(동시 화면, 기본 3)·W(화면 폭, 기본 412)·LOCAL(저장소 경로 — 화면 파일만 이 판으로)·DUMP(폴더 — AI 요청 본문 저장)·V2(1이면 답변 파이프라인 v2) */
'use strict';
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/npm-tools/node_modules/playwright')); }
const L = require('./e2e/lib');
const fs = require('fs');
const BASE = process.env.BASE || 'https://chrisjangdaejang-ux.github.io/jangdaejang-calc/';
const argv = process.argv.slice(2), opt = {}; argv.filter(a => /^--/.test(a)).forEach(a => { const m = /^--([a-z]+)=(.*)$/.exec(a); if (m) opt[m[1]] = m[2]; });
const [inp, outp] = argv.filter(a => !/^--/.test(a));
const SETS = JSON.parse(fs.readFileSync(inp, 'utf8'));
const CAP = +(opt.cap || 3000), W = +(process.env.W || 412);
const shot = opt.shot ? { id: opt.shot.split(':')[0], path: opt.shot.split(':').slice(1).join(':') } : null;
let spent = 0;
/* 읽기만 하는 조회(GET)는 진짜 서버로 — 지번 주소 검색(landAddr)이 가짜 응답이라 '회진리 산 23번지'가 시험에서만 '주소를 찾지 못했어요'(12/24 v2 매트릭스) */
const READ_ONLY = { landAddr: 1 };
async function guard(ctx) {
  await L.prodGuard(ctx);
  /* 나중에 건 길이 먼저: 실제 AI 상담(llm·llmStatus)만 진짜 서버로, 나머지는 prodGuard 가짜 응답 */
  await ctx.route(/script\.google(usercontent)?\.com\/macros\//, async route => {
    const req = route.request(); let b = {};
    try { b = req.method() === 'POST' ? JSON.parse(req.postData() || '{}') : Object.fromEntries(new URL(req.url()).searchParams); } catch (e) {}
    if (b.action === 'llm' || b.action === 'llmStatus' || (req.method() === 'GET' && (b.action === 'ping' || READ_ONLY[b.action]))) return route.continue();
    return route.fallback();
  });
}
const INIT = v2 => {
  try { localStorage.setItem('jdj_asst_seen', '1'); localStorage.setItem('jdj_v2', v2 ? '1' : '0'); if (v2 === 'base') { localStorage.setItem('jdj_v2', '1'); localStorage.setItem('jdj_ai_runner', '1'); localStorage.setItem('jdj_v2_notools', '1'); localStorage.setItem('jdj_assistant_preview', '1'); } } catch (e) {}   // V2=base: 도구 없는 같은 모델(일반 AI 기준답)   // V2=1: 답변 파이프라인 v2 로(대표 12/24 08:49)
  window.__TR = [];
  let H, H2;
  /* v2 도 같은 기록(__TR) — v2: 1 표시 */
  Object.defineProperty(window, 'JDJ_ASST_V2', { configurable: true, get() { return H2; }, set(v) {
    H2 = v; if (!v || !v.create || v.__w) return; const c0 = v.create; v.__w = 1;
    v.create = function (o) { const h = c0.call(this, o), h0 = h.handle; h.handle = async function (t, s, i) { const t0 = Date.now(); const r = await h0.call(this, t, s, i);
      try { const tr = (r && r.trace) || {}; window.__TR.push({ v2: tr.v2 ? 1 : 0, v2fb: tr.v2fb || '', v2try: tr.v2try || undefined, t: String(t).slice(0, 80), ms: Date.now() - t0, live: !!tr.live, won: tr.won || 0, model: tr.model || '', tools: tr.tools || [], rounds: tr.rounds || 0, fixed: tr.fixed || 0, dropped0: (tr.dropped0 || []).map(d => d.n), fb: (r && r.fallback) || '', first: tr.lat && tr.lat.first || null, lt: tr.lat ? { tool: tr.lat.tool || 0, srv: tr.lat.srv || [] } : null }); } catch (e) {}
      return r; }; return h; };
  } });
  Object.defineProperty(window, 'JDJ_HYBRID', { configurable: true, get() { return H; }, set(v) {
    H = v; if (!v || !v.create || v.__w) return; const c0 = v.create; v.__w = 1;
    v.create = function (o) { const h = c0.call(this, o), h0 = h.handle; h.handle = async function (t, s, i) { const t0 = Date.now(); const r = await h0.call(this, t, s, i);
      try { const tr = (r && r.trace) || {}; window.__TR.push({ t: String(t).slice(0, 80), ms: Date.now() - t0, live: !!tr.live, won: tr.won || 0, model: tr.model || '', tools: tr.tools || [], rounds: tr.rounds || 0, fixed: tr.fixed || 0, dropped0: (tr.dropped0 || []).map(d => d.n), fb: (r && r.fallback) || '', consult: tr.consult || 0, first: tr.lat && tr.lat.first || null, lt: tr.lat ? { tool: tr.lat.tool || 0, srv: tr.lat.srv || [] } : null }); } catch (e) {}
      return r; }; return h; };
  } });
};
(async () => {
  const b = await chromium.launch();
  const out = [];
  const conc = +(process.env.CONC || 3);
  let idx = 0;
  async function worker() {
    while (idx < SETS.length) {
      if (spent >= CAP) { process.stderr.write('비용 상한 도달 — 멈춤\n'); return; }
      const S = SETS[idx++];
      const ctx = await b.newContext({ viewport: { width: W, height: 915 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
      await guard(ctx);
      /* LOCAL=저장소 경로: 운영 화면(같은 주소 — 실제 AI 연결 그대로)에서 assets/·assistant/ 파일만 이 저장소 판으로 바꿔 끼워 병합 전 확인 */
      /* RENT_DELAY(ms): 구 전월세 파일을 늦게 받게 해 '먼저 보여 주고 나머지 이어 붙이기'를 운영 화면에서 시험(느린 휴대폰 망 흉내) */
      if (+process.env.RENT_DELAY > 0) await ctx.route(/\/data\/rent\/\d{5}\.json/, async route => { await new Promise(r => setTimeout(r, +process.env.RENT_DELAY)); return route.continue(); });
      if (process.env.LOCAL) await ctx.route(u => u.href.startsWith(BASE) && /\/(assets|assistant)\//.test(u.pathname), async route => {
        const rel = decodeURIComponent(new URL(route.request().url()).pathname.slice(new URL(BASE).pathname.length)).replace(/\/$/, '/index.html');
        const f = require('path').join(process.env.LOCAL, rel);
        if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return route.fallback();
        const ct = /\.js$/.test(f) ? 'application/javascript' : /\.css$/.test(f) ? 'text/css' : /\.json$/.test(f) ? 'application/json' : /\.html$/.test(f) ? 'text/html' : 'application/octet-stream';
        return route.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': ct + '; charset=utf-8', 'cache-control': 'no-store' } });
      });
      const p = await ctx.newPage(); const errs = [];
      /* DUMP=폴더: 실제 AI 에 보낸 요청 본문(도구 결과·미리 계산 포함)을 파일로 — 틀린 답의 원인 찾기 */
      if (process.env.DUMP) { let k = 0; p.on('request', rq => { try { if (rq.method() === 'POST' && /workers\.dev|script\.google/.test(rq.url())) { const f = require('path').join(process.env.DUMP, `${S.id}-${++k}.json`); fs.writeFileSync(f, rq.postData() || ''); rq.response().then(rs => rs && rs.text()).then(tx => { if (tx) fs.writeFileSync(f.replace(/\.json$/, '.res.txt'), tx); }).catch(() => {}); } } catch (e) {} }); }
      p.on('pageerror', x => errs.push(String(x.message).slice(0, 160)));
      await p.addInitScript(INIT, process.env.V2 === 'base' ? 'base' : process.env.V2 === '1');
      const rec = { id: S.id, turns: [], errs };
      try {
        await p.goto(BASE + 'assistant/', { waitUntil: 'load', timeout: 60000 });
        await p.waitForSelector('#gcIn', { timeout: 30000 });
        await p.waitForTimeout(2500);
        for (const q of S.qs) {
          const n0 = await p.evaluate(() => document.querySelectorAll('#chat .gb.bot').length), k0 = await p.evaluate(() => window.__TR.length);
          await p.fill('#gcIn', q); await p.press('#gcIn', 'Enter');
          const t0 = Date.now(); let tx = '', last = '', stable = 0, firstAt = 0;
          for (let i = 0; i < 420; i++) {
            await p.waitForTimeout(350);
            tx = await p.evaluate(n => Array.from(document.querySelectorAll('#chat .gb.bot')).slice(n).map(x => x.innerText.replace(/[ \t]+/g, ' ')).join('\n/ '), n0).catch(() => '');
            const busy = await p.evaluate(() => !!document.querySelector('#chat .atyp')).catch(() => false);
            if (!firstAt && tx.replace(/\s/g, '').length > 40) firstAt = Date.now() - t0;
            if (tx && tx === last && !busy) { if (++stable >= 5) break; } else stable = 0;
            last = tx;
          }
          const ms = Date.now() - t0 - 5 * 350;
          /* 먼저 보여 주고 나머지 이어 붙이기(대표 12/25): '불러오는 중' 줄이 있으면 사라질 때까지(최대 150초) 기다려 바뀐 글·표를 함께 기록 */
          let later = null;
          if (/나머지 지역 자료를 불러오는 중이에요/.test(tx)) { const aFirst = tx, l0 = Date.now(); let tx2 = tx;
            for (let i = 0; i < 300 && /나머지 지역 자료를 불러오는 중이에요/.test(tx2); i++) { await p.waitForTimeout(500); tx2 = await p.evaluate(n => Array.from(document.querySelectorAll('#chat .gb.bot')).slice(n).map(x => x.innerText.replace(/[ \t]+/g, ' ')).join('\n/ '), n0).catch(() => tx2); }
            later = { ms: Date.now() - l0, done: !/나머지 지역 자료를 불러오는 중이에요/.test(tx2), first: aFirst.slice(0, 3000) }; tx = tx2; }
          const tr = await p.evaluate(k => window.__TR.slice(k), k0);
          const won = tr.reduce((a, x) => a + (+x.won || 0), 0); spent += won;
          const btns = await p.evaluate(n => Array.from(document.querySelectorAll('#chat .gb.bot')).slice(n).map(x => Array.from(x.querySelectorAll('.ac a, .ac button')).map(a => a.innerText.trim())).flat(), n0);
          const more = await p.evaluate(n => Array.from(document.querySelectorAll('#chat .gb.bot')).slice(n).some(x => /설명 더 보기/.test(x.innerText)), n0);
          /* 화면 점검(대표 12/22 22:08 ⑦): 가로 넘침(412px)·표·그래프·접힌 칸 수 · 구조화 답(answer-schema) 숫자가 화면에 다 있는지 */
          const ui = await p.evaluate(n => { const b = Array.from(document.querySelectorAll('#chat .gb.bot')).slice(n), de = document.documentElement;
            const wide = b.filter(x => x.scrollWidth > x.clientWidth + 2 && !x.querySelector('.hy-tw')).length;
            return { ovf: de.scrollWidth > de.clientWidth + 1, wide, tables: b.reduce((a, x) => a + x.querySelectorAll('table').length, 0), charts: b.reduce((a, x) => a + x.querySelectorAll('.hy-chart').length, 0), details: b.reduce((a, x) => a + x.querySelectorAll('details:not([open])').length, 0), cards: b.reduce((a, x) => a + x.querySelectorAll('.hy:not(.hy-a)').length, 0) }; }, n0).catch(() => null);
          rec.turns.push({ q, a: tx.slice(0, 6000), ms, firstAt, won: Math.round(won * 100) / 100, tr, btns, more, ui, later: later || undefined });
          process.stderr.write(`  ${S.id} ${(ms / 1000).toFixed(1)}s ${won.toFixed(1)}원 ${tx.length}자 — ${q.slice(0, 30)}\n`);
        }
        if (shot && shot.id === S.id) {
          await p.evaluate(() => { const b = Array.from(document.querySelectorAll('#chat .gb.bot')); const x = b[b.length - 1]; if (x) x.scrollIntoView({ block: 'start' }); });
          await p.waitForTimeout(600);
          const bx = await p.evaluate(() => { const me = Array.from(document.querySelectorAll('#chat .gb')).filter(x => !x.classList.contains('bot')).pop(); const r = (me || document.body).getBoundingClientRect(); return Math.max(0, r.top + window.scrollY - 10); });
          await p.screenshot({ path: shot.path, fullPage: true });
          rec.shot = shot.path; rec.shotTop = bx;
        }
      } catch (e) { rec.err = String(e.message).slice(0, 200); }
      out.push(rec); process.stderr.write(`. ${S.id} (누적 ${spent.toFixed(1)}원)\n`);
      fs.writeFileSync(outp, JSON.stringify(out, null, 1));
      await ctx.close();
    }
  }
  await Promise.all(Array.from({ length: conc }, worker));
  await b.close();
  fs.writeFileSync(outp, JSON.stringify(out, null, 1));
  console.log('끝 — 세트 ' + out.length + ' · 비용 약 ' + spent.toFixed(1) + '원');
})();
