/* 내 비서를 열면 오늘 날짜부터 화면 맨 위(알림으로 열어도) + 오늘 원고 끝 맞춤 제안 — 실행: node tools/asst-open-today-test.js </dev/null
   대표 12/19 08:14(삼성 휴대폰): '첫번째 창을 열면 제일 하단 글씨가 보여, 열었을때 오늘 날짜부터 상단글씨가 보여야 보는 사람이 편하고'
   여러 날 대화가 쌓인 기기(어제 긴 대화 + 오늘 아침 원고 + 오늘 대화)를 360·412px 에서 ① 그냥 열기 ② 알림 주소(#m=om:…)로 열기 ③ ?from=push 로 열기 —
   모두 오늘 날짜 줄(또는 오늘 첫 말풍선)이 화면 위쪽에 있어야 함. 원고 카드 끝에 '닉네임님, 오늘 이것도 챙겨 볼까요?' 제안 단추. */
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
function check(name, ok, got) { if (ok) pass++; else { fail++; console.log('  실패:', name, got === undefined ? '' : JSON.stringify(got)); } }
let pw = null; try { pw = require(process.env.PLAYWRIGHT_PATH || 'playwright'); } catch (e) {}
if (!pw) { console.log('playwright 없음 — 화면 확인 건너뜀'); process.exit(0); }
const TY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/jangdaejang-data/data/brief/index.json') { r.writeHead(200, { 'content-type': 'application/json' }); return r.end('{"areas":[]}'); }   // 지역 목록만(빈 목록) — 자료 계산(refresh)이 돌게
  if (!u.startsWith('/jangdaejang-calc/')) { r.writeHead(404); return r.end(); }
  let f = path.join(ROOT, u.slice(18)); if (u.endsWith('/')) f = path.join(f, 'index.html');
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
});
const sleep = ms => new Promise(ok => setTimeout(ok, ms));
function seed() {
  if (sessionStorage.getItem('otseed')) return; sessionStorage.setItem('otseed', '1');
  const now = Date.now(), y = now - 26 * 3600e3, log = [], long = '전세가와 매매가 차이가 줄어드는 단지는 보증금 안전을 먼저 살펴보는 게 좋아요. ';
  for (let i = 0; i < 8; i++) {
    log.push({ who: 'me', t: '어제 질문 ' + (i + 1), id: 'yq' + i, at: y + i * 120e3 });
    log.push({ who: 'bot', t: '어제 답 ' + (i + 1) + ' — ' + long.repeat(4), id: 'ya' + i, at: y + i * 120e3 + 60e3 });
  }
  /* 오늘 원고·대화는 한국 시각 '오늘' 안에 둠 — 3시간 전으로만 잡으면 00~03시(KST) 실행 때 어제 날짜가 돼 날짜 줄이 1개뿐(12/23 02:51 site_qa 실패) */
  const kstMid = Math.floor((now + 9 * 3600e3) / 864e5) * 864e5 - 9 * 3600e3;
  const t0 = Math.max(now - 3 * 3600e3, kstMid + 1e3), step = Math.max(1e3, Math.min(300e3, (now - t0) / 7));
  log.push({ who: 'bot', om: 1, id: 'om:test1219', at: t0, t: '좋은 아침이에요.\n오늘 아침 소식 첫 줄이에요.\n' + long.repeat(6) + '\n오늘 원고 끝 줄이에요.', choices: [] });
  for (let i = 0; i < 6; i++) {
    log.push({ who: 'me', t: '오늘 질문 ' + (i + 1), id: 'tq' + i, at: t0 + (i + 1) * step });
    log.push({ who: 'bot', t: '오늘 답 ' + (i + 1) + ' — ' + long.repeat(5), id: 'ta' + i, at: t0 + (i + 1) * step + step / 10 });
  }
  localStorage.setItem('jdj_asst_thread', JSON.stringify({ v: 1, st: null, log, meta: {} }));
  localStorage.setItem('jdj_nick', '장대장');
}
srv.listen(0, '127.0.0.1', async () => {
  const base = `http://127.0.0.1:${srv.address().port}/jangdaejang-calc/assistant/`;
  const br = await pw.chromium.launch();
  try {
    for (const W of [360, 412]) {
      for (const [lab, url] of [['그냥 열기', base], ['알림 주소(#m=om:…)', base + '?preview=assistant#m=om:test1219'], ['?from=push', base + '?from=push']]) {
        const ctx = await br.newContext({ viewport: { width: W, height: 780 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3, locale: 'ko-KR', serviceWorkers: 'block' });
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort()); await ctx.addInitScript(seed);
        const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
        await p.goto(url, { waitUntil: 'load' }); await sleep(3000);
        const v = await p.evaluate(() => {
          const om = document.querySelector('#chat [data-mid="om:test1219"]'); if (!om) return { none: 1 };
          const pv = om.previousElementSibling, top = (pv && pv.classList.contains('gday') ? pv : om).getBoundingClientRect().top;
          const se = document.scrollingElement, far = se.scrollHeight - (scrollY + innerHeight);
          const days = document.querySelectorAll('#chat .gday').length;
          const fu = om.querySelector('.fu') || (om.closest('.arow') || om).querySelector('.fu');
          return { top: Math.round(top), far: Math.round(far), days, gday: !!(pv && pv.classList.contains('gday')), fu: fu ? fu.textContent : '', fuN: fu ? fu.querySelectorAll('button[data-fu]').length : 0 };
        });
        check(`${W}px ${lab}: 오늘 아침 원고가 대화에 있음(여러 날 기록 — 날짜 줄 ${v.days}개)`, !v.none && v.days >= 2, v);
        check(`${W}px ${lab}: 오늘 날짜 줄이 화면 위쪽(${v.top}px)`, !v.none && v.top >= 0 && v.top < 200, v);
        check(`${W}px ${lab}: 맨 아래로 내려가 있지 않음(아래 남은 거리 ${v.far}px)`, v.far > 300, v);
        check(`${W}px ${lab}: 원고 끝 '장대장님, 오늘 이것도 챙겨 볼까요?' + 제안 단추`, /장대장님, 오늘 이것도 챙겨 볼까요\?/.test(v.fu) && v.fuN >= 1 && v.fuN <= 3, v);
        check(`${W}px ${lab}: 화면 글에 서비스 이름 자체 노출 규칙 그대로(제안 글)`, !/피클|뮤즈/.test(v.fu), v.fu);
        if (lab === '그냥 열기') {
          /* 관심 단지가 없는 기기: 시작 제안 → 누르면 관심 지역·단지 칸 */
          check(`${W}px 관심 없음: '관심 단지를 알려 주시면 매일 챙겨 드릴게요'`, /관심 단지를 알려 주시면 매일 챙겨 드릴게요/.test(v.fu), v.fu);
          await p.evaluate(() => document.querySelector('#chat button[data-fu="0"]').click()); await sleep(500);
          check(`${W}px 시작 제안 누르면 관심 지역·단지 칸 열림`, await p.evaluate(() => { const s = document.getElementById('setup'); return !!s && !s.hidden; }));
        }
        check(`${W}px ${lab}: 페이지 오류 없음`, !errs.length, errs);
        await ctx.close();
      }
    }
    /* 1/2: 아이폰처럼 브라우저가 밀린 자리를 스스로 맞춰 주지 않아도 · 손으로 만지면 바로 그만둠(읽는 사람을 끌어올리지 않음) */
    for (const touch of [0, 1]) { const ctx = await br.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'ko-KR', serviceWorkers: 'block' });
      await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort()); await ctx.addInitScript(seed); await ctx.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '*{overflow-anchor:none!important}'; document.head.appendChild(s); }));
      const p = await ctx.newPage(); await p.goto(base + '?from=push', { waitUntil: 'load' }); const top = () => p.evaluate(() => { const g = [...document.querySelectorAll('#chat .gday')].pop(); return g ? Math.round(g.getBoundingClientRect().top) : null; });
      if (!touch) { await sleep(3500); const v = await top(); check(`자리 보정이 없는 브라우저(아이폰처럼): 오늘 날짜 줄이 화면 위쪽(${v}px)`, v != null && v >= 0 && v < 200, v); }
      else { await sleep(1200); await p.evaluate(() => { window.dispatchEvent(new Event('touchstart')); window.scrollTo(0, scrollY + 700); }); await sleep(900); const v = await top(); check(`손으로 내려 읽기 시작하면 다시 끌어올리지 않음(${v}px)`, v != null && v < -300, v); }
      await ctx.close(); }
  } finally { await br.close(); srv.close(); }
  console.log(`asst-open-today(오늘 날짜부터·맞춤 제안): ${pass}개 통과, ${fail}개 실패`); process.exit(fail ? 1 : 0);
});
