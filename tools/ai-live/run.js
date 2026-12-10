/* 두 AI 실제 AI 시험 실행기(대표 2026-12-10 13:11 ①⑤⑥ — '실제 AI 시험을 대표만 할 수 있는 구조로 만들지 마', engine 47 문서 18장)
   어디서: GitHub Actions '실제 AI 시험'(.github/workflows/ai-live-test.yml) — Claude·ChatGPT 누구나 workflow_dispatch 로 실행(대표 휴대폰 필요 없음).
   하는 일:
     ① 시험할 코드(체크아웃한 사이트 폴더)를 이 러너 안에서 바로 띄움(http://127.0.0.1) — 공개 자료(jangdaejang-data)·서버(Apps Script)는 실제 것
     ② 헤드리스 크롬으로 내 비서 화면을 열고 이 기기에 시험 토큰(AI_TEST_TOKEN — GitHub Secret, 로그에 안 나옴)을 넣어 실제 AI 경로(화면 window.JDJ_ASST_TEST)로 질문
        → 화면과 똑같이 서버 action=llm → OpenAI → 도구는 브라우저 안 집예보 계산·자료 → 숫자 검증층 → 최종 답
     ③ 발화마다 채점(tools/ai-live/grade.js) · 연속 상담은 앞 대화 6줄을 그대로 이어서
     ④ 비용: 시작·10발화마다 서버 사용량(aiUsage)을 읽어 이번 실행 상한(--budget, 원)을 넘기 전에 멈춤. 서버는 시험 하루 상한 AI_TEST_DAY_KRW·대표·시험 예산 LLM_BUDGET_KRW 를 따로 지킴
     ⑤ 결과: out/result.json(발화별 질문·답·도구·도구 결과 요약·실패 이유) · out/summary.md(한국어) · 서버 llmEval(숫자만 — 일일 보고)
   ⑥ v20 속도: 발화마다 첫 내용 표시 시간(first — 먼저 보여 주는 숫자 카드, 없으면 AI 답)·완료 시간(ms) · 시작 전 서버 깨우기 효과(warmProbe, AI 안 부름 — --warm=0 이면 건너뜀)
   실행(Actions 안): node tools/ai-live/run.js --site=site --set=assistant/llm-sample.json[,tools/ai-live/sets/fields-v1.json] --max=0 --start=0 --budget=3000 --out=out [--only=J01,X02] [--rotate=40]
   비밀값: 환경 변수 AI_TEST_TOKEN 만. 화면에 넣을 때 외에는 어디에도 쓰지 않음(로그·결과 파일에 없음). */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const G = require('./grade.js'), EV = require(path.join(__dirname, '..', '..', 'assets', 'asst-llm-eval.js'));

function args(argv) { const o = {}; argv.forEach(a => { const m = /^--([a-z]+)=(.*)$/.exec(a); if (m) o[m[1]] = m[2]; }); return o; }
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml' };
/** 사이트 폴더를 그대로 보여 주는 작은 서버(바깥에 열지 않음 — 127.0.0.1) */
function serve(root) {
  root = path.resolve(root);
  const srv = http.createServer((q, r) => {
    let p = decodeURIComponent(String(q.url || '/').split('?')[0]);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.resolve(path.join(root, p));
    if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end('404'); }
    r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(f).pipe(r);
  });
  return new Promise(res => srv.listen(0, '127.0.0.1', () => res({ srv, port: srv.address().port })));
}
/** 질문 세트 여러 개 → 항목 목록(id 에 세트 머리 글자) */
function loadSets(list, base) {
  const items = [];
  String(list || 'assistant/llm-sample.json').split(',').map(s => s.trim()).filter(Boolean).forEach(f => {
    const S = JSON.parse(fs.readFileSync(path.resolve(base || '.', f), 'utf8'));
    (S.items || []).forEach(it => items.push(Object.assign({ set: path.basename(f, '.json') }, it)));
  });
  return items;
}
/** 고르기: only(id 목록) · rotate(하루 n개 순환 — 날짜로 시작점) · start/max */
function pick(items, o, today) {
  let xs = items;
  if (o.only) { const ids = new Set(String(o.only).split(',').map(s => s.trim())); xs = xs.filter(x => ids.has(x.id)); }
  const n = +o.rotate || 0;
  if (n > 0 && xs.length > n) { const d = Math.floor(Date.parse(today + 'T00:00:00Z') / 864e5), s0 = (d * n) % xs.length; xs = xs.slice(s0).concat(xs.slice(0, s0)).slice(0, n); }
  const st = +o.start || 0, mx = +o.max || 0;
  xs = xs.slice(st); if (mx > 0) xs = xs.slice(0, mx);
  return xs;
}
/** v20 서버 깨우기 효과 재기(비용 0원 — AI 안 부름): 새 브라우저 창(연결 없음)마다
    ① 바로 action=llmStatus POST(차가운 상태) ② ping(GET action=ping) 뒤 1.5초 쉬고 같은 POST(깨운 상태) 를 번갈아 n번 → 중간값 차이.
    화면은 입력창을 누를 때 ②처럼 ping 을 먼저 보냄(assistant/index.html aiWarm) */
async function warmProbe(browser, port, api, n) {
  const out = { cold: [], warm: [], ping: [] };
  if (!/^https:\/\/script\.google\.com\//.test(String(api || ''))) return null;
  for (let i = 0; i < (n || 3) * 2; i++) {
    const cx = await browser.newContext({ serviceWorkers: 'block' }), pg = await cx.newPage();
    try {
      await pg.goto(`http://127.0.0.1:${port}/robots.txt`, { waitUntil: 'load', timeout: 30000 });
      const r = await pg.evaluate(async ([u, w]) => {
        const post = () => fetch(u, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'llmStatus', dev: 'warmprobe' + Math.random().toString(36).slice(2, 12) }) }).then(x => x.text());
        let ping = 0;
        if (w) { const p0 = performance.now(); await fetch(u + '?action=ping', { cache: 'no-store' }).then(x => x.text()).catch(() => ''); ping = performance.now() - p0; await new Promise(z => setTimeout(z, 1500)); }
        const t0 = performance.now(); await post().catch(() => ''); return { ms: Math.round(performance.now() - t0), ping: Math.round(ping) };
      }, [api, i % 2 === 1]);
      if (i % 2) { out.warm.push(r.ms); out.ping.push(r.ping); } else out.cold.push(r.ms);
    } catch (e) { /* 한 번 실패는 건너뜀 */ }
    await cx.close();
  }
  const med = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : 0; };
  out.coldMed = med(out.cold); out.warmMed = med(out.warm); out.pingMed = med(out.ping); out.gain = out.coldMed - out.warmMed;
  return out;
}
/** 첫 내용 표시 시간·완료 시간 요약(ms) */
function speedOf(rows) {
  const L = rows.filter(r => r.live), q = (a, p) => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[Math.min(b.length - 1, Math.floor(b.length * p))] : 0; };
  const first = L.map(r => r.first != null ? r.first : r.ms), done = L.map(r => r.ms);
  return { n: L.length, firstP50: q(first, 0.5), firstP90: q(first, 0.9), doneP50: q(done, 0.5), doneP90: q(done, 0.9), preCardN: L.filter(r => r.preCard).length, over12: L.filter(r => r.ms > 12000).length,
    in1s: L.length ? Math.round(first.filter(v => v <= 1000).length / L.length * 1000) / 10 : 0 };
}
const kst = () => new Date(Date.now() + 9 * 3600e3).toISOString();
/** 도구 결과를 결과 파일에 넣을 만큼만(1,500자) */
function resBrief(res) { return (res || []).map(x => ({ tool: x.tool, args: x.args, r: JSON.stringify(x.r || null).slice(0, 1500) })); }

async function main() {
  const o = args(process.argv.slice(2)), TOKEN = String(process.env.AI_TEST_TOKEN || '').trim();
  const out = path.resolve(o.out || 'out'), site = path.resolve(o.site || '.'), budget = Math.max(0, +o.budget || 3000);
  fs.mkdirSync(out, { recursive: true });
  const today = kst().slice(0, 10), meta = { at: kst().slice(0, 16).replace('T', ' ') + ' KST', run: process.env.GITHUB_RUN_ID ? `Actions ${process.env.GITHUB_RUN_ID}` : 'local', ref: o.ref || process.env.TEST_REF || 'main', set: o.set || 'assistant/llm-sample.json' };
  const fin = (sum, rows, extra) => {
    const md = G.markdown(sum, rows, Object.assign(meta, extra || {}));
    fs.writeFileSync(path.join(out, 'result.json'), JSON.stringify({ meta, sum, rows }, null, 1));
    fs.writeFileSync(path.join(out, 'summary.md'), md);
    if (process.env.GITHUB_STEP_SUMMARY) try { fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md.split('## 실패 발화')[0]); } catch (e) {}
    console.log(`실제 AI 시험: 발화 ${sum.n} · 정상 ${sum.ok}(${sum.rate}%) · 실제 AI ${sum.live} · 약 ${sum.won}원${sum.stop ? ' · 멈춤 ' + sum.stop : ''}`);
  };
  if (TOKEN.length < 24) { fin(G.summary([], { stop: 'notoken' }), [], {}); console.log('AI_TEST_TOKEN 이 없어요(GitHub Secret) — 대표 최초 설정 ②'); process.exitCode = 2; return; }
  const items = pick(loadSets(o.set, site), o, today);
  const turns = EV.turnsOf({ items });
  const dom = {}; items.forEach(it => { dom[it.id] = it.domain || it.set || '기타'; });
  const { srv, port } = await serve(site);
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  /* 서버 고르기(대표 12/10 19:08 ⑧ — 기존 구글 ↔ 새 Workers 를 같은 세트로 비교): --ep=gas|worker(비우면 config AI_ENDPOINT) · --wk=새 서버 주소(비우면 config AI_WORKER_URL) */
  const EP = /^(gas|worker)$/.test(o.ep || '') ? o.ep : '', WK = /^https:\/\/[a-z0-9.-]+\.workers\.dev\/?$/.test(o.wk || '') ? o.wk : '';
  meta.ep = EP || 'config'; if (WK) meta.wk = WK;
  /* 대량 시험(대표 12/10 20:13 '수천 가지 질문'): 대화(같은 항목의 연속 발화) 단위로 여러 시험 기기(브라우저 창·기기 번호 따로)에 나눠 동시에 물음.
     --par=N(최대 10) · 비우면 발화 120개 이상일 때 자동(발화 80개당 1대, 최대 8대) — 매일 순환 40항목은 1대 그대로.
     --mins=분: 이 시간이 지나면 새 대화를 시작하지 않고 결과를 저장(Actions 90분 제한 안에서 끝나게, 기본 75분) */
  const convs = []; turns.forEach(x => { if (x.first || !convs.length) convs.push([]); convs[convs.length - 1].push(x); });
  const PAR = Math.max(1, Math.min(10, +o.par || (turns.length >= 120 ? Math.min(8, Math.ceil(turns.length / 80)) : 1), convs.length || 1));
  const T_END = Date.now() + Math.max(1, +o.mins || 75) * 60e3;
  meta.par = PAR;
  const errs = [], rows = []; let stop = '', usage0 = null, usageN = null, localWon = 0, done = 0, nextConv = 0, test0 = null, page = null, checking = false;
  async function mkPage() {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    const dev = ('ailive' + Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/[^a-z0-9]/g, '').slice(0, 24);
    await ctx.addInitScript(([tok, dv, ep, wk]) => { try { localStorage.setItem('jdj_assistant_preview', '1'); localStorage.setItem('jdj_llm_code', tok); localStorage.setItem('jdj_llm_dev', dv); localStorage.setItem('jdj_ai_runner', '1'); if (ep) localStorage.setItem('jdj_ai_ep', ep); if (wk) localStorage.setItem('jdj_ai_wk', wk); } catch (e) {} }, [TOKEN, dev, EP, WK]);
    const pg = await ctx.newPage();
    pg.on('pageerror', e => errs.push(String(e && e.message || e).slice(0, 200)));
    await pg.goto(`http://127.0.0.1:${port}/assistant/`, { waitUntil: 'load', timeout: 60000 });
    await pg.waitForFunction(() => !!window.JDJ_ASST_TEST, null, { timeout: 30000 });
    const st = await pg.evaluate(() => window.JDJ_ASST_TEST.status());
    if (!st || !st.ok || !st.live) throw new Error('notlive:' + String(st && st.why || 'none'));
    return pg;
  }
  /** 서버 집계로 이번 실행 비용 확인(10발화마다 — 여러 대가 동시에 불러도 한 번만) */
  async function budgetCheck() {
    if (test0 == null || checking) return; checking = true;
    try { usageN = await page.evaluate(() => window.JDJ_ASST_TEST.usage()).catch(() => usageN); if (usageN && usageN.ok && (Number(usageN.test.total.won) || 0) - test0 >= budget) stop = stop || 'budget'; } finally { checking = false; }
  }
  async function worker(pg) {
    while (!stop) {
      if (Date.now() > T_END) { stop = stop || 'time'; break; }
      const ci = nextConv++; if (ci >= convs.length) break;
      let hist = [], prevUser = [], card = [];
      for (const x of convs[ci]) {
        if (stop) break;
        if (x.first) { hist = (x.log || []).map(c => ({ r: 'b', k: 'card', t: String(c.head || c.t || '') })); prevUser = []; card = hist.map(h => h.t); }
        if (localWon >= budget) { stop = stop || 'budget'; break; }
        const t0 = Date.now();
        let ans;
        let tmo = null;
        try { ans = await Promise.race([pg.evaluate(([t, h]) => window.JDJ_ASST_TEST.ask(t, h), [x.t, hist.slice(-6)]), new Promise((_, rj) => { tmo = setTimeout(() => rj(new Error('timeout')), 120000); })]); }
        catch (e) { ans = { live: false, why: /timeout/.test(String(e && e.message)) ? 'timeout' : 'error' }; }
        finally { clearTimeout(tmo); }
        ans.ms = Date.now() - t0; localWon += +ans.won || 0;
        const first = Math.min(ans.ms, ans.first != null && ans.preCard ? +ans.first || 0 : Infinity, ans.lat && ans.lat.first != null ? +ans.lat.first : Infinity);   // 새 AI 상담 서버면 실시간 답(lat.first — 근거 확인된 글이 처음 보인 때)도 첫 내용   // v20 첫 내용 표시 시간: 먼저 보여 주는 숫자 카드가 있으면 그때, 없으면 AI 답이 온 때
        const g = G.grade(x, ans, { prevUser, card, today });
        rows.push({ ci, sid: x.sid, i: x.i, domain: dom[x.sid] || '', q: x.t, ok: !g.fails.length, fails: g.fails, warns: g.warns, cats: g.cats, live: !!ans.live, kind: ans.kind || '', text: String(ans.text || '').slice(0, 2500), why: ans.why || '',
          tools: ans.tools || [], res: resBrief(ans.res), ms: ans.ms, won: Math.round((+ans.won || 0) * 100) / 100, model: ans.model || '', fixed: +ans.fixed || 0, dropped: +ans.dropped || 0, dropped0: +ans.dropped0 || 0,
          rounds: +ans.rounds || 0, pre: +ans.pre || 0, first, preCard: String(ans.preCard || '').slice(0, 120), lat: ans.lat && typeof ans.lat === 'object' ? { srv: (ans.lat.srv || []).slice(0, 6), tool: +ans.lat.tool || 0, pre: +ans.lat.pre || 0, preFail: String(ans.lat.preFail || '').slice(0, 12), first: ans.lat.first == null ? null : +ans.lat.first, firstAi: ans.lat.firstAi == null ? null : +ans.lat.firstAi, via: String(ans.lat.via || '').slice(0, 8), vias: (ans.lat.vias || []).slice(0, 6).map(v => String(v).slice(0, 8)), wkWhy: String(ans.lat.wkWhy || '').slice(0, 12) } : null });   // 느린 곳 숫자로(서버 왕복별 ms·도구 ms·미리 계산) — 12/10 속도 개선
        done++;
        console.log(`${done}/${turns.length} ${x.sid}#${x.i} ${g.fails.length ? '실패 ' + g.cats.join(',') : '통과'} 첫 내용 ${(first / 1000).toFixed(1)}초 · 완료 ${(ans.ms / 1000).toFixed(1)}초 · 서버 ${(ans.lat && ans.lat.srv || []).length || ans.rounds || '?'}번${ans.pre ? ' · 미리 계산 ' + ans.pre : ''}`);
        hist.push({ r: 'u', t: x.t }); prevUser.push(x.t); if (ans.text) hist.push({ r: 'b', t: String(ans.text).slice(0, 300) });
        if (/^(testday|budget|day)$/.test(String(ans.why || '').replace(/^chat:/, ''))) { stop = stop || 'server:' + ans.why; break; }
        if (done % 10 === 0) await budgetCheck();
      }
    }
  }
  try {
    try { page = await mkPage(); meta.server = '연결됨'; }
    catch (e) { const m = /^notlive:(.*)$/.exec(String(e && e.message || '')); meta.server = m ? m[1] : '응답 없음'; stop = m ? 'notlive:' + m[1] : 'error:' + String(e && e.message || e).slice(0, 60); throw e; }
    usage0 = await page.evaluate(() => window.JDJ_ASST_TEST.usage()).catch(() => null);
    if (usage0 && usage0.ok) meta.server = usage0.v || meta.server;
    test0 = usage0 && usage0.ok ? Number(usage0.test.total.won) || 0 : null;
    if (o.warm !== '0') { const api = await page.evaluate(() => (window.JDJ_AGENTS && window.JDJ_AGENTS.api) || '').catch(() => ''); meta.warm = await warmProbe(browser, port, api, 3).catch(() => null); if (meta.warm) console.log(`서버 깨우기 효과: 차가운 요청 ${meta.warm.coldMed}ms · ping 뒤 ${meta.warm.warmMed}ms · 차이 ${meta.warm.gain}ms`); }
    const pages = [page];
    for (let i = 1; i < PAR; i++) { try { pages.push(await mkPage()); } catch (e) { console.log('시험 기기 추가 실패: ' + String(e && e.message || e).slice(0, 80)); } }
    if (PAR > 1) console.log(`동시 시험 기기 ${pages.length}대 · 대화 ${convs.length}개 · 발화 ${turns.length}개`);
    await Promise.all(pages.map(worker));
    meta.wkState = await Promise.all(pages.map(pg => pg.evaluate(() => window.JDJ_ASST_TEST.wk ? window.JDJ_ASST_TEST.wk() : null).catch(() => null)));   // 새 서버 전환 상태(기기별 새 서버·구글·자동 전환 횟수·마지막 실패 이유)
    console.log('새 AI 상담 서버 전환 상태: ' + JSON.stringify(meta.wkState));
  } catch (e) { if (!stop) stop = 'error:' + String(e && e.message || e).slice(0, 60); }
  rows.sort((a, b) => a.ci - b.ci || a.i - b.i); rows.forEach(r => { delete r.ci; });
  const sum = G.summary(rows, { stop: stop.replace(/[^a-zA-Z]/g, '').slice(0, 12) });
  meta.speed = speedOf(rows);
  /* 새 AI 상담 서버 실시간 답: 첫 AI 글자 시간(lat.firstAi — 구글 서버는 다 만든 뒤 한 번에라 값 없음) · 어느 서버가 답했나(wk·gas·gas-fb) */
  { const q = (xs, p) => { const a = xs.filter(x => x != null).sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(a.length * p))] : null; };
    const fa = rows.map(r => r.lat && r.lat.firstAi != null ? r.lat.firstAi : null);
    sum.first50 = q(fa, 0.5); sum.first95 = q(fa, 0.95);
    sum.via = {}; rows.forEach(r => { const v = (r.lat && r.lat.via) || 'none'; sum.via[v] = (sum.via[v] || 0) + 1; });
    sum.viaRounds = {}; rows.forEach(r => ((r.lat && r.lat.vias) || []).forEach(v => { sum.viaRounds[v] = (sum.viaRounds[v] || 0) + 1; }));   // 서버 왕복마다 어느 서버였나(발화 하나에 왕복 여러 번)
    sum.wkWhy = {}; rows.forEach(r => { const w = r.lat && r.lat.wkWhy; if (w) sum.wkWhy[w] = (sum.wkWhy[w] || 0) + 1; }); }
  let usage = null;
  try {
    if (page) usageN = await page.evaluate(() => window.JDJ_ASST_TEST && window.JDJ_ASST_TEST.usage()).catch(() => usageN);
    if (usageN && usageN.ok) usage = { today: usageN.test.today.won, left: usageN.main.left, pct: usageN.main.pct, next7: usageN.main.next7, run: usage0 && usage0.ok ? Math.round((usageN.test.total.won - usage0.test.total.won) * 10) / 10 : null };
    if (rows.length && page) await page.evaluate(r => window.JDJ_ASST_TEST.report(r), G.serverReport(sum, 'ai-' + String(o.set || 'sample').split('/').pop().replace(/\.json.*$/, ''))).catch(() => null);
  } catch (e) {}
  if (usage && usage.run != null) sum.wonServer = usage.run;
  meta.stopDetail = stop; meta.pageErrors = errs.slice(0, 10);
  fin(sum, rows, { usage });
  fs.writeFileSync(path.join(out, 'usage.json'), JSON.stringify(usageN && usageN.ok ? { at: usageN.at, main: usageN.main, test: usageN.test, beta: usageN.beta, who: usageN.who, mon: usageN.mon } : null, null, 1));
  await browser.close(); srv.close();
  if (/^notlive|^error/.test(stop) && !rows.length) process.exitCode = 1;
}
module.exports = { args, loadSets, pick, serve, resBrief, warmProbe, speedOf };
if (require.main === module) main().catch(e => { console.log('실제 AI 시험 실행기 오류: ' + String(e && e.message || e).slice(0, 200)); process.exitCode = 1; });
