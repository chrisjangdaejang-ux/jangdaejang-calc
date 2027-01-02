/* 주택 종류 단추(전세 점검표 #ktabs · 전월세 갈아타기 '집 형태' #kind) — 1/2 화면 잘림 검사(목록 밖 화면까지 넓혀 봄)에서 찾음:
   360px 글자 160% 에서 '오피스텔'이 단추 안에서 두 줄로 쪼개짐(칸 수를 5칸·3칸으로 고정해 칸이 글자보다 좁아짐).
   → 칸 최소 폭을 글자 크기(em)로(repeat(auto-fit, minmax(min(100%, 4.6em), 1fr))): 글자가 커지면 칸이 다음 줄로.
   보는 것: 실제 화면(jeonse/checklist/, switch/rent/)을 로컬로 열고(바깥 요청은 막음) 320·360·375·390·412·768·1280px × 글자 100·130·160·200% 에서
            ① 종류 단추 글자가 한 줄 ② 단추가 화면 밖으로 안 나감 ③ 보통 글자(100%)·360px 이상에서 전월세 갈아타기 '집 형태'는 한 줄(예전 모습).
   실행: node tools/kind-tabs-bigfont-0102-test.js */
const fs = require('fs'), path = require('path'), http = require('http'), assert = require('assert');
const ROOT = path.join(__dirname, '..');
const CK = fs.readFileSync(path.join(ROOT, 'jeonse', 'checklist', 'index.html'), 'utf8');
const SR = fs.readFileSync(path.join(ROOT, 'switch', 'rent', 'index.html'), 'utf8');
assert(/<div class="ktabs"[^>]*id="ktabs"/.test(CK) && /id="kind"/.test(SR) && /class="seg2" id="kind"/.test(SR) && /function drawKind\(\)\{ \$\('kind'\)\.innerHTML = Object\.keys\(T\.KIND\)\.map\(k => `<button type="button" data-k="\$\{k\}" aria-pressed="\$\{S\.kind === k\}">\$\{T\.KIND\[k\]\.label\}<\/button>`\)/.test(SR), '종류 단추 틀(#ktabs·.seg2#kind)이 바뀌었으면 이 시험도 고치세요');
assert(!/\.ktabs\{[^}]*repeat\(5,1fr\)/.test(CK) && !/@media\(max-width:520px\)\{\.ktabs\{grid-template-columns:repeat\(3,1fr\)/.test(CK), '전세 점검표 종류 칸 수를 고정하면 큰 글씨에서 글자가 쪼개져요');
assert(!/\.seg2\{[^}]*repeat\(3,1fr\)/.test(SR), '전월세 갈아타기 집 형태 칸 수를 3칸으로 고정하면 큰 글씨에서 글자가 쪼개져요');
let pw = null; try { pw = require('playwright'); } catch (e) {}
if (!pw) { console.log('kind-tabs-bigfont-0102: 규칙 검사 통과 (playwright 없어 화면 검사 건너뜀)'); process.exit(0); }
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/json' };
const srv = http.createServer((q, s) => {
  let u = decodeURIComponent(q.url.split('?')[0]).replace(/^\/jangdaejang-calc/, '');
  let f = path.join(ROOT, u); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); }
  try { if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); s.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); s.end(fs.readFileSync(f)); }
  catch (e) { s.writeHead(404); s.end(); }
});
const PAGES = [['전세 점검표', 'jeonse/checklist/', '#ktabs button'], ['전월세 갈아타기', 'switch/rent/', '#kind button']];
(async () => {
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${srv.address().port}/jangdaejang-calc/`;
  const b = await pw.chromium.launch(); let bad = 0, n = 0;
  for (const [name, url, sel] of PAGES) for (const W of [320, 360, 375, 390, 412, 768, 1280]) {
    const ctx = await b.newContext({ viewport: { width: W, height: 900 }, serviceWorkers: 'block' });
    await ctx.route('**/*', r => r.request().url().startsWith(base) ? r.continue() : r.abort());
    const p = await ctx.newPage();
    await p.goto(base + url, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => (window.JDJ_TSW && window.JDJ_TSW.KIND) || document.querySelector('#ktabs button'), null, { timeout: 15000 });
    // 전월세 갈아타기는 '지금 집'을 고른 뒤에 집 형태 단추를 그려요(drawKind) — 화면과 같은 틀·같은 이름(JDJ_TSW.KIND)으로 그림
    await p.evaluate(() => { const k = document.getElementById('kind'); if (k && !k.children.length && window.JDJ_TSW) k.innerHTML = Object.keys(JDJ_TSW.KIND).map((x, i) => `<button type="button" data-k="${x}" aria-pressed="${i === 0}">${JDJ_TSW.KIND[x].label}</button>`).join(''); });
    await p.waitForSelector(sel, { state: 'attached', timeout: 15000 });
    await p.evaluate(sel => { for (const bt of document.querySelectorAll(sel)) for (let e = bt; e && e !== document.body; e = e.parentElement) { if (e.hidden) e.hidden = false; if (e.tagName === 'DETAILS') e.open = true; if (getComputedStyle(e).display === 'none') e.style.setProperty('display', 'block', 'important'); } }, sel);   // 접힌 칸도 펼친 상태로
    await p.waitForTimeout(300);
    for (const S of [1, 1.3, 1.6, 2]) {
      const r = await p.evaluate(([S, sel]) => {
        const all = [...document.querySelectorAll('body, body *')];
        all.forEach(e => { if (e.__f0 === undefined) e.__f0 = parseFloat(getComputedStyle(e).fontSize) || 0; });   // 원래 크기를 먼저 모두 잼(물려받는 글자가 두 번 커지지 않게)
        all.forEach(e => { if (e.__f0) e.style.setProperty('font-size', (e.__f0 * S) + 'px', 'important'); });
        const out = [], W = document.documentElement.clientWidth, bs = [...document.querySelectorAll(sel)];
        if (!bs.length) out.push('종류 단추 없음');
        for (const bt of bs) {
          const rg = document.createRange(); rg.selectNodeContents(bt.firstChild || bt);
          const tops = new Set([...rg.getClientRects()].map(q => Math.round(q.top)));
          if (tops.size > 1) out.push('단추 글자 두 줄 "' + bt.textContent.trim() + '"');
          const br = bt.getBoundingClientRect();
          if (br.right > W + 1 || br.left < -1) out.push('단추 화면 밖 "' + bt.textContent.trim() + '" ' + Math.round(br.right) + '/' + W);
        }
        return { out, rows: new Set(bs.map(e => Math.round(e.getBoundingClientRect().top))).size };
      }, [S, sel]);
      n++;
      // 보통 글자 배치는 예전 그대로(ChatGPT QA #1088: 전세 점검표가 휴대폰에서 3+2 → 2+2+1 세 줄이 되던 것): 360~412px 두 줄(3+2) · 768px 이상 한 줄
      //   (320px 은 칸이 246px 뿐이라 예전 3칸에서 '단독·다가구'가 두 줄로 쪼개졌음 — 2+2+1 로 두는 것이 고침)
      if (S === 1 && W >= 360 && url === 'jeonse/checklist/' && r.rows !== (W < 520 ? 2 : 1)) r.out.push('보통 글자인데 종류 단추가 ' + r.rows + '줄(예전: ' + (W < 520 ? '3+2 두 줄' : '한 줄') + ')');
      if (S === 1 && W >= 360 && url === 'switch/rent/' && r.rows !== 1) r.out.push('보통 글자인데 집 형태 단추가 한 줄이 아님(' + r.rows + '줄)');
      if (r.out.length) { bad++; console.log('✗', name, W + 'px', Math.round(S * 100) + '%', r.out.join(' / ')); }
    }
    await ctx.close();
  }
  await b.close(); srv.close();
  if (bad) { console.log('kind-tabs-bigfont-0102: ' + n + '가지 중 실패 ' + bad); process.exit(1); }
  console.log('kind-tabs-bigfont-0102: 2화면 × 320·360·375·390·412·768·1280px × 글자 100·130·160·200% = ' + n + '가지 — 종류 단추 글자 한 줄·화면 안 모두 통과');
})().catch(e => { console.error(e); srv.close(); process.exit(1); });
