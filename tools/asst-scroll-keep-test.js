/* 내 비서 읽던 자리 유지·'맨 아래로' 단추·가로 흔들림 없음 — 실행: node tools/asst-scroll-keep-test.js </dev/null
   대표 12/17 17:32(삼성 휴대폰 360px 캡처): ① 글을 읽다 보면 갑자기 위로 올라감(답 아래 웹 매물 칸이 늦게 붙으며 대화 전체를 다시 그릴 때
   펼쳐 둔 '설명 더 보기'가 접혀 화면이 튐) ② 맨 아래로 내리는 단추가 있어야 함 ③ 좌우로 화면이 조금씩 움직임(머리줄 [←][●][오늘 톡 8개][⚙][검색][공유]가 36px 넘침). */
require('./verdict.js');   // 못 받음·브라우저 없음을 통과로 세지 않음
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
function check(name, ok, got) { if (ok) pass++; else { fail++; console.log('  실패:', name, got === undefined ? '' : JSON.stringify(got)); } }
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const pg = read('assistant/index.html'), gd = read('assets/guide.js'), hy = read('assets/assistant-hybrid.js');
check('코드: 다시 그릴 때 펼친 칸 다시 펼침·보던 줄 같은 높이', /details\[open\]/.test(gd) && /OPEN\.forEach/.test(gd));
check("코드: '맨 아래로' 단추(#toEnd)", /b\.id = 'toEnd'/.test(pg) && /#toEnd\{position:fixed/.test(pg));
check('코드: 가로 넘침 막기(html,body overflow-x:clip · 430px 이하 톡·설정 줄임)', /html,body\{overflow-x:clip\}/.test(pg) && /#todayTalk\[data-short\]:not\(\[data-short=""\]\)::after\{content:attr\(data-short\)/.test(pg));
check("코드: 웹 매물 가격 '매매 매매' 겹침 없음", /String\(x\.price \|\| ''\)\.indexOf\(x\.deal\) === 0/.test(hy));
console.log(`읽던 자리·맨 아래로 코드: ${pass}개 통과, ${fail}개 실패`);

let pw = null; try { pw = require('playwright'); } catch (e) {}
if (!pw) { console.log('playwright 없음 — 화면 확인 건너뜀'); process.exit(fail ? 1 : 0); }
const TY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (!u.startsWith('/jangdaejang-calc/')) { r.writeHead(404); return r.end(); }
  let f = path.join(ROOT, u.slice(18)); if (u.endsWith('/')) f = path.join(f, 'index.html');
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
});
const sleep = ms => new Promise(ok => setTimeout(ok, ms));
function seed() {
  if (sessionStorage.getItem('skseed')) return; sessionStorage.setItem('skseed', '1');
  const now = Date.now(), log = [], long = '광천동은 관리처분 단계이고 세대수가 많아 사업 속도가 빠른 편이에요. ';
  for (let i = 0; i < 10; i++) {
    log.push({ who: 'me', t: '질문 ' + (i + 1) + ' — 광주 재개발 3억으로 살 만한 곳', id: 'sq' + i, at: now - (60 - 2 * i) * 60e3 });
    log.push({ who: 'bot', id: 'sa' + i, at: now - (59 - 2 * i) * 60e3, hy: { kind: 'ai', t: '첫 문단 ' + (i + 1) + ' — ' + long + '\n\n' + Array.from({ length: 6 }, (_, k) => '설명 ' + (k + 1) + ': ' + long.repeat(3)).join('\n\n') + '\n\n마지막 질문이에요?' } });
  }
  localStorage.setItem('jdj_asst_thread', JSON.stringify({ v: 1, st: null, log, meta: {} }));
}
srv.listen(0, '127.0.0.1', async () => {
  const base = `http://127.0.0.1:${srv.address().port}/jangdaejang-calc/assistant/`;
  const br = await pw.chromium.launch();
  try {
    for (const W of [360, 412]) {
      const ctx = await br.newContext({ viewport: { width: W, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3, locale: 'ko-KR', serviceWorkers: 'block' });
      await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort()); await ctx.addInitScript(seed);
      const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
      await p.goto(base, { waitUntil: 'load' }); await sleep(2500);
      /* ③ 가로: '오늘 톡 n개'가 보이는 머리줄에서도 넘침 없음 */
      await p.evaluate(() => { const b = document.getElementById('todayTalk'); b.hidden = false; b.disabled = false; b.textContent = '오늘 톡 8개'; b.setAttribute('data-short', '톡 8개'); });
      await sleep(200);
      const hx = await p.evaluate(() => { const W = document.documentElement.clientWidth; let r = 0; document.querySelectorAll('header.top *').forEach(e => { const b = e.getBoundingClientRect(); if (b.width && b.left > -100) r = Math.max(r, b.right); }); return { W, r: Math.round(r), sw: document.documentElement.scrollWidth }; });
      check(`${W}px 머리줄: 오늘 톡이 있어도 화면 안(오른쪽 끝 ${hx.r} ≤ ${hx.W})`, hx.r <= hx.W && hx.sw <= hx.W, hx);
      const before = await p.evaluate(() => window.scrollX);
      await p.mouse.wheel(200, 0); await sleep(200);
      check(`${W}px 가로로 밀어도 화면이 옆으로 움직이지 않음`, (await p.evaluate(() => window.scrollX)) === before && before === 0);
      /* ① #440 기본 공개된 설명을 읽는 중 다시 그려도 설명·위치 유지 */
      const st = await p.evaluate(() => { const ds = document.querySelectorAll('#chat .hy-explain'), d = ds[Math.floor(ds.length / 2)]; if (!d) return null; const h = d.closest('[data-mid]'); h.scrollIntoView({ block: 'start' }); window.scrollBy(0, 300); return { mid: h.getAttribute('data-mid'), n: ds.length }; });
      check(`${W}px 시험 준비: 기본 공개 설명 칸이 있는 답(${st && st.n}개)`, !!st, st);
      if (st) {
        await sleep(300);
        const y0 = await p.evaluate(m => { const h = document.querySelector('[data-mid="' + m + '"]'); return { top: Math.round(h.getBoundingClientRect().top), sy: Math.round(scrollY) }; }, st.mid);
        await p.evaluate(() => window.JDJ_ASST_REPAINT()); await sleep(400);
        const y1 = await p.evaluate(m => { const h = document.querySelector('[data-mid="' + m + '"]'), d = h && h.querySelector('.hy-explain'); return { top: Math.round(h.getBoundingClientRect().top), sy: Math.round(scrollY), open: !!(d && d.getClientRects().length && d.innerText.includes('설명 6')) }; }, st.mid);
        check(`${W}px 다시 그려도 전체 설명 보임`, y1.open, y1);
        check(`${W}px 다시 그려도 읽던 줄이 그 자리(위치 차이 ${Math.abs(y1.top - y0.top)}px)`, Math.abs(y1.top - y0.top) <= 2, [y0, y1]);
      }
      /* ② 위로 올라가 있으면 '맨 아래로' 단추 → 누르면 마지막 답 끝 */
      await p.evaluate(() => window.scrollTo(0, 400)); await sleep(400);
      const tb = await p.evaluate(() => { const b = document.getElementById('toEnd'), r = b.getBoundingClientRect(), bar = document.querySelector('#chat .gch-in').getBoundingClientRect(), qb = document.querySelector('#chat .gch-in .tb-qb'), inp = document.getElementById('gcIn').getBoundingClientRect();
        const qv = qb && qb.offsetHeight > 20, qr = qv ? qb.getBoundingClientRect().left + qb.clientLeft + qb.clientWidth : 0;
        return { hidden: b.hidden, top: Math.round(r.top), bot: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), barTop: Math.round(bar.top), inpTop: Math.round(inp.top), qv, qr: Math.round(qr), W: innerWidth }; });
      /* 12/22 대표 '맨 아래로 단추가 대화 글을 가림': 작은 둥근 ↓(40px 이하) — 버튼 줄이 있으면 그 줄 오른쪽 끝(버튼 줄이 비켜 줌, 입력칸과 안 겹침), 없으면 입력줄 바로 위 */
      check(`${W}px 위로 올려 읽는 중: '맨 아래로'(작은 ↓)가 대화 글을 안 가리는 자리에 보임`, !tb.hidden && tb.w <= 40 && tb.right <= tb.W && (tb.qv ? tb.top >= tb.barTop && tb.bot <= tb.inpTop && tb.left >= tb.qr : tb.bot <= tb.barTop && tb.barTop - tb.bot < 30), tb);
      await p.tap('#toEnd'); await sleep(500);
      const end = await p.evaluate(() => { const se = document.scrollingElement; return { far: Math.round(se.scrollHeight - (scrollY + innerHeight)), hidden: document.getElementById('toEnd').hidden }; });
      check(`${W}px '맨 아래로' 누르면 대화 끝(남은 거리 ${end.far}px) · 단추 숨김`, end.far < 20 && end.hidden, end);
      check(`${W}px 페이지 오류 없음`, !errs.length, errs);
      await ctx.close();
    }
  } finally { await br.close(); srv.close(); }
  console.log(`읽던 자리·맨 아래로·가로 흔들림: ${pass}개 통과, ${fail}개 실패`); process.exit(fail ? 1 : 0);
});
