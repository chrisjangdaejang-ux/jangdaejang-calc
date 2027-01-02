/* 내 비서 휴대폰 입력·보낸 뒤 화면 위치 회귀 시험(대표 12/11 12:08 삼성 안드로이드 설치 앱 실기기) — node tools/asst-keyboard-scroll-test.js </dev/null
   보고: ① 입력 중 글씨가 안 보여 스크롤을 다시 내려야 함 ② 보내고 나면 대화가 위로 튐(최신 답이 아래에 있어야 하는데).
   원인: 답이 여러 번 나눠 그려질 때마다(답 준비 → 카드 → 맞춤 소식 제안 → 도움이 됐나요) 마지막 줄을 부드럽게(smooth) 맨 아래로 맞추는 이동이 겹치고,
   키보드 여백(--gch-b)까지 바뀌어 내 질문보다 1천 px 가까이 위에서 멈춤 · 키보드가 열릴 때 늘어난 아래 여백 때문에 마지막 대화가 키보드·입력줄 뒤로 숨음.
   고친 것(assistant/index.html JDJ_PIN): 보내면 '내 질문 + 새 답'을 즉시 입력줄 바로 위에(답이 길면 답의 시작이 보이게), 손가락·휠로 직접 올리면 그대로 둠,
   키보드가 열리고 닫힐 때 대화 끝을 보고 있었으면 끝을 입력줄 바로 위에, 같은 값이면 다시 쓰지 않음.
   화면 확인(Playwright 412×915 휴대폰 · 가상 키보드 두 방식[visualViewport 만 줄어듦 / 화면 높이 자체가 줄어듦] · PC 1280×900) — playwright 가 없으면 화면 확인은 건너뜀.
   ASST_KB_URL=https://chrisjangdaejang-ux.github.io/jangdaejang-calc/assistant/ 를 주면 배포된 실제 주소에서 같은 시험(실작동 확인). */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.join(__dirname, '..'), read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const H = read('assistant/index.html');
let pass = 0, fail = 0;
const check = (n, c, x) => { if (c) pass++; else { fail++; console.log('  실패: ' + n + (x !== undefined ? ' ' + JSON.stringify(x).slice(0, 300) : '')); } };

/* ---------- ① 코드 ---------- */
check('보낸 뒤 따라가기(JDJ_PIN): 내 말이 늘면 sent()', /sent = MEN >= 0 && men > MEN/.test(H) && /if \(sent && READY && PIN\) \{ WANT = false; PIN\.sent\(\); return; \}/.test(H));
check('부드러운(smooth) 이동이 겹치지 않음 — 대화 줄 맞춤은 즉시', !/behavior: n > 1 \? 'smooth'/.test(H));
check('답이 길면 내 질문이 화면 위(답의 시작), 짧으면 끝이 입력줄 위', /if \(eb - mt <= V\.bot - V\.top\) to\(/.test(H) && /else to\(mt - V\.top\)/.test(H));
check('손가락·휠로 직접 움직이면 따라가기 끝', /\['touchmove', 'wheel'\]\.forEach\(function \(ev\) \{ addEventListener\(ev, function \(\) \{ FOL = 0; UT = Date\.now\(\); \}/.test(H));
/* 12/11 흔들림 원인: 다시 그리기 순서에 따라 '보냄'을 손가락으로 올린 뒤에야 알아채면 따라가기가 다시 켜져 맨 아래로 내려감 → 같은 질문(data-id)이면 손댄 뒤엔 따라가지 않음 */
check('손댄 뒤 늦게 알아챈 같은 질문은 따라가지 않음(시험 흔들림 원인 수정)', /if \(MEID === id0 && UT && UT >= MEAT\) return;/.test(H) && /new MutationObserver\(function \(\) \{ meChk\(\); fit\(\); \}\)/.test(H));
check('따라가지 않을 때 새 줄은 바닥 근처에서 보고 있을 때만', /if \(PIN\) \{ if \(PIN\.end\(\)\) PIN\.bottom\(\); return; \}/.test(H));
check('키보드 높이는 innerHeight - vv.height(화면이 밀려도 메뉴 자리로 안 돌아감)', /kh = vv \? Math\.round\(innerHeight - vv\.height\)/.test(H) && /kh > 80 \? kb : tabTop\(\)/.test(H));
check('같은 값이면 --gch-b·--gch-h 를 다시 쓰지 않음', /function setv\(k, v, o\) \{ if \(v === o\) return o;/.test(H));
check('키보드 열고 닫힐 때 대화 끝을 보고 있었으면 끝을 입력줄 위로', /if \(was && \(\(was !== LB && \(k \|\| kw\)\) \|\| \(hw && Math\.abs\(ih - hw\) > 80\)\)\)/.test(H));
check('입력 중 키보드가 열리는 동안 마지막 대화를 입력줄 위로(대표 12/12 08:04 — 끝 근처 120px 또는 아직 손대지 않았을 때만, 몇 번 다시 맞춤)', /NEAR = d != null && \(d <= 120 \|\| t < 0 \|\| UT <= PT\)/.test(H) && /\[120, 300, 600, 1000\]\.forEach/.test(H) && /if \(KBF\(\)\) KP\.pin\(\);/.test(H));
check('키보드로 보이는 영역이 밀려도 머리줄은 보이게(--vv-top)', /html\.vvk header\.top\{transform:translateY\(var\(--vv-top,0px\)\)\}/.test(H));
check('원고(omApply)·첫 화면(anchorEl·firstView) 그대로', /function omApply\(/.test(H) && /function anchorEl\(\)/.test(H) && /function firstView\(hid\)/.test(H));
console.log(`내 비서 입력·스크롤 코드: ${pass}개 통과, ${fail}개 실패`);

/* ---------- ② 화면 ---------- */
let pw = null; try { pw = require('playwright'); } catch (e) {}
if (!pw) { console.log('playwright 없음 — 화면 확인 건너뜀'); process.exit(fail ? 1 : 0); }
const LIVE = process.env.ASST_KB_URL || '';
const TY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (!u.startsWith('/jangdaejang-calc/')) { r.writeHead(404); return r.end(); }
  let f = path.join(ROOT, u.slice(18)); if (u.endsWith('/')) f = path.join(f, 'index.html');
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
});
const sleep = ms => new Promise(ok => setTimeout(ok, ms));
/* 긴 대화(대표 화면처럼): 지난 대화 + 오늘 톡 여러 개 + 카드형·긴 답 — 이 기기 대화 줄(localStorage)에 미리 넣음 */
function seed() {
  if (sessionStorage.getItem('kbseed')) return; sessionStorage.setItem('kbseed', '1');
  try { localStorage.removeItem('jdj_asst_thread'); } catch (e) {}
  const now = Date.now(), log = [], long = '잠실엘스 84㎡ 최근 실거래는 26억 5천만 원이에요. 한 달 전보다 3천만 원 올랐고, 같은 동네 비슷한 단지보다 조금 높은 편이에요. ';
  for (let i = 0; i < 16; i++) {
    log.push({ who: 'me', t: '질문 ' + (i + 1) + ' — 잠실엘스 시세랑 대출 얼마나 나오는지 알려줘', id: 'kq' + i, at: now - (60 - 2 * i) * 60e3 });
    log.push({ who: 'bot', t: '답 ' + (i + 1) + ' — ' + long.repeat(1 + (i % 4)), id: 'ka' + i, at: now - (59 - 2 * i) * 60e3 });
  }
  localStorage.setItem('jdj_asst_thread', JSON.stringify({ v: 1, st: null, log, meta: {} }));
}
async function measure(p) {
  return p.evaluate(() => {
    const i = document.getElementById('gcIn'), vv = window.visualViewport, se = document.scrollingElement || document.documentElement;
    const ir = i.getBoundingClientRect(), bar = document.querySelector('#chat .gch-in').getBoundingClientRect();
    const log = document.querySelector('#chat .gch-log'), mes = log.querySelectorAll('.gb.me'), me = mes[mes.length - 1], mr = me.getBoundingClientRect();
    const nx = me.nextElementSibling, nr = nx ? nx.getBoundingClientRect() : null, last = log.lastElementChild.getBoundingClientRect();
    const hd = document.querySelector('header.top'), hcs = hd && getComputedStyle(hd), top = hd && (hcs.position === 'sticky' || hcs.position === 'fixed') ? Math.max(0, hd.getBoundingClientRect().bottom) : 0;
    const vt = vv ? vv.offsetTop : 0, vb = vv ? vv.offsetTop + vv.height : innerHeight;
    return { sy: Math.round(scrollY), max: Math.round(se.scrollHeight - innerHeight), ih: innerHeight, vt: Math.round(vt), vb: Math.round(vb), top: Math.round(top),
      inTop: Math.round(ir.top), inBot: Math.round(ir.bottom), barTop: Math.round(bar.top), meTop: Math.round(mr.top), meBot: Math.round(mr.bottom), meText: me.textContent.trim().slice(0, 30),
      nxTop: nr ? Math.round(nr.top) : null, lastBot: Math.round(last.bottom), noteBot: (() => { const n = document.getElementById('aiNote'), r = n && n.getBoundingClientRect(); return r && r.height ? Math.round(r.bottom) : 0; })(), focus: document.activeElement === i, val: i.value };
  });
}
/* 가상 키보드: visual = Chrome 안드로이드 기본(보이는 영역 visualViewport 만 줄고 innerHeight 그대로), content = 화면 높이 자체가 줄어듦(innerHeight·visualViewport 함께) */
async function kbOpen(p, mode, W, Hh, KB) {
  if (mode === 'content') { await p.setViewportSize({ width: W, height: Hh - KB }); return; }
  await p.evaluate(kb => { const vv = window.visualViewport, H0 = innerHeight; window.__kbOff = 0;
    Object.defineProperty(vv, 'height', { configurable: true, get: () => H0 - kb });
    Object.defineProperty(vv, 'offsetTop', { configurable: true, get: () => window.__kbOff || 0 });
    vv.dispatchEvent(new Event('resize')); window.dispatchEvent(new Event('resize')); }, KB);
}
async function phone(br, base, mode, tag) {
  const W = 412, Hh = 915, KB = 330;
  const ctx = await br.newContext({ viewport: { width: W, height: Hh }, isMobile: true, hasTouch: true, deviceScaleFactor: 2.625, locale: 'ko-KR', serviceWorkers: 'block' });
  if (!LIVE) await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await ctx.addInitScript(seed);
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(base, { waitUntil: 'load' }); await sleep(LIVE ? 5000 : 2500);
  /* 대화 끝까지 내려 입력칸을 누름 */
  await p.evaluate(() => window.scrollTo(0, document.scrollingElement.scrollHeight)); await sleep(300);
  await p.tap('#gcIn'); await sleep(150);
  await kbOpen(p, mode, W, Hh, KB); await sleep(500);
  const k0 = await measure(p);
  check(`${tag} 키보드 열림: 입력칸이 키보드 바로 위에 보임`, k0.inTop >= k0.vt && k0.inBot <= k0.vb && k0.vb - k0.inBot < 80, k0);
  check(`${tag} 키보드 열림: 마지막 대화가 입력줄 바로 위(키보드·입력줄 뒤로 숨지 않음)`, k0.lastBot <= k0.barTop + 2 && k0.barTop - Math.max(k0.lastBot, k0.noteBot) < 80, k0)   /* 대화와 입력줄 사이에는 AI 안내 줄(약 50px)만 — 빈칸은 80px 아래 */;
  /* 한 글자씩 입력 — 그 사이 Chrome 이 보이는 영역을 살짝 밀어도(visualViewport scroll) 입력칸은 보이는 영역 안, 대화는 튀지 않음 */
  const ys = [], vis = [];
  const word = '잠실엘스 84 시세와 대출 한도';
  for (let i = 0; i < word.length; i++) {
    await p.keyboard.type(word[i]); await sleep(35);
    if (mode === 'visual' && i === 6) { await p.evaluate(() => { window.__kbOff = 120; visualViewport.dispatchEvent(new Event('scroll')); }); await sleep(120); }
    if (mode === 'visual' && i === 12) { await p.evaluate(() => { window.__kbOff = 0; visualViewport.dispatchEvent(new Event('scroll')); }); await sleep(120); }
    const m = await measure(p); ys.push(m.sy + m.vt); vis.push(m.inTop >= m.vt - 1 && m.inBot <= m.vb + 1 ? 1 : 0);
  }
  const k1 = await measure(p);
  check(`${tag} 입력 중: 글자마다 입력칸이 보이는 영역 안(${vis.filter(Boolean).length}/${vis.length})`, vis.every(Boolean), vis);
  check(`${tag} 입력 중: 대화가 튀지 않음(보이는 대화 위치 변화 ${Math.max(...ys) - Math.min(...ys)}px)`, Math.max(...ys) - Math.min(...ys) <= 2, ys);
  check(`${tag} 입력 중: 입력한 글자 그대로`, k1.val === word && k1.focus, k1);
  /* 보냄 → 내 질문 + 새 답이 입력줄 위에 보임(답이 길면 답의 시작) */
  await p.keyboard.press('Enter'); await sleep(LIVE ? 6000 : 2500);
  const s1 = await measure(p);
  check(`${tag} 보낸 뒤: 방금 보낸 내 질문이 보임(위로 튀지 않음)`, s1.meText.indexOf('잠실엘스 84') === 0 && s1.meTop >= s1.top - 1 && s1.meBot <= s1.barTop + 1, s1);
  check(`${tag} 보낸 뒤: 새 답의 시작이 보임`, s1.nxTop != null && s1.nxTop < s1.barTop - 20 && s1.nxTop > s1.top, s1);
  check(`${tag} 보낸 뒤: 답이 짧으면 끝까지 · 길면 내 질문이 화면 위쪽`, s1.lastBot <= s1.barTop + 2 || s1.meTop - s1.top < 60, s1);
  check(`${tag} 보낸 뒤: 입력칸 그대로 보임`, s1.inTop >= s1.vt && s1.inBot <= s1.vb, s1);
  /* 보내자마자 손가락으로 끌어 올려 예전 대화를 읽는 중 → 답이 그려져도 강제로 내리지 않음 */
  await p.evaluate(() => { document.getElementById('gcIn').value = ''; });
  const n0 = await p.evaluate(() => document.querySelectorAll('#chat .gb.me').length);
  await p.type('#gcIn', '헬리오시티 시세'); await p.keyboard.press('Enter');
  await p.waitForFunction(n => document.querySelectorAll('#chat .gb.me').length > n, n0, { timeout: 8000 }).catch(() => {});
  await p.evaluate(() => { window.dispatchEvent(new Event('touchmove')); window.scrollTo(0, Math.max(0, scrollY - 1500)); });
  const u0 = await measure(p); await sleep(LIVE ? 5000 : 2000); const u1 = await measure(p);
  check(`${tag} 위로 올려 읽는 중: 강제로 내리지 않음(${u0.sy}→${u1.sy})`, Math.abs(u1.sy - u0.sy) <= 40, [u0.sy, u1.sy, u1.max]);
  check(`${tag} 화면 오류 없음`, !errs.length, errs);
  await ctx.close();
  return { k0, s1 };
}
/* 대표 12/12 08:04(삼성 키보드): 대화 끝까지 내리지 않은 채(처음 연 화면·끝 근처) 입력칸을 누르고 키보드가 조금씩 올라오면(보이는 영역이 줄고 아래로 밀림)
   마지막 대화가 입력줄 뒤로 가려지면 안 됨 + 머리줄은 보이는 영역 안. 위로 올려 읽는 중이면 키보드가 열려도 그대로 */
async function typingPin(br, base, how) {
  const W = 412, Hh = 915, tag = `412px 입력 중 키보드(${how})`;
  const ctx = await br.newContext({ viewport: { width: W, height: Hh }, isMobile: true, hasTouch: true, deviceScaleFactor: 2.625, locale: 'ko-KR', serviceWorkers: 'block' });
  if (!LIVE) await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await ctx.addInitScript(seed);
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(base, { waitUntil: 'load' }); await sleep(LIVE ? 5000 : 2500);
  if (how === 'near') await p.evaluate(() => { window.dispatchEvent(new Event('touchmove')); window.scrollTo(0, document.scrollingElement.scrollHeight - innerHeight - 90); });
  if (how === 'partial') await p.evaluate(() => { window.dispatchEvent(new Event('touchmove')); const bs = document.querySelectorAll('#chat .gch-log .gb.bot'), l = bs[bs.length - 1], bar = document.querySelector('#chat .gch-in').getBoundingClientRect(), r = l.getBoundingClientRect();
    window.scrollBy(0, r.top - (bar.top - 40)); });   // 마지막 답의 첫 줄만 입력줄 위에 보임(대표 화면)
  if (how === 'reading') await p.evaluate(() => { window.dispatchEvent(new Event('touchmove')); window.scrollTo(0, Math.max(0, document.scrollingElement.scrollHeight - innerHeight - 1600)); });
  await sleep(300);
  const b0 = await measure(p);
  await p.tap('#gcIn'); await sleep(60);
  /* 키보드가 3단계로 올라옴(삼성 키보드 애니메이션) — 마지막엔 브라우저가 보이는 영역을 120px 아래로 밈 */
  await p.evaluate(async () => { const vv = window.visualViewport, H0 = innerHeight; window.__kb = 0; window.__kbOff = 0;
    Object.defineProperty(vv, 'height', { configurable: true, get: () => H0 - window.__kb });
    Object.defineProperty(vv, 'offsetTop', { configurable: true, get: () => window.__kbOff || 0 });
    for (const [kb, off] of [[110, 0], [240, 0], [330, 0], [330, 120]]) { window.__kb = kb; window.__kbOff = off; vv.dispatchEvent(new Event('resize')); vv.dispatchEvent(new Event('scroll')); await new Promise(r => setTimeout(r, 70)); } });
  await sleep(1200);
  const k = await measure(p), hd = await p.evaluate(() => { const r = document.querySelector('header.top').getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom) }; });
  if (how === 'reading') {
    check(`${tag}: 위로 올려 읽는 중이면 그대로(보이는 대화 위치 ${b0.sy}→${k.sy + k.vt})`, Math.abs(k.sy + k.vt - b0.sy) <= 130 && k.lastBot > k.barTop + 300, { b0: b0.sy, k });
  } else {
    check(`${tag}: 마지막 대화 끝이 입력줄 바로 위(가려지지 않음)`, k.lastBot <= k.barTop + 2 && k.barTop - k.lastBot < 160 && k.lastBot > k.vt, k);
  }
  check(`${tag}: 머리줄이 보이는 영역 안(화면 밖으로 밀리지 않음)`, hd.t >= k.vt - 1 && hd.b <= k.vt + 90, { hd, vt: k.vt });
  check(`${tag}: 입력칸이 보이는 영역 안·포커스 유지`, k.inTop >= k.vt && k.inBot <= k.vb && k.focus, k);
  check(`${tag}: 화면 오류 없음`, !errs.length, errs);
  await ctx.close();
}
async function desktop(br, base) {
  const ctx = await br.newContext({ viewport: { width: 1280, height: 900 }, locale: 'ko-KR', serviceWorkers: 'block' });
  if (!LIVE) await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await ctx.addInitScript(seed);
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(base, { waitUntil: 'load' }); await sleep(LIVE ? 5000 : 2500);
  await p.evaluate(() => window.scrollTo(0, document.scrollingElement.scrollHeight)); await sleep(300);
  await p.click('#gcIn'); await p.keyboard.type('잠실엘스 84 시세'); await p.keyboard.press('Enter'); await sleep(LIVE ? 6000 : 2500);
  const s = await measure(p);
  check('PC 1280: 보낸 내 질문·새 답 시작이 화면 안', s.meTop >= s.top - 1 && s.meBot <= s.ih && s.nxTop != null && s.nxTop < s.ih - 20, s);
  check('PC 1280: 입력칸이 화면 안', s.inTop >= 0 && s.inBot <= s.ih, s);
  check('PC 1280: --gch-b 안 씀(휴대폰 전용)', await p.evaluate(() => !document.documentElement.style.getPropertyValue('--gch-b')));
  check('PC 1280: 화면 오류 없음', !errs.length, errs);
  await ctx.close();
  return s;
}
(async () => {
  let base = LIVE;
  if (!base) { await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); base = `http://127.0.0.1:${srv.address().port}/jangdaejang-calc/assistant/`; }
  const br = await pw.chromium.launch();
  const R = {};
  for (const mode of ['visual', 'content']) R[mode] = await phone(br, base, mode, `412px 키보드(${mode})`);
  for (const how of ['first', 'near', 'partial', 'reading']) await typingPin(br, base, how);
  R.pc = await desktop(br, base);
  await br.close(); try { srv.close(); } catch (e) {}
  const f = r => `보낸 뒤 내 질문 위치 ${r.s1.meTop}px(머리줄 ${r.s1.top}·입력줄 ${r.s1.barTop}) · 답 시작 ${r.s1.nxTop}px · 키보드 열 때 마지막 대화 끝 ${r.k0.lastBot}px`;
  console.log('  수치 visual: ' + f(R.visual)); console.log('  수치 content: ' + f(R.content));
  console.log(`내 비서 입력·스크롤(코드+화면${LIVE ? ' · 실제 주소' : ''}): ${pass}개 통과, ${fail}개 실패`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('  실패: 화면 확인 오류', e && e.message); try { srv.close(); } catch (_) {} process.exit(1); });
