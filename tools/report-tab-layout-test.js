/* '알려주세요' 손잡이가 본문 글자를 가리지 않는지 화면 시험 (대표 12/19 캡처 — 412px 홈에서 손잡이가 카드 글 '같은 단지·평형 직…'을 가림)
   고친 것(assets/report.js): 손잡이 폭 20px · 스크롤 중엔 6px 띠로 접힘 · 멈추면 글자가 없는 높이를 찾아 펼침 · 자리가 없으면 띠로 둠.
   ① 코드(자리 찾기 계산) ② 화면(Playwright): 홈·매물 확인 × 360·390·412·1280px × 글자 100%·130% × 맨 위·중간·아래 스크롤 —
      손잡이 사각형과 겹치는 글자 줄이 0개인지(보이는 글자만), 손잡이가 화면 안에 있는지. playwright 가 없으면 화면 확인은 건너뜀.
   실행: node tools/report-tab-layout-test.js  (화면 사진: RPT_TAB_SHOTS=폴더) */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.join(__dirname, '..'), rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, got === undefined ? '' : JSON.stringify(got).slice(0, 400)); } };

(async () => {
  /* ---------- ① 코드 ---------- */
  const win = { localStorage: null, location: { pathname: '/' } };
  new Function('window', rd('assets/report.js').replace(/\(typeof window !== 'undefined' \? window : this\)\);\s*$/, '(window));'))(win);
  const T = win.JDJ_REPORT._t;
  const bl = new Array(50).fill(false); for (let i = 20; i < 30; i++) bl[i] = true;   // 6px 간격 50줄 중 20~29 줄에 글자
  check('① 처음 자리가 비어 있으면 그대로', T.freeTop(bl, 100, 6, 60, 10) === 100 + 0);
  check('① 처음 자리에 글자 → 가까운 빈 곳(위·아래 중)', (() => { const t = T.freeTop(bl, 0, 6, 60, 150); return t >= 0 && (t + 60 <= 20 * 6 || t >= 30 * 6); })());
  check('① 빈 곳이 없으면 -1(띠로 접힘)', T.freeTop(new Array(30).fill(true), 0, 6, 60, 50) === -1);
  const rjs = rd('assets/report.js');
  check('① 손잡이 폭 20px · 접힌 띠 6px · 스크롤 중 접힘 · 멈추면 자리 찾기', /#jrp-tab\{[^}]*width:20px/.test(rjs) && /#jrp-tab\.jrp-min\{width:6px/.test(rjs) && /addEventListener\('scroll', function \(\) \{ b\.classList\.add\('jrp-min'\); later\(220\); \}/.test(rjs));

  /* ---------- ② 화면 ---------- */
  let pw = null; try { pw = require('playwright'); } catch (e) {}
  if (!pw) { console.log('playwright 없음 — 화면 확인 건너뜀'); console.log(`알려주세요 손잡이 배치: ${pass}개 통과, ${fail}개 실패`); process.exitCode = fail ? 1 : 0; return; }
  const TY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
  const srv = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]);
    if (!u.startsWith('/jangdaejang-calc/')) { r.writeHead(404); return r.end(); }
    let f = path.join(ROOT, u.slice(18)); if (u.endsWith('/')) f = path.join(f, 'index.html');
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
  });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${srv.address().port}/jangdaejang-calc/`;
  let br;
  try { br = await pw.chromium.launch(); } catch (e) { console.log('브라우저 실행 불가 — 화면 확인 건너뜀', String(e.message).slice(0, 80)); srv.close(); console.log(`알려주세요 손잡이 배치: ${pass}개 통과, ${fail}개 실패`); process.exitCode = fail ? 1 : 0; return; }
  const SHOTS = process.env.RPT_TAB_SHOTS || '';
  /* 대표 캡처 재현: 관심 지역이 있는 기기 홈의 비서 카드처럼 오른쪽 끝 가까이까지 글자가 차는 카드(여백 8px) + 오른쪽 끝까지 꽉 찬 글(여백 3px) */
  const SYN = `(() => { const d = document.createElement('section'); d.id = 'syn'; d.style.cssText = 'margin:12px 8px;padding:0;background:#fff';
    for (let i = 0; i < 6; i++) { const p = document.createElement('p'); p.style.cssText = 'margin:0 0 14px;padding:0;font-size:15px;line-height:1.5;text-align:justify';
      p.textContent = '최근 30일 거래 12건 중 7건이 같은 단지·평형 직전 3개월 중간값보다 비싸게, 5건은 같거나 싸게 거래됐어요. '.repeat(1 + i % 3); d.appendChild(p); }
    const f = document.createElement('p'); f.style.cssText = 'margin:0 3px 20px;font-size:15px;line-height:1.5;text-align:justify'; f.textContent = '가장자리까지 꽉 찬 글 '.repeat(120); d.appendChild(f);
    const m = document.querySelector('main') || document.body; m.insertBefore(d, m.children[2] || null); })()`;
  const pages = ['', 'check/', '#syn'];
  let cases = 0, hidden = 0;
  for (const pg0 of pages) for (const w of [360, 390, 412, 1280]) for (const fsz of [1, 1.3]) {
    const syn = pg0 === '#syn', pg = syn ? '' : pg0;
    const ctx = await br.newContext({ viewport: { width: w, height: w > 700 ? 900 : 860 }, deviceScaleFactor: 1, isMobile: w < 700, hasTouch: w < 700 });
    const p = await ctx.newPage();
    await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await p.addInitScript(() => { try { localStorage.setItem('jdj_nick_ask', '1'); } catch (e) {} });
    await p.goto(base + pg, { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1500);
    if (syn) await p.evaluate(SYN);
    if (fsz !== 1) await p.evaluate(k => {   // 휴대폰 '글자 크기 130%' 흉내: 모든 글자 크기를 1.3배로
      const els = [...document.querySelectorAll('body *')].filter(e => e.id !== 'jrp-tab'), sz = els.map(e => parseFloat(getComputedStyle(e).fontSize) || 0);
      els.forEach((e, i) => { if (sz[i]) e.style.fontSize = (sz[i] * k) + 'px'; });
    }, fsz);
    const H = await p.evaluate(() => Math.max(document.documentElement.scrollHeight - innerHeight, 0));
    for (const frac of [0, 0.35, 0.7, 1]) {
      await p.evaluate(y => window.scrollTo(0, y), Math.round(H * frac));
      await p.waitForTimeout(700);
      const m = await p.evaluate(() => {
        const b = document.getElementById('jrp-tab'); if (!b) return { none: 1 };
        const R = b.getBoundingClientRect(), hits = [];
        const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let n = tw.nextNode(); n; n = tw.nextNode()) {
          if (!/\S/.test(n.nodeValue) || b.contains(n)) continue;
          const pe = n.parentElement; if (!pe) continue; const cs = getComputedStyle(pe); if (cs.visibility === 'hidden' || +cs.opacity === 0) continue;
          const rg = document.createRange(); rg.selectNodeContents(n);
          /* 잘려서 안 보이는 부분(… 줄임·overflow 숨김)은 빼기: 넘침을 자르는 조상 상자와 겹친 곳만 */
          let cl = { l: -1e9, r: 1e9, t: -1e9, b: 1e9 };
          for (let a = pe; a && a !== document.body; a = a.parentElement) { const c = getComputedStyle(a); if (c.overflowX !== 'visible' || c.overflowY !== 'visible') { const q = a.getBoundingClientRect(); cl = { l: Math.max(cl.l, q.left), r: Math.min(cl.r, q.right), t: Math.max(cl.t, q.top), b: Math.min(cl.b, q.bottom) }; } }
          for (const r of rg.getClientRects()) {
            const x0 = Math.max(r.left, R.left, cl.l), x1 = Math.min(r.right, R.right, cl.r), y0 = Math.max(r.top, R.top, cl.t), y1 = Math.min(r.bottom, R.bottom, cl.b);
            if (x1 - x0 < 1 || y1 - y0 < 1) continue;
            /* 실제로 보이는 글자인지: 겹친 곳 가운데에서 손잡이 밑 맨 위 요소가 이 글자 요소(또는 그 안)일 때만 */
            const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, st = document.elementsFromPoint(cx, cy).filter(e => e !== b && !b.contains(e));
            if (st[0] && (st[0] === pe || pe.contains(st[0]) || st[0].contains(pe))) hits.push(n.nodeValue.trim().slice(0, 20));
          }
        }
        return { hidden: getComputedStyle(b).visibility === 'hidden', hits, r: [Math.round(R.left), Math.round(R.top), Math.round(R.width), Math.round(R.height)], min: b.classList.contains('jrp-min'), vw: document.documentElement.clientWidth, vh: innerHeight };
      });
      cases++;
      const tag = `${syn ? '홈+꽉 찬 카드' : pg || '홈'} ${w}px 글자${Math.round(fsz * 100)}% 스크롤${Math.round(frac * 100)}%`;
      if (m.none) { check(tag + ': 손잡이 있음', false); continue; }
      check(tag + ': 손잡이가 글자를 가리지 않음', m.hidden || m.hits.length === 0, m);
      if (m.hidden) hidden++;
      check(tag + ': 손잡이가 화면 오른쪽 끝·화면 안', m.r[0] + m.r[2] >= m.vw - 1 && m.r[1] >= 0 && m.r[1] + m.r[3] <= m.vh, m);
      if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, `${syn ? 'syn' : (pg || 'home').replace(/\W/g, '')}-${w}-${Math.round(fsz * 100)}-${Math.round(frac * 100)}.png`) }); }
    }
    await ctx.close();
  }
  await br.close(); srv.close();
  console.log(`화면 경우 ${cases}개 확인(손잡이를 잠깐 숨긴 경우 ${hidden}개 — 가장자리까지 글자가 꽉 찬 곳)`);
  check('대부분 화면에서 손잡이가 보임(숨김은 꽉 찬 글 시험에서만)', hidden <= 16, hidden);
  console.log(`알려주세요 손잡이 배치: ${pass}개 통과, ${fail}개 실패`);
  process.exitCode = fail ? 1 : 0;
})().catch(e => { console.log('오류', e && e.stack || e); process.exitCode = 1; });
