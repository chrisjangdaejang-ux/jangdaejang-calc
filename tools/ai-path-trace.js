/* engine #333 완료 기준 2 — 호출 추적 시험: 실제 AI 가 켜진 내 비서 화면에서 사람이 적은 자연어는 어떤 상태(이어 묻기·후보 단추 뒤·길잡이가 묻는 중·조건 찾기)든
   외부 AI(새 AI 상담 서버 chat)가 먼저 이해하고, 로컬 코드는 도구로만 쓰이는지 화면에서 확인. AI 응답은 가짜(비용 0원) — 'fail' 차례는 서버 오류를 흉내 내 장애 예외 경로를 확인.
   실행: node tools/ai-path-trace.js [결과.json]   환경 BASE(기본 운영)·LOCAL(저장소 경로 — assets/·assistant/ 를 이 판으로)
   판정: ok 차례마다 ① chat 요청 1번 이상 ② 혼합 비서(handle) 호출 ③ 그 차례의 새 비서 말풍선에 가짜 AI 답 표식이 있고, 표식 없는 로컬 말풍선이 그보다 앞에 없음 */
'use strict';
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/npm-tools/node_modules/playwright')); }
const L = require('./e2e/lib');
const fs = require('fs'), path = require('path');
const BASE = process.env.BASE || 'https://chrisjangdaejang-ux.github.io/jangdaejang-calc/';
const MARK = '가짜AI답';
/* [질문, 'ok'|'fail'] — 상태를 만들려고 앞 차례를 일부러 실패시킴(장애 때 규칙 길잡이가 묻는 상태 → 다음 자연어는 AI 먼저여야 함) */
const SETS = [
  { id: 'cy-dj', turns: [['대전 청약 예정인곳 어디이고 예상 커트라인은?', 'ok'], ['거기 84㎡는 몇 점이면 돼?', 'ok']] },
  { id: 'period', turns: [['이번 주 강남구 아파트 거래 어땠어?', 'ok']] },
  { id: 'rank', turns: [['대구에서 가장 비싼 아파트는?', 'ok'], ['84㎡만', 'ok']] },
  { id: 'deal-back', turns: [['잠실엘스 84㎡ 시세 알려줘', 'ok'], ['그럼 전세는?', 'ok'], ['옆 단지랑 비교해줘', 'ok']] },
  { id: 'greet', turns: [['안녕하세요', 'ok']] },
  { id: 'long', turns: [['저는 서울 마포구에 살고 있는 40대 직장인이에요. ' + '지금 사는 아파트는 2017년에 6억에 샀고 요즘 시세는 12억 정도라고 들었어요. 아이가 내년에 중학교에 들어가서 학군이 좋은 곳으로 옮기고 싶은데, 맞벌이 연봉 합쳐서 1억 3천이고 현금은 2억 정도 있어요. '.repeat(3) + '어디로 갈아타는 게 좋을지, 세금과 대출까지 포함해서 현실적으로 분석해 주세요.', 'ok']] },
  { id: 'loan-follow', turns: [['연봉 7천인데 9억 아파트 대출 얼마나 나와?', 'ok'], ['연봉 9천이면?', 'ok']] },
  { id: 'switch', turns: [['10억에 팔고 13억 집으로 갈아타려면 돈 얼마나 필요해?', 'ok']] },
  { id: 'parcel', turns: [['서울 강남구 역삼동 737 시세 알려줘', 'ok']] },
  { id: 'recommend', turns: [['지금 집 팔고 갈아탈 만한 동네 추천해줘', 'ok']] },
  { id: 'market', turns: [['서초구 아파트 전세 시세', 'ok']] },
  { id: 'kind', turns: [['청담동 명품거리 건물 최근에 거래된건 알려줘', 'ok']] },
  { id: 'news', turns: [['오늘 부동산 가장 중요한 뉴스는 뭐야?', 'ok']] },
  { id: 'land', turns: [['제주 애월읍 토지 평당 얼마 정도 해?', 'ok']] },
  { id: 'tax-ask', turns: [['취득세 계산해줘', 'fail'], ['9억이요', 'ok']] },
  /* 'limit': 한도(다시 보내도 같은 결과) — 규칙 길잡이가 답하고 되묻는 상태가 실제로 생김 → 다음 자연어는 그 상태와 상관없이 AI 먼저 */
  { id: 'tax-ask-limit', turns: [['취득세 계산해줘', 'limit'], ['9억 아파트요', 'ok']] },
  { id: 'hq-ask-limit', turns: [['삼성동 청담동에서 방 4개 있는 아파트 찾아줘', 'limit'], ['매매로 10억 이하', 'ok']] },
  { id: 'loan-ask-limit', turns: [['대출 얼마나 나와?', 'limit'], ['집값 9억이고 연봉 7천이에요', 'ok']] },
  { id: 'hq-ask', turns: [['삼성동 청담동에서 방 4개 있는 아파트 찾아줘', 'fail'], ['매매로 10억 이하', 'ok']] },
  { id: 'topic-follow', turns: [['상가 8억 월세 300이면 수익률은?', 'fail'], ['공실 두 달 가정하면?', 'ok']] }
];
const fakeDone = q => JSON.stringify({ ok: true, live: true, tier: 'luna', model: 'fake', pct: 50, round: 1, srv: 'wk', won: 0, ms: 5, step: 'final', text: `${MARK} — 질문을 외부 AI 가 먼저 받았어요. 이 답은 호출 추적 시험용 가짜 답이라 숫자 없이 짧은 설명만 담았어요. 실제 운영에서는 집예보 도구 결과로 답해요.` });
(async () => {
  const b = await chromium.launch(), out = [];
  for (const S of SETS) {
    const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await L.prodGuard(ctx);
    const st = { mode: 'ok', chat: 0, plan: 0 };
    await ctx.route(/script\.google(usercontent)?\.com\/macros\//, async route => {
      const req = route.request(); let bd = {};
      try { bd = req.method() === 'POST' ? JSON.parse(req.postData() || '{}') : Object.fromEntries(new URL(req.url()).searchParams); } catch (e) {}
      if (bd.action === 'llmStatus' || (req.method() === 'GET' && bd.action === 'ping')) return route.continue();
      if (bd.action === 'llm') { if (bd.kind === 'plan') st.plan++; else st.chat++; if (st.mode !== 'ok') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: false, why: st.mode === 'limit' ? 'day' : 'server' }) });
        return route.fulfill({ status: 200, contentType: 'application/json', body: fakeDone() }); }
      return route.fallback();
    });
    await ctx.route(/workers\.dev\//, async route => {
      const req = route.request(); if (req.method() !== 'POST') return route.continue();
      let bd = {}; try { bd = JSON.parse(req.postData() || '{}'); } catch (e) {}
      if (bd.action && bd.action !== 'llm') return route.continue();
      if (bd.kind === 'plan') st.plan++; else st.chat++;
      if (st.mode === 'limit') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: false, why: 'day' }) });
      if (st.mode === 'fail') return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ ok: false, why: 'server' }) });
      return route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream; charset=utf-8' }, body: `event: done\ndata: ${fakeDone()}\n\n` });
    });
    if (process.env.LOCAL) await ctx.route(u => u.href.startsWith(BASE) && /\/(assets|assistant)\//.test(u.pathname), async route => {
      const rel = decodeURIComponent(new URL(route.request().url()).pathname.slice(new URL(BASE).pathname.length)).replace(/\/$/, '/index.html');
      const f = path.join(process.env.LOCAL, rel);
      if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return route.fallback();
      const ct = /\.js$/.test(f) ? 'application/javascript' : /\.css$/.test(f) ? 'text/css' : /\.json$/.test(f) ? 'application/json' : 'text/html';
      return route.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': ct + '; charset=utf-8', 'cache-control': 'no-store' } });
    });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', x => errs.push(String(x.message).slice(0, 160)));
    await p.addInitScript(() => { try { localStorage.setItem('jdj_asst_seen', '1'); } catch (e) {} window.__HC = 0; let H;
      Object.defineProperty(window, 'JDJ_HYBRID', { configurable: true, get() { return H; }, set(v) { H = v; if (!v || !v.create || v.__w) return; const c0 = v.create; v.__w = 1;
        v.create = function (o) { const h = c0.call(this, o), h0 = h.handle; h.handle = async function (t, s, i) { window.__HC++; return h0.call(this, t, s, i); }; return h; }; } }); });
    const rec = { id: S.id, turns: [], errs };
    try {
      await p.goto(BASE + 'assistant/', { waitUntil: 'load', timeout: 60000 });
      await p.waitForSelector('#gcIn', { timeout: 30000 }); await p.waitForTimeout(2500);
      for (const [q, mode] of S.turns) {
        st.mode = mode; const c0 = st.chat, p0 = st.plan;
        const n0 = await p.evaluate(() => document.querySelectorAll('#chat .gb.bot').length), h0 = await p.evaluate(() => window.__HC);
        await p.fill('#gcIn', q); await p.press('#gcIn', 'Enter');
        let last = '', stable = 0, tx = [];
        for (let i = 0; i < 120; i++) { await p.waitForTimeout(300); tx = await p.evaluate(n => Array.from(document.querySelectorAll('#chat .gb.bot')).slice(n).map(x => x.innerText.replace(/\s+/g, ' ').trim()), n0).catch(() => []);
          const busy = await p.evaluate(() => !!document.querySelector('#chat .atyp')).catch(() => false); const j = tx.join('|'); if (j && j === last && !busy) { if (++stable >= 4) break; } else stable = 0; last = j; }
        const hc = (await p.evaluate(() => window.__HC)) - h0, chat = st.chat - c0, plan = st.plan - p0;
        const mi = tx.findIndex(x => x.indexOf(MARK) >= 0);
        const ok = mode !== 'ok' ? tx.length > 0 : chat >= 1 && hc >= 1 && mi >= 0 && tx.slice(0, mi).every(x => !x.replace(/[…\s]/g, ''));
        rec.turns.push({ q, mode, chat, plan, handle: hc, bots: tx.map(x => x.slice(0, 120)), ok });
        process.stderr.write(`${ok ? '✓' : '✗'} ${S.id} [${mode}] chat ${chat} handle ${hc} — ${q.slice(0, 30)}${ok ? '' : ' :: ' + tx.map(x => x.slice(0, 60)).join(' | ')}\n`);
      }
    } catch (e) { rec.err = String(e.message).slice(0, 200); process.stderr.write(`✗ ${S.id} 오류 ${rec.err}\n`); }
    out.push(rec); await ctx.close();
  }
  await b.close();
  const n = out.reduce((a, r) => a + r.turns.filter(t => t.mode === 'ok').length, 0), bad = out.reduce((a, r) => a + r.turns.filter(t => !t.ok).length + (r.err ? 1 : 0), 0);
  console.log(`\nAI 먼저 차례 ${n - bad}/${n} 통과`);
  if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 1));
  process.exit(bad ? 1 : 0);
})();
