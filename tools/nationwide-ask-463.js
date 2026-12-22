/* calc #463 전국 시군구 × 유형 질문 대조(운영 화면, 사용자처럼 연속 질문) — 시·도마다 2개 시군구(아파트 거래 많은 곳·중간 곳) + 대표 예시 지역 × 11개 유형, 일부 이어 묻기.
   AI 꺼짐(규칙 길잡이) 경로 · 쓰기·결제·실제 AI 호출은 prodGuard 로 막음(비용 0). CI 에서는 돌리지 않음(파일 이름이 -test.js 아님).
   실행: NODE_USE_ENV_PROXY=1 node tools/nationwide-ask-463.js [질문.json] [결과.json]   (BASE=다른 주소, CONC=동시 화면 수)
   채점: python3 tools/nationwide-463/grade.py 결과.json 채점.json */
/* 운영 AI 비서(AI 꺼짐 = 규칙 길잡이) 연속 질문 — 입력: JSON [{id, qs:[...]}] 경로, 출력 JSON */
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/npm-tools/node_modules/playwright')); }
const L = require('./e2e/lib');
const fs = require('fs');
const BASE = process.env.BASE || 'https://chrisjangdaejang-ux.github.io/jangdaejang-calc/';
const inp = process.argv[2] || require('path').join(__dirname, 'nationwide-463', 'questions.json'), outp = process.argv[3] || '/tmp/nationwide-463-out.json';
const SETS = JSON.parse(fs.readFileSync(inp, 'utf8'));
async function guard(ctx) {
  await L.prodGuard(ctx);
  await ctx.route(/script\.google(usercontent)?\.com\/macros\//, async route => { let b = {}; try { b = JSON.parse(route.request().postData() || '{}'); } catch (e) {} if (b.action === 'llmStatus') return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ ok: true, live: false, why: 'nokey' }) }); if (b.action === 'llm' || b.action === 'llmEval') return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ ok: false, why: 'nokey' }) }); return route.fallback(); });
  await ctx.route(/workers\.dev/, r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ ok: false, why: 'nokey' }) }));
}
(async () => {
  const b = await chromium.launch();
  const out = [];
  const conc = +(process.env.CONC || 4);
  let idx = 0;
  async function worker() {
    while (idx < SETS.length) {
      const S = SETS[idx++];
      const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
      await guard(ctx);
      const p = await ctx.newPage(); const errs = [];
      p.on('pageerror', x => errs.push(String(x.message).slice(0, 160)));
      const rec = { id: S.id, turns: [], errs };
      try {
        await p.addInitScript(() => { try { localStorage.setItem('jdj_assistant_preview', '1'); } catch (e) {} });
        await p.goto(BASE + 'assistant/', { waitUntil: 'load', timeout: 60000 });
        await p.waitForSelector('#chat textarea, #chat input[type="text"]', { timeout: 30000 });
        for (const q of S.qs) {
          const n0 = await p.evaluate(() => document.querySelectorAll('#chat .gb.bot').length);
          const inp = await p.$('#chat textarea, #chat input[type="text"]');
          await inp.fill(q); await inp.press('Enter');
          let tx = '', last = '', stable = 0;
          for (let i = 0; i < 100; i++) {
            await p.waitForTimeout(300);
            tx = await p.evaluate(n => Array.from(document.querySelectorAll('#chat .gb.bot')).slice(n).map(b => b.innerText.replace(/\s+/g, ' ')).join(' / '), n0).catch(() => '(이동: ' + p.url() + ')');
            if (tx && tx === last && !/찾는 중|불러오는 중|계산 중|확인하고 있어요|준비하고 있어요|이해하는 중|살펴보는 중|모으는 중/.test(tx)) { if (++stable >= 6) break; } else stable = 0;
            last = tx;
          }
          rec.turns.push({ q, a: tx.slice(0, 2500) });
        }
      } catch (e) { rec.err = String(e.message).slice(0, 200); }
      out.push(rec); process.stderr.write(`. ${S.id}\n`);
      await ctx.close();
    }
  }
  await Promise.all(Array.from({ length: conc }, worker));
  await b.close();
  fs.writeFileSync(outp, JSON.stringify(out, null, 1));
})();
