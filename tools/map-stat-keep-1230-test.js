/* 지도 찾기: 통계를 찾는 말은 어떤 종류를 골라도 통계 줄을 잃지 않음 + 이름 속 통계 말 단지('울산 현대1차')는 단지가 먼저 — 12/30 화면 실사용 시험·ChatGPT 독립 QA(#994)
   실제 지도 화면을 열어 6개 통계 말 × 종류 7가지(전체·아파트·오피스텔·빌라·단독·상가·건물·토지)를 찾아 봄. 자료(JD_GIT=<jangdaejang-data gh-pages>)가 없으면 정적 검사만.
   실행: JD_GIT=… node tools/map-stat-keep-1230-test.js */
const fs = require('fs'), path = require('path'), http = require('http'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), JD = process.env.JD_GIT || '';
let pass = 0, fail = 0; const check = (n, ok, info) => { ok ? pass++ : fail++; if (!ok) console.log('  ✗ ' + n + (info === undefined ? '' : ' ' + JSON.stringify(info).slice(0, 300))); };
const src = fs.readFileSync(path.join(ROOT, 'map', 'index.html'), 'utf8');
check('지도: 고른 뒤 비운 목록은 다시 띄우지 않고, Enter 면 통계만 있을 때 바로 엶', /if \(!out\.innerHTML\.trim\(\)\) return;/.test(src) && /if \(enter && sx\.st && !\[\.\.\.out\.querySelectorAll\('button'\)\]/.test(src));
check('지도: runSearch 가 끝난 뒤 통계 줄을 지키는 한곳(runSearch0 감쌈)', /async function runSearch\(\)\{[\s\S]{0,900}runSearch0\(\)[\s\S]{0,900}sx\.only[\s\S]{0,400}insertAdjacentHTML\('afterbegin', sx\.html\)/.test(src));
const done = () => { console.log(`map-stat-keep-1230: ${pass} 통과 · ${fail} 실패`); process.exit(fail ? 1 : 0); };
let pw = null; try { pw = require('playwright'); } catch (e) {}
if (!JD || !pw) { console.log('  (자료·playwright 없음 — 화면 시험 건너뜀)'); done(); }
else {
  const MEMO = new Map(), gs = f => { if (MEMO.has(f)) return MEMO.get(f); let b = null; try { b = execFileSync('git', ['-C', JD, 'show', 'HEAD:' + f], { maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) {} MEMO.set(f, b); return b; };
  const TY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json' };
  const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), m = /^\/jangdaejang-data\/(.*)$/.exec(u);
    if (m) { const b = gs(m[1]); if (!b) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': 'application/json' }); return r.end(b); }
    if (!u.startsWith('/jangdaejang-calc/')) { r.writeHead(404); return r.end(); }
    let f = path.join(ROOT, u.slice(18)); if (u.endsWith('/')) f = path.join(f, 'index.html');
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
  const sleep = ms => new Promise(o => setTimeout(o, ms));
  srv.listen(0, '127.0.0.1', async () => {
    const br = await pw.chromium.launch(), ctx = await br.newContext({ viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true, locale: 'ko-KR', serviceWorkers: 'block' });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    const p = await ctx.newPage(); await p.goto(`http://127.0.0.1:${srv.address().port}/jangdaejang-calc/map/`, { waitUntil: 'load' }); await sleep(2500);
    const kinds = await p.$$eval('#krow button[data-kd]', a => a.map(b => b.dataset.kd));
    check('종류 칩이 7가지 안팎', kinds.length >= 5, kinds);
    const ask = async qv => { await p.fill('#q', ''); await sleep(150); await p.fill('#q', qv);
      await p.waitForFunction(() => { const s = document.getElementById('sres'); return s && s.children.length && !/불러오는 중|찾는 중|받고 있어요/.test(s.textContent); }, null, { timeout: 25000 }).catch(() => {}); await sleep(900);
      return p.evaluate(() => ({ st: document.querySelectorAll('#sres [data-sth],#sres [data-stl]').length, first: (document.querySelector('#sres button b') || {}).textContent || '', t: (document.getElementById('sres') || {}).innerText.slice(0, 120) })); };
    const STATQ = ['부동산거래량변화율', '전세가율낮은지역', '공실률변화율', '임대료변동률', '미분양증감률', '건물거래량증감률', '월별거래량', '공실률은', '전국미분양'];
    const MAPURL = `http://127.0.0.1:${srv.address().port}/jangdaejang-calc/map/`;
    const toKind = async kd => { await p.goto(MAPURL, { waitUntil: 'load' }); await sleep(2500); await p.click(`#krow button[data-kd="${kd}"]`).catch(() => {}); await sleep(1500); };
    /* 처음 연 지도(아파트 포함 전체)에서: 이름 속 통계 말 단지는 단지가 먼저 — 종류를 상가·토지로 바꾼 뒤에는 아파트를 찾지 않는 것이 맞아 맨 앞에서 봄 */
    { const r = await ask('울산 현대1차'); check("'울산 현대1차' → 단지가 맨 위(통계는 아래)", /^현대1차/.test(r.first.trim()) && r.st > 0, r); }
    const KS = process.env.KINDS ? process.env.KINDS.split(',') : kinds, QS = process.env.QS ? process.env.QS.split('|') : STATQ;
    for (const kd of KS) {
      for (const qv of QS) {
        await toKind(kd);
        const r = await ask(qv); check(`종류 '${kd}' · '${qv}' → 통계 줄`, r.st > 0, r);
        /* Enter: 통계 말만 있으면 바로 엶(통계 화면으로 가거나 지도 층이 바뀌고 목록이 비어 그대로 있음 — #994 QA 5차) */
        await p.fill('#q', ''); await sleep(150); await p.fill('#q', qv); await p.press('#q', 'Enter');
        await p.waitForURL(u => !/\/map\/$/.test(new URL(u).pathname), { timeout: 4000 }).catch(() => {}); await sleep(1200);
        const e = await p.evaluate(() => ({ path: location.protocol === 'chrome-error:' ? '(다른 화면으로 감 — 시험은 밖 주소를 막음)' : location.pathname, sres: ((document.getElementById('sres') || {}).innerHTML || '').trim().length }));
        check(`종류 '${kd}' · '${qv}' Enter → 바로 열고 목록이 다시 뜨지 않음`, !/\/map\/$/.test(e.path) || e.sres === 0, e); process.stdout.write('.');
      }
    }
    await br.close(); srv.close(); done();
  });
}
