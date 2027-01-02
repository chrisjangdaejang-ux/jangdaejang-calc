/* 휴대폰 머리줄 한 줄 맞춤 자동 확인 — 실행: node tools/header-fit-test.js </dev/null
   대표 폰(약 412px) 캡처에서 지도(map/) 머리줄 [집예보] [아파트|상가·건물|땅] [물어보기] [공유] 의 '공유'가 화면 밖으로 잘려 '공'만 보였음(2026-12-05).
   고침: 휴대폰(599px 이하)에서 공유 단추는 그림만(글자는 화면 읽기용으로 남김, aria-label 그대로) — assets/share-head.js
         지도 머리줄은 430px 이하에서 여백·로고 글자 크기를 줄이고, 339px 이하에서는 로고를 그림만 — map/index.html (전환 글자는 그대로)
   ① 코드 확인  ② 화면 확인(Playwright): 320·360·390·412px 에서 대표 화면들 머리줄이
      가로 넘침 없음(scrollWidth<=clientWidth) · 모든 단추 오른쪽 끝<=화면 폭 · 한 줄 · 공유 단추 보임(44px 이상).
   playwright 가 없으면 ②는 건너뜀. HEADER_FIT_SHOTS=폴더 를 주면 화면 폭별 머리줄 캡처를 남김. */
require('./verdict.js');   // 못 받음·브라우저 없음을 통과로 세지 않음
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
function check(name, ok, got) { if (ok) pass++; else { fail++; console.log('  실패:', name, got === undefined ? '' : JSON.stringify(got)); } }
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const sh = read('assets/share-head.js'), map = read('map/index.html'), idx = read('index.html'), trk = read('assets/track.js'), sw = read('sw.js');

/* ---------- ① 코드 ---------- */
check('공유 단추: 휴대폰(599px 이하)은 그림만', /@media\(max-width:599px\)\{\.jsh-btn\{padding:0;width:44px\}\.jsh-btn span\{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect\(0 0 0 0\)/.test(sh));
check("공유 단추: aria-label '이 화면 공유하기' · 글자 '공유'는 남김", /setAttribute\('aria-label', '이 화면 공유하기'\)/.test(sh) && /ICON \+ '<span>공유<\/span>'/.test(sh));
check('자동으로 만든 단지·지역 화면(로고+메뉴): 359px 이하 간격 맞춤', /@media\(max-width:359px\)\{header\.top:has\(>\.logo\)\{gap:8px;padding-left:12px;padding-right:12px\}header\.top>\.logo\{font-size:16px;gap:6px\}header\.top>\.logo~nav\{gap:8px\}\}/.test(sh));
check('지도 머리줄: 430px 이하 여백·글자 맞춤 · 339px 이하 로고 그림만', /@media\(max-width:430px\)\{\.top:has\(\.kseg\)\{padding:8px 10px;gap:6px\}/.test(map) && /@media\(max-width:339px\)\{\.top:has\(\.kseg\) \.brand\{font-size:0;gap:0\}\}/.test(map));
check('자동으로 만든 단지·지역 화면: 339px 이하 로고 그림만(넓은 글꼴에서도 한 줄)', /@media\(max-width:339px\)\{header\.top:has\(>\.logo~nav\)>\.logo\{font-size:0;gap:0\}\}/.test(sh));
check('단지·지역 화면: 실제 글꼴로 재서 두 줄이면 한 단계씩 좁힘(fitHead · jsh-t1~t3)', /function fitHead\(h\)/.test(sh) && /h\.appendChild\(b\); fitHead\(h\);/.test(sh) && /header\.top\.jsh-t2>\.logo\{font-size:0;gap:0\}/.test(sh) && /fonts\.ready/.test(sh));
check('첫 화면 안내 줄(.dline .nw): 359px 이하 줄바꿈 허용(가로 넘침 없음)', /@media\(max-width:359px\)\{\.dline \.nw\{white-space:normal\}\}/.test(idx));
check("지도 로고: 그림만일 때도 이름(aria-label '집예보 홈')", /<a class="brand" href="\.\.\/" aria-label="집예보 홈">/.test(map));
const hv = (idx.match(/share-head\.js\?v=(\d+)/) || [])[1], tv = (trk.match(/share-head\.js\?v=(\d+)/) || [])[1];
check('share-head.js 판 번호: 첫 화면 = track.js = sw.js', !!hv && hv === tv && sw.includes(`./assets/share-head.js?v=${hv}'`), [hv, tv]);
console.log(`머리줄 맞춤 코드 확인: ${pass}개 통과, ${fail}개 실패`);

/* ---------- ② 화면 ---------- */
let pw = null; try { pw = require('playwright'); } catch (e) {}
if (!pw) { console.log('playwright 없음 — 화면 확인 건너뜀'); process.exit(fail ? 1 : 0); }
const OUT = process.env.HEADER_FIT_SHOTS || '';
if (OUT) fs.mkdirSync(OUT, { recursive: true });
const TY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (!u.startsWith('/jangdaejang-calc/')) { r.writeHead(404); return r.end(); }
  let f = path.join(ROOT, u.slice(18)); if (u.endsWith('/')) f = path.join(f, 'index.html');
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
});
const aptDir = (() => { try { const g = fs.readdirSync(path.join(ROOT, 'apt')).find(d => /^\d{5}$/.test(d)); const c = g && fs.readdirSync(path.join(ROOT, 'apt', g)).find(d => fs.existsSync(path.join(ROOT, 'apt', g, d, 'index.html'))); return c ? `apt/${g}/${encodeURIComponent(c)}/` : null; } catch (e) { return null; } })();
const PAGES = ['', '?preview=home2', 'map/', 'map/?k=bld', 'assistant/?preview=assistant', 'tax/', 'loan/', 'land/', 'apt/', 'comm/', 'value/', 'chungyak/'].concat(aptDir ? [aptDir] : []);
const WIDTHS = [320, 360, 390, 412];
const sleep = ms => new Promise(ok => setTimeout(ok, ms));
(async () => {
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  const P = srv.address().port, br = await pw.chromium.launch();
  for (const w of WIDTHS) {
    const ctx = await br.newContext({ viewport: { width: w, height: 760 }, locale: 'ko-KR', isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    const p = await ctx.newPage();
    for (const pg of PAGES) {
      const tag = `${w}px ${decodeURIComponent(pg) || '첫 화면'}`;
      await p.goto(`http://127.0.0.1:${P}/jangdaejang-calc/${pg}`, { waitUntil: 'domcontentloaded' }).catch(() => {});
      await p.waitForFunction(() => !!document.querySelector('header.top .jsh-btn'), null, { timeout: 6000 }).catch(() => {});
      await sleep(500);
      const s = await p.evaluate(() => {
        const h = document.querySelector('header.top'); if (!h) return null;
        const W = document.documentElement.clientWidth, vis = e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && !e.closest('[hidden]'); };
        const els = [...h.querySelectorAll('a,button')].filter(vis).map(e => { const r = e.getBoundingClientRect(); return { t: (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 14), l: r.left, r: r.right, top: r.top, b: r.bottom }; });
        const kids = [...h.children].filter(e => vis(e) && !/^(SCRIPT|STYLE)$/.test(e.tagName)).map(e => e.getBoundingClientRect());
        const sb = h.querySelector('.jsh-btn'), sr = sb && sb.getBoundingClientRect();
        const kseg = [...h.querySelectorAll('.kseg a')].filter(vis).map(a => a.textContent.trim());
        return { W, sw: h.scrollWidth, cw: h.clientWidth, docOver: document.documentElement.scrollWidth - W, els,
          oneRow: kids.length ? Math.max(...kids.map(r => r.top)) < Math.min(...kids.map(r => r.bottom)) : true,
          share: sb ? { w: sr.width, h: sr.height, l: sr.left, r: sr.right, aria: sb.getAttribute('aria-label'), txt: sb.textContent.trim() } : null, kseg,
          krow: [...h.ownerDocument.querySelectorAll('#krow .kc')].map(a => a.textContent.trim()) };
      });
      if (OUT) await p.screenshot({ path: path.join(OUT, `${w}-${(decodeURIComponent(pg) || 'home').replace(/[\/?=]+/g, '_').replace(/_$/, '').slice(0, 40) || 'home'}.png`), clip: { x: 0, y: 0, width: w, height: 110 } });
      if (!s) { check(`${tag}: 머리줄 있음`, false); continue; }
      check(`${tag}: 머리줄 가로 넘침 없음`, s.sw <= s.cw && s.docOver <= 0, [s.sw, s.cw, s.docOver]);
      const out = s.els.filter(e => e.r > s.W + 0.5 || e.l < -0.5);
      check(`${tag}: 모든 단추가 화면 안`, !out.length, out);
      check(`${tag}: 머리줄 한 줄`, s.oneRow);
      check(`${tag}: 공유 단추 보임(44px 이상·이름 있음)`, !!s.share && s.share.w >= 43.5 && s.share.h >= 43.5 && s.share.r <= s.W && s.share.aria === '이 화면 공유하기' && /공유/.test(s.share.txt), s.share);
      /* 아파트 지도는 종류 줄(#krow: 전체·아파트·오피스텔·빌라·단독·다가구·상가·건물·토지, 대표 12/24 22:13 '하나의 체계')이 머리줄 전환을 대신함 */
      if (/^map\//.test(pg)) check(`${tag}: 아파트·상가·건물·땅 전환(머리줄 또는 종류 줄) 그대로`, ['아파트', '상가·건물', '땅'].every(t => s.kseg.includes(t)) || ['아파트', '상가·건물', '토지'].every(t => s.krow.some(x => x === t || x.endsWith(t))), { kseg: s.kseg, krow: s.krow });
    }
    await ctx.close();
  }
  await br.close(); srv.close();
  console.log(`머리줄 맞춤 확인(코드+화면): ${pass}개 통과, ${fail}개 실패`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('  실패: 화면 확인 오류', e && e.message); try { srv.close(); } catch (_) {} process.exit(1); });
