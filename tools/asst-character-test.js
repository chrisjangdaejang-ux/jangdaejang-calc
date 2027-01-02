/* 내 비서 캐릭터 시험(대표 12/11 14:21 — 확정 디자인 8가지 상태를 실제 작동 상태에 연결) — node tools/asst-character-test.js </dev/null
   ① 코드: 상태 7가지 + 누름, 위험·확인 필요 답은 웃지 않음, 이름 무해화(최대 10자·HTML 기호 제거), 움직임 끄기·기기 동작 줄이기, AI 호출·서버 비용 0
   ② 화면(Playwright 있으면): 아이폰 390×844(webkit 이 있으면 webkit) · 안드로이드 412×915 · PC 1366×900
      첫 화면 큰 비서·입력줄 작은 비서 · 입력 중 → 실제 질문 → 계산 중 → 답변 완료 · 위험 답 진지한 표정 · 새 소식 · 이름 저장·새로고침 유지·XSS 무해
      · 움직임 끄기·동작 줄이기·화면 밖·백그라운드에서 애니메이션 멈춤 · 입력줄·키보드 자리 간섭 없음 · 첫 화면 표시 시간(캐릭터 있음/없음 비교)
   ASST_CHAR_URL=https://chrisjangdaejang-ux.github.io/jangdaejang-calc/assistant/ 를 주면 배포 주소에서 같은 화면 시험. */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.join(__dirname, '..'), read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const H = read('assistant/index.html'), JS = read('assets/asst-bot.js'), SW = read('sw.js');
let pass = 0, fail = 0;
const check = (n, c, x) => { if (c) pass++; else { fail++; console.log('  실패: ' + n + (x !== undefined ? ' ' + JSON.stringify(x).slice(0, 300) : '')); } };

/* ---------- ① 코드 ---------- */
const B = require('../assets/asst-bot.js');
check('상태 7가지(평상시·입력 중·음성·계산 중·완료·새 소식·확인 필요)', ['idle', 'listen', 'voice', 'think', 'happy', 'alert', 'serious'].every(s => B.STATES.includes(s) && (s === 'idle' || new RegExp('\\.jbot\\.st-' + s + ' ').test(B.CSS))));
check('디자인 원본 색(#4338CA·#3730A3·#EEF2FF·램프 #22D3EE)·그림 viewBox', ['#4338CA', '#3730A3', '#EEF2FF', '#22D3EE'].every(c => B.liveSvg().includes(c)) && /M18 57 L60 23 L102 57/.test(B.liveSvg()));
check('누름: 0.25초 눌림 + 짧은 눈웃음(확인 필요·계산 중엔 깜빡임만)', /\.jbot\.tap \.b\{animation:none!important;transform:scale\(\.9\)/.test(B.CSS) && /\}, 250\);/.test(JS) && /soft = s === 'serious' \|\| s === 'think'/.test(JS));
check('깜빡임 3~5초 무작위(JS — 대표 12/12 한눈에 보이게)', /3000 \+ Math\.random\(\) \* 2000/.test(JS));
check('평상시 둥실 3~4px(크기별 --bob: 입력줄 9·대화 속 얼굴 10·큰 비서 5 그림 단위)·고개 갸웃·램프 깜빡', /--bob:9px;--tl:3deg/.test(B.CSS) && /\.jbot-hero,\.jbot-mini\{cursor:pointer\}\.jbot-hero\{--bob:5px/.test(B.CSS) && /\.jbot-mini\{width:34px;height:34px;--bob:10px\}/.test(B.CSS) && /\.jbot\.live \.lp\{animation:jb-lp/.test(B.CSS) && /rotate\(var\(--tl,3deg\)\)/.test(B.CSS));
check('가장 최근 비서 말의 얼굴 하나만 움직임(지난 얼굴은 멈춘 그림)', /m0\.parentNode\.innerHTML = face\(\)/.test(JS) && /mm\.className = 'jbot-mini'/.test(JS));
check('동작 줄이기 = 눈 깜빡임만(몸·눈동자 움직임 없음)', /if \(!mo && vis && !doc\.hidden\) \{ blinkLater\(\); if \(!red\) glanceLater\(\); \}/.test(JS));
check('비서를 누르면 비서 이름·움직임 설정(글 쓰는 중엔 열지 않음)', /function openBotSet\(\)/.test(H) && /onOpen: openBotSet/.test(H) && /typeof o\.onOpen !== 'function' \|\| writing\(\)/.test(JS) && /dock\.title = TIP/.test(JS));
check('새 소식은 1~2번만 움직이고 멈춤(무한 반복 아님)', /\.jbot\.st-alert \.lp\{fill:#F59E0B;animation:jb-pl \.7s ease-in-out 2\}/.test(B.CSS) && /\.jbot\.st-alert \.b\{animation:jb-wg \.9s ease-in-out 2\}/.test(B.CSS));
check('답변 완료 눈웃음은 한 번(1번 폴짝) 뒤 1.6초에 평상시', /jb-hb 1\.1s ease 1/.test(B.CSS) && /over\('happy', 1600, 'done'\)/.test(JS));
check('기기 동작 줄이기·움직임 끄기·화면 밖·백그라운드 멈춤 규칙', /prefers-reduced-motion:reduce\)\{\.jbot \*\{animation:none!important/.test(B.CSS) && /\.jbot\.still \*\{animation:none!important/.test(B.CSS) && /\.jbot\.paused \*\{animation-play-state:paused!important\}/.test(B.CSS) && /IntersectionObserver/.test(JS) && /visibilitychange/.test(JS));
check('AI 호출·서버 요청 없음(fetch·XHR·sendBeacon 없음)', !/fetch\(|XMLHttpRequest|sendBeacon|import\(/.test(JS));
check('음성: 새 마이크 권한 요청 없음 — 기존 말로 묻기 마이크(.jv-mic.on)만 따라감', !/getUserMedia|SpeechRecognition|AudioContext/.test(JS) && /\.jv-mic/.test(JS));
/* 위험·확인 필요 판정 — 웃는 표정 금지 */
const RISKY = ['전세가율이 높아 보증금을 돌려받지 못할 위험이 있어요', '손실이 날 수 있어요', '세법 개정안은 아직 공포 전이라 확정되지 않았어요', '이 단지는 자료가 부족해 확인하지 못했어요', '오늘 자료를 불러오지 못했어요', '주의할 점: 대출 한도를 초과해요', '확인이 필요해요', '경매로 넘어간 집이에요', '오류가 났어요'];
const CALM = ['잠실엘스 84㎡ 최근 실거래는 26억 5천만 원이에요', '취득세는 2,970만 원이에요', '청약 가점은 52점이에요', '안녕하세요, 저는 AI 비서예요'];
check('위험·손실·확인 필요 답 → 웃지 않음', RISKY.every(t => B.riskOf(t)), RISKY.filter(t => !B.riskOf(t)));
check('평범한 답 → 웃어도 됨', CALM.every(t => !B.riskOf(t)), CALM.filter(t => B.riskOf(t)));
B._reset(); check('완료 판정: 위험 답 serious, 평범한 답 happy, 위험을 물은 질문엔 웃지 않음', B.answered('손실 위험이 있어요') === 'serious' && B.answered('26억이에요') === 'happy' && B.answered('보증금은 얼마인가요?', '깡통전세 위험한지 알려줘') === 'calm');
B._reset();
/* 이름 */
const XSS = ['<img src=x onerror=alert(1)>', '"><script>alert(1)</script>', "'+alert(1)+'", '\u202E역방향\u0000', '가나다라마바사아자차카타파하'];
const cleaned = XSS.map(B.cleanName);
check('이름: 꺾쇠·따옴표·스크립트 기호·보이지 않는 글자 제거, 최대 10자', cleaned.every(c => !/[<>"'`&=\u202E\u0000]/.test(c) && Array.from(c).length <= 10), cleaned);
const BRAND = require('../assets/brand.js');
check('이름: 빈 값·기호만이면 기본 이름', B.cleanName('<<>>') === '' && B.MAX === 10);
check('기본 캐릭터 이름은 assets/brand.js CHAR_NAME 한 곳(지금 값 집예보 비서 — 후보 예보는 상표 확인 전)', BRAND.CHAR_NAME === '집예보 비서' && B.DEF === BRAND.CHAR_NAME && !/집예보 비서'/.test(JS));
check('화면: brand.js 를 캐릭터보다 먼저 읽고, 기본 이름은 CHAR_NAME 에서', /<script src="\.\.\/assets\/brand\.js\?v=\d+"><\/script>\n<script src="\.\.\/assets\/asst-bot\.js/.test(H) && /var BOTNM0 = \(window\.JDJ_BRAND && window\.JDJ_BRAND\.CHAR_NAME\)/.test(H));
check('이용자가 지어 준 이름이 먼저', /var BOTNM = \(window\.JDJ_BOT && window\.JDJ_BOT\.name\(\) !== window\.JDJ_BOT\.DEF\) \? window\.JDJ_BOT\.name\(\) : \(\(window\.JDJ_BRAND && window\.JDJ_BRAND\.CHAR_NAME\)/.test(H));
/* 공용 연결 지점(3D 캐릭터가 얹을 곳) */
{ const seen = []; const off = B.onState((s, why) => seen.push(s)); B.setState('think', { on: true }); B.setState('think', { on: false }); B.setState('serious', { ms: 50 }); off(); B.setState('think', { on: true });
  check('공용 setState·onState: 상태 이름 7가지로 알림, 끊으면 더 안 옴', seen[0] === 'idle' && seen.includes('think') && seen.includes('serious') && !seen.slice(seen.lastIndexOf('serious') + 1).includes('think'), seen); B._reset(); }
check('평상시 움직임 무작위(눈동자 2.5~7초·박자·두 번 깜빡임)', /2500 \+ Math\.random\(\) \* 4500/.test(JS) && /--fl', \(3\.6 \+ Math\.random\(\) \* 1\.8\)/.test(JS) && /Math\.random\(\) < 0\.18/.test(JS) && !/jb-gl 8s/.test(B.CSS));
/* 화면 연결 */
check('화면이 캐릭터 파일을 불러옴(asst-bot.js?v=)', /<script src="\.\.\/assets\/asst-bot\.js\?v=\d+"><\/script>/.test(H));
check('대화 속 얼굴은 캐릭터(class="av" 유지, 없으면 예전 그림)', /var AVT = BOT \? '<span class="av" aria-hidden="true">' \+ BOT\.face\(\)/.test(H));
check('대화 속 얼굴 36px(36~44px 범위)', /\.arow \.av:has\(\.bot-face\),\.arow \.av:has\(\.jbot\)\{width:36px;height:36px/.test(H));
check('설정: 비서 이름·움직임(이름 칸 최대 10자 · 움직임 끄기)', /data-pan="botset"/.test(H) && /id="bsName" maxlength="10"/.test(H) && /캐릭터 움직임 끄기/.test(H) && /'handoff', 'botset'\]/.test(H));
check('바뀐 이름은 글자로만(textContent) 안내', /\$\('bsMsg'\)\.textContent = '이제 ‘' \+ BOTNM/.test(H));
check('2차: 새 소식 연결 켬 · 음성 켬(12/25 이 화면에도 마이크 voice.js)', /BOT\.attach\(\{ chat: \$\('chat'\), news: true, voice: true, onOpen: openBotSet \}\)/.test(H) && /voice\.js\?v=\d+/.test(H) && /var NEWS = o\.news === true, VOICE = o\.voice === true/.test(JS));
check('안내 문구(투자 권유 아님)는 서비스 이름 그대로', /esc\(BOTNM0\) \+ '는 공공 자료로 답하며 투자 권유가 아니에요/.test(H));
check('첫 화면 뒤 한 번: 아침 첫 접속 인사·새 소식·자료 못 불러옴 연결', /BOTUI\.ready\(new Date\(\)\.getHours\(\) < 12 \? TODAY : ''\); if \(LOADERR\) BOT\.serious\(6000\)/.test(H));
check('원고(omApply)·첫 화면(firstView) 그대로', /function omApply\(/.test(H) && /function firstView\(hid\)/.test(H));
check('화면 판 표시 10 이상(오래 둔 탭 새 판)', +(/name="jdj-asst-v" content="(\d+)"/.exec(H) || [0, 0])[1] >= 10);
check('서비스 워커 판 올림(jdj-v583 이상)', +(/jdj-v(\d+)/.exec(SW) || [0, 0])[1] >= 583);
check('투자 권유 말(사세요·기회) 없음', !/사세요|매수 기회|투자 기회|좋은 기회/.test(JS));
check('파일 크기 작음(31KB 이하(12/19 대화 속 얼굴 깜빡 +0.5KB) — 첫 화면 속도)', Buffer.byteLength(JS) < 31000, Buffer.byteLength(JS));
console.log(`내 비서 캐릭터 코드: ${pass}개 통과, ${fail}개 실패`);

/* ---------- ② 화면 ---------- */
let pw = null; try { pw = require(process.env.PLAYWRIGHT_PATH || 'playwright'); } catch (e) {}
if (!pw) { console.log('playwright 없음 — 화면 확인 건너뜀'); process.exit(fail ? 1 : 0); }
const LIVE = process.env.ASST_CHAR_URL || '';
const TY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (!u.startsWith('/jangdaejang-calc/')) { r.writeHead(404); return r.end(); }
  let f = path.join(ROOT, u.slice(18)); if (u.endsWith('/')) f = path.join(f, 'index.html');
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
});
const sleep = ms => new Promise(ok => setTimeout(ok, ms));
const st = p => p.evaluate(() => { const d = document.querySelector('.jbot-dock'); return d && d.getAttribute('data-st'); });
/* 움직이는 애니메이션 수(멈춤이면 0) */
const running = (p, sel) => p.evaluate(s => { let n = 0; document.querySelectorAll(s).forEach(el => el.getAnimations({ subtree: true }).forEach(a => { if (a.playState === 'running' && !(window.CSSTransition && a instanceof CSSTransition)) n++; })); return n; }, sel);
async function waitSt(p, want, ms) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (want.includes(await st(p))) return true; await sleep(60); } return false; }

(async () => {
  let base = LIVE;
  if (!base) { await new Promise(ok => srv.listen(0, ok)); base = `http://127.0.0.1:${srv.address().port}/jangdaejang-calc/assistant/`; }
  const chromium = await pw.chromium.launch();
  let wk = null; try { wk = await pw.webkit.launch(); } catch (e) { wk = null; }
  const shots = path.join(require('os').tmpdir(), 'asst-char');
  try { fs.mkdirSync(shots, { recursive: true }); } catch (e) {}
  const VIEWS = [
    { n: '아이폰 390×844' + (wk ? '(webkit)' : '(chromium)'), b: wk || chromium, o: { viewport: { width: 390, height: 844 }, isMobile: !wk, hasTouch: true, deviceScaleFactor: 2, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' } },
    { n: '안드로이드 412×915', b: chromium, o: { viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } },
    { n: 'PC 1366×900', b: chromium, o: { viewport: { width: 1366, height: 900 } } }
  ];
  for (const V of VIEWS) {
    /* 입력칸 왼쪽 작은 비서는 12/28 대표 승인으로 휴대폰 화면에서 뺌(asst-tidy ⑥) → 기본 화면에는 없어야 하고, 그 밖의 모양·표정은 정리를 끈 화면(?tidy=0)에서 봄 */
    if (V.o.viewport.width < 1024) { const c0 = await V.b.newContext(V.o), q0 = await c0.newPage(); await q0.goto(base, { waitUntil: 'load' }); await q0.waitForSelector('.jbot-dock', { state: 'attached', timeout: 15000 }).catch(() => {}); await sleep(600); const d0 = await q0.evaluate(() => { const d = document.querySelector('.jbot-dock'); return d ? d.getBoundingClientRect().width : -1; }); check(V.n + ': 기본 화면에는 입력칸 왼쪽 비서 얼굴이 없음(12/28)', d0 === 0, d0); await c0.close(); }
    const ctx = await V.b.newContext(V.o); await ctx.addInitScript(() => { try { localStorage.setItem('jdj_tidy_off', '1'); } catch (e) {} }); const p = await ctx.newPage(), errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(base, { waitUntil: 'load' });
    await p.waitForSelector('.jbot-dock svg', { timeout: 15000 }).catch(() => {});
    await sleep(1200);
    const L = await p.evaluate(() => {
      const d = document.querySelector('.jbot-dock'), i = document.getElementById('gcIn'), s = [...document.querySelectorAll('#chat .gch-in > button[type=submit], #chat .gch-in > .jv-mic')].find(x => x.getBoundingClientRect().width > 0), h = document.querySelector('.arow.hero .jbot-hero');
      const z = parseFloat(getComputedStyle(document.documentElement).zoom) || 1;   // PC 는 화면 전체 1.125배(aplus.css) — CSS 크기로 환산
      const r = x => { if (!x) return null; const b = x.getBoundingClientRect(); return { left: b.left / z, right: b.right / z, top: b.top / z, width: b.width / z, height: b.height / z }; };
      const av = document.querySelector('.arow:not(.hero) .av');
      return { d: r(d), i: r(i), s: r(s), h: r(h), av: r(av), sw: document.documentElement.scrollWidth, iw: innerWidth, nm: (document.querySelector('.arow .nm') || {}).textContent };
    });
    const tag = V.n + ': ';
    check(tag + '입력줄 왼쪽 작은 비서(36~46px)', L.d && L.d.width >= 36 && L.d.width <= 46 && L.d.height <= 50, L.d);
    check(tag + '작은 비서가 입력칸·보내기와 겹치지 않음', L.d && L.i && L.d.right <= L.i.left + 1 && L.i.right <= L.s.left + 1, [L.d, L.i, L.s]);
    check(tag + '입력칸 너비 충분(휴대폰 200px 이상)', L.i && L.i.width >= 200, L.i && L.i.width);
    check(tag + '가로 넘침 없음', L.sw <= L.iw + 1, [L.sw, L.iw]);
    check(tag + '첫 화면(대화 없음) 큰 비서 84~120px(첫 방문은 조금 크게 — assets/bot3d-mount.js b3-first 96·120px)', L.h && L.h.width >= 84 && L.h.width <= 120, L.h);
    check(tag + '오류 없음', !errs.length, errs);
    await p.screenshot({ path: path.join(shots, V.o.viewport.width + '-first.png') });
    /* 자료를 못 불러온 첫 화면이면 확인 필요 → 6초 뒤 평상시 */
    const lderr = await p.evaluate(() => !document.getElementById('lderr').hidden);
    if (lderr) { check(tag + '자료 못 불러옴 → 확인 필요 표정', ['serious'].includes(await st(p)) || await waitSt(p, ['serious'], 1500), await st(p)); await waitSt(p, ['idle'], 8000); }
    check(tag + '평상시(idle)', await st(p) === 'idle', await st(p));
    if (V.o.viewport.width === 412) {   // 평상시 움직임 무작위: 16초 동안 깜빡임 간격·눈동자 위치가 매번 다름
      const RN = await p.evaluate(async () => {
        window.JDJ_BOT._reset(); const d = document.querySelector('.jbot-dock'), bt = [], gl = [];
        new MutationObserver(() => { if (d.classList.contains('blink')) bt.push(performance.now()); if (d.getAttribute('data-gl') !== gl[gl.length - 1]) gl.push(d.getAttribute('data-gl')); }).observe(d, { attributes: true, attributeFilter: ['class', 'data-gl'] });
        await new Promise(r => setTimeout(r, 16000));
        const b1 = bt.filter((x, k) => !k || x - bt[k - 1] > 400), iv = []; for (let k = 1; k < b1.length; k++) iv.push(Math.round(b1[k] - b1[k - 1]));   // 두 번 깜빡임(0.13초 뒤 한 번 더)은 첫 깜빡임으로 묶어 잼 — 둘째 깜빡임부터 재면 다음 간격이 0.13초 짧게 나와 2.9초 경계에 걸리던 흔들림(main 에서도 재현 12/26)
        return { bt: bt.length, iv, gl: gl.filter(Boolean), fl: d.style.getPropertyValue('--fl') };
      });
      const big = RN.iv.filter(x => x > 400);   // 두 번 깜빡임(0.26초)은 빼고
      check(tag + '평상시: 깜빡임 3~7초 불규칙(간격이 모두 같지 않음)', big.length >= 1 && big.every(x => x >= 2900 && x <= 5300) && (big.length < 2 || new Set(big.map(x => Math.round(x / 20))).size > 1), RN);
      check(tag + '평상시: 눈동자가 무작위로 다른 곳을 봄(연속 같은 곳 없음)', RN.gl.length >= 2 && RN.gl.every((g, k) => !k || g !== RN.gl[k - 1]), RN);
    }
    /* ② 입력 중 */
    const i0 = await p.evaluate(() => document.getElementById('gcIn').getBoundingClientRect().toJSON());
    await p.click('#gcIn'); await p.keyboard.type('잠실엘스 시세', { delay: 10 });
    check(tag + '입력 중 → 입력칸 쪽을 봄(listen)', await waitSt(p, ['listen'], 1500), await st(p));
    const i1 = await p.evaluate(() => document.getElementById('gcIn').getBoundingClientRect().toJSON());
    check(tag + '표정이 바뀌어도 입력칸 자리·크기 그대로', Math.abs(i0.width - i1.width) < 1 && Math.abs(i0.left - i1.left) < 1, [i0, i1]);
    /* ④ 계산 중 → ⑤ 완료(실제 질문) */
    await p.fill('#gcIn', '');
    await p.evaluate(() => {
      window.__seq = []; window.__typ = 0; const d = document.querySelector('.jbot-dock'), log = document.querySelector('#chat .gch-log');
      new MutationObserver(() => { const s = d.getAttribute('data-st'); if (window.__seq[window.__seq.length - 1] !== s) window.__seq.push(s); }).observe(d, { attributes: true, attributeFilter: ['data-st'] });
      new MutationObserver(() => { if (log.querySelector('.atyp')) window.__typ = 1; }).observe(log, { childList: true });
    });
    await p.fill('#gcIn', '9억 아파트 살 때 취득세 얼마야'); await p.press('#gcIn', 'Enter');
    await sleep(3500);
    const R1 = await p.evaluate(() => ({ seq: window.__seq.slice(), typ: window.__typ }));
    check(tag + '실제 질문: 답 준비 표시가 떴을 때만 계산 중(think)', R1.typ ? R1.seq.includes('think') : !R1.seq.includes('think'), R1);
    check(tag + '실제 질문: 답이 그려진 뒤 완료(눈웃음) — 계산 중 다음', R1.seq.indexOf('happy') > R1.seq.indexOf('think'), R1);
    check(tag + '완료 뒤 1~2초에 평상시로', await waitSt(p, ['idle', 'listen'], 2500), await st(p));
    await p.screenshot({ path: path.join(shots, V.o.viewport.width + '-answer.png') });
    check(tag + '대화가 생기면 큰 비서는 작게(첫 화면 큰 비서 사라짐)', await p.evaluate(() => !document.querySelector('.arow.hero')));
    check(tag + '대화 속 얼굴 36px', await p.evaluate(() => { const a = document.querySelector('.arow .av'), z = parseFloat(getComputedStyle(document.documentElement).zoom) || 1; return a ? Math.round(a.getBoundingClientRect().width / z) : 0; }) === 36);
    /* 아바타가 대화 속 그래프·통계표·지도·카드를 가리지 않음: 얼굴(.av)·작은 비서(.jbot)와 내용 상자가 겹치지 않고, 작은 비서는 입력줄 안에만 */
    const OV = await p.evaluate(() => {
      const z = parseFloat(getComputedStyle(document.documentElement).zoom) || 1, R = e => e.getBoundingClientRect();
      const bots = [...document.querySelectorAll('#chat .arow .av, #chat .jbot')];
      const cont = [...document.querySelectorAll('#chat .gch-log .gb, #chat .gch-log table, #chat .gch-log canvas, #chat .gch-log iframe, #chat .gch-log svg:not(.bot-svg):not(.bot-face), #chat .gch-log img, #chat .gch-log .gcard, #chat .gch-log section')]
        .filter(c => !bots.some(b => b.contains(c) || c.contains(b)));
      const hit = [];
      bots.forEach(b => { const a = R(b); if (!a.width) return; cont.forEach(c => { const r = R(c); if (!r.width) return;
        const x = Math.min(a.right, r.right) - Math.max(a.left, r.left), y = Math.min(a.bottom, r.bottom) - Math.max(a.top, r.top);
        if (x > 1 && y > 1) hit.push((b.className.baseVal || b.className) + ' ↔ ' + c.tagName + '.' + (c.className.baseVal != null ? c.className.baseVal : c.className)); }); });
      const d = R(document.querySelector('.jbot-dock')), bar = R(document.querySelector('#chat .gch-in')); window.__bar = [d.toJSON(), bar.toJSON()];
      return { n: cont.length, hit: hit.slice(0, 5), inBar: d.top >= bar.top - 1 && d.bottom <= bar.bottom + 1 && d.left >= bar.left - 1 && d.right <= bar.right + 1, tables: document.querySelectorAll('#chat .gch-log table, #chat .gch-log canvas, #chat .gch-log svg:not(.bot-svg):not(.bot-face)').length };
    });
    check(tag + '아바타가 대화 속 카드·표·그래프·지도를 가리지 않음(겹침 0, 작은 비서는 입력줄 안)', OV.n > 0 && !OV.hit.length && OV.inBar, Object.assign(OV, { bar: await p.evaluate(() => window.__bar) }));
    /* ⑦ 위험·확인 필요 답 → 진지한 표정(웃지 않음) */
    await p.evaluate(() => { window.__seq = []; });
    await p.fill('#gcIn', '깡통전세 위험한지 알려줘'); await p.press('#gcIn', 'Enter');
    await sleep(2500);
    const R2 = await p.evaluate(() => window.__seq.slice());
    check(tag + '위험을 묻거나 위험·확인 필요 답 → 웃는 표정 없음', !R2.includes('happy'), R2);
    /* 직접: 위험 답 글 → serious */
    await p.evaluate(() => { window.JDJ_BOT._reset(); window.JDJ_BOT.answered('보증금을 돌려받지 못할 위험이 있어 확인이 필요해요'); });
    check(tag + '위험 답 → 확인 필요(serious)', await st(p) === 'serious');
    await p.evaluate(() => window.JDJ_BOT._reset()); await p.evaluate(() => window.JDJ_BOT.typing(false));
    /* ⑥ 새 소식: 처음 보는 소식 id 일 때만, 1~2번 움직이고 멈춤 */
    const N = await p.evaluate(async () => {
      const B = window.JDJ_BOT; B.fresh(['t-news-0']);   // 이 기기 첫 기억(처음 연 기기는 지난 소식을 새 소식으로 알리지 않음)
      const a = B.fresh(['t-news-1']), b = B.fresh(['t-news-1']), shown = a && B.news();
      const s1 = document.querySelector('.jbot-dock').getAttribute('data-st');
      await new Promise(r => setTimeout(r, 2200));
      return { a, b, s1, s2: document.querySelector('.jbot-dock').getAttribute('data-st') };
    });
    check(tag + '새 소식: 처음 보는 소식만 표시(같은 소식 두 번 안 함)', N.a === true && N.b === false && N.s1 === 'alert', N);
    check(tag + '새 소식: 잠깐 뒤 평상시로(계속 흔들지 않음)', N.s2 === 'idle', N);
    /* ⑧ 누름 */
    await p.evaluate(() => window.JDJ_BOT._reset());
    await p.dispatchEvent('.jbot-dock', 'pointerdown');
    await sleep(80); const tp = await p.evaluate(() => document.querySelector('.jbot-dock').classList.contains('tap'));
    await sleep(320); const sm = await p.evaluate(() => document.querySelector('.jbot-dock').classList.contains('smile'));
    await sleep(800); const back = await p.evaluate(() => { const c = document.querySelector('.jbot-dock').classList; return !c.contains('tap') && !c.contains('smile'); });
    check(tag + '누름: 눌림 → 눈웃음 → 복귀', tp && sm && back, { tp, sm, back });
    /* ③ 음성: 기존 말로 묻기 마이크(.jv-mic.on)가 듣는 동안만 */
    const VO = await p.evaluate(async () => {
      const f = document.querySelector('#chat .gch-in'), m = document.createElement('button'); m.type = 'button'; m.className = 'jv-mic'; f.appendChild(m);
      await new Promise(r => setTimeout(r, 50)); const s0 = document.querySelector('.jbot-dock').getAttribute('data-st');
      m.classList.add('on'); await new Promise(r => setTimeout(r, 80)); const s1 = document.querySelector('.jbot-dock').getAttribute('data-st');
      m.classList.remove('on'); await new Promise(r => setTimeout(r, 80)); const s2 = document.querySelector('.jbot-dock').getAttribute('data-st');
      m.remove(); return { s0, s1, s2 };
    });
    const VA = await p.evaluate(() => { const B = window.JDJ_BOT; B.voice(true, 1); const a = B.state(); B.voice(false); return [a, B.state()]; });
    check(tag + '음성: 1차는 화면 연결 꺼 둠(마이크 표시가 있어도 평상시) · 연결 지점 voice()/setState 는 작동', VO.s1 === 'idle' && VA[0] === 'voice' && VA[1] === 'idle', { VO, VA });
    /* 성능: 백그라운드·화면 밖이면 멈춤 */
    await p.evaluate(() => window.JDJ_BOT._reset());
    const run0 = await running(p, '.jbot-dock');
    await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await sleep(100); const runH = await running(p, '.jbot');
    await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    check(tag + '평상시엔 움직임 있음 · 백그라운드면 모두 멈춤', run0 > 0 && runH === 0, { run0, runH });
    await p.evaluate(() => { const d = document.querySelector('.jbot-dock'); d.style.position = 'fixed'; d.style.top = '-500px'; });
    await sleep(400); const runOff = await running(p, '.jbot-dock');
    await p.evaluate(() => { const d = document.querySelector('.jbot-dock'); d.style.position = ''; d.style.top = ''; });
    check(tag + '화면 밖이면 멈춤(IntersectionObserver)', runOff === 0, runOff);
    /* 이름: 저장 → 새로고침 유지 · XSS 무해 */
    await p.evaluate(() => { window.__x = 0; });
    const evil = '<img src=x onerror="window.__x=1">';
    await p.evaluate(v => { window.JDJ_BOT.setName(v); }, evil);
    await p.reload({ waitUntil: 'load' }); await p.waitForSelector('.jbot-dock svg', { timeout: 15000 }).catch(() => {}); await sleep(800);
    const X = await p.evaluate(() => ({ x: window.__x, img: !!document.querySelector('#chat .nm img, .jbot img'), nm: (document.querySelector('.arow .nm') || {}).textContent, ls: localStorage.getItem('jdj_bot_name') }));
    check(tag + '이름 XSS 시도 무해(스크립트 실행·그림 태그 없음, 기호 지운 글자만)', !X.x && !X.img && !/[<>"=]/.test(X.ls || '') && Array.from(X.ls || '').length <= 10, X);
    /* 12/24 대표 화면 '집비서': 발신명(말풍선 위 이름)은 별명과 상관없이 기본 이름 '집예보 비서'(대표 12/10 발신명 결정) — 별명은 캐릭터 이름(얼굴 설명)에만 */
    check(tag + '별명을 저장해도 대화 발신명은 집예보 비서(알림 제목과 같게)', await p.evaluate(() => (document.querySelector('.arow .nm') || {}).textContent === '집예보 비서' && !!localStorage.getItem('jdj_bot_name')));
    /* 설정 화면에서 이름 저장 */
    await p.evaluate(() => { const b = document.querySelector('[data-pan="botset"]'); const sb = document.getElementById('setbar'); if (sb && getComputedStyle(sb).display !== 'none' && !document.getElementById('side').classList.contains('open')) sb.click(); b.click(); });
    await sleep(200);
    await p.fill('#bsName', '우리집 도우미'); await p.click('#bsSave');
    const NM0 = await p.evaluate(() => ({ nm: (document.querySelector('.arow .nm') || {}).textContent, msg: document.getElementById('bsMsg').textContent }));
    await p.reload({ waitUntil: 'load' }); await p.waitForSelector('.jbot-dock svg', { timeout: 15000 }).catch(() => {}); await sleep(800);
    const NM = await p.evaluate(() => ({ nm: (document.querySelector('.arow .nm') || {}).textContent, aria: document.querySelector('.jbot-dock').getAttribute('aria-label') }));
    check(tag + '이름 저장 → 캐릭터 이름은 바로 바뀌고 새로고침 뒤에도 유지 · 발신명은 집예보 비서 그대로', NM0.nm === '집예보 비서' && /우리집 도우미/.test(NM0.msg) && NM.nm === '집예보 비서' && /^우리집 도우미/.test(NM.aria || ''), { NM0, NM });
    /* 새 소식: 화면 연결 — 처음 연 기기는 지난 소식을 새 소식으로 알리지 않고, 새로 들어온 소식 말풍선만 표시 */
    const NW = await p.evaluate(async () => {
      const B = window.JDJ_BOT; B._reset(); localStorage.setItem('jdj_bot_seen', '["x"]');
      const log = document.querySelector('#chat .gch-log'), r = document.createElement('div'); r.className = 'arow'; r.setAttribute('data-id', 't-new-' + Date.now()); r.innerHTML = '<div class="gb bot am">새 거래</div>';
      const seq = []; const off = B.onState(s => seq.push(s)); log.appendChild(r); await new Promise(z => setTimeout(z, 60));
      const again = document.createElement('div'); again.className = 'x'; log.appendChild(again); await new Promise(z => setTimeout(z, 60));
      await new Promise(z => setTimeout(z, 2100)); off(); r.remove(); again.remove(); return { seq, now: B.state() };
    });
    check(tag + '새 소식: 새로 들어온 소식 말풍선에 한 번만 주황 표시 → 평상시', NW.seq.filter(s => s === 'alert').length === 1 && NW.now === 'idle', NW);
    /* 움직임 끄기 → 새로고침 뒤에도 멈춤 */
    await p.evaluate(() => { const b = document.querySelector('[data-pan="botset"]'); const sb = document.getElementById('setbar'); if (sb && getComputedStyle(sb).display !== 'none' && !document.getElementById('side').classList.contains('open')) sb.click(); if (document.getElementById('botset').hidden) b.click(); });
    await sleep(200); await p.check('#bsMo');
    const runM = await running(p, '.jbot');
    await p.reload({ waitUntil: 'load' }); await p.waitForSelector('.jbot-dock svg', { timeout: 15000 }).catch(() => {}); await sleep(600);
    const runM2 = await running(p, '.jbot'), still = await p.evaluate(() => document.querySelector('.jbot-dock').classList.contains('still'));
    await p.evaluate(() => { window.JDJ_BOT.think(true); }); const thinkStill = await p.evaluate(() => document.querySelector('.jbot-dock').getAttribute('data-st'));
    check(tag + '캐릭터 움직임 끄기: 즉시·새로고침 뒤 모두 멈춤(표정은 그대로 바뀜)', runM === 0 && runM2 === 0 && still && thinkStill === 'think', { runM, runM2, still, thinkStill });
    await p.evaluate(() => { localStorage.removeItem('jdj_bot_name'); localStorage.removeItem('jdj_bot_motion'); });
    await ctx.close();
  }
  /* 기기 '동작 줄이기' 자동 존중 */
  {
    const ctx = await chromium.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' }), p = await ctx.newPage();
    await p.goto(base, { waitUntil: 'load' }); await p.waitForSelector('.jbot-dock svg', { timeout: 15000 }).catch(() => {}); await sleep(800);
    await p.evaluate(() => window.JDJ_BOT.think(true));
    check('기기 동작 줄이기(prefers-reduced-motion) → 계산 중에도 움직임 0', await running(p, '.jbot') === 0);
    await ctx.close();
  }
  /* 첫 화면 표시 시간: 캐릭터 있음 vs 없음(asst-bot.js 막음 — 예전 그림으로 표시) */
  {
    /* 캐릭터 있음·없음을 번갈아 5번씩(12/26 — 한쪽을 다 잰 뒤 다른 쪽을 재면 그사이 기계 부하가 달라 차이가 2초까지 벌어지던 흔들림) */
    const T1 = async block => {
      {
        const ctx = await chromium.newContext({ viewport: { width: 412, height: 915 }, isMobile: true }), p = await ctx.newPage();
        if (block) await p.route(/asst-bot\.js/, r => r.abort());
        const t0 = Date.now(); await p.goto(base, { waitUntil: 'domcontentloaded' });
        await p.waitForSelector('#chat .arow .av', { timeout: 20000 }).catch(() => {});
        const v = await p.evaluate(() => Math.round(performance.now()));
        await ctx.close(); return v;
      }
    };
    const offs = [], ons = []; for (let k = 0; k < 5; k++) { offs.push(await T1(true)); ons.push(await T1(false)); }
    const med = a => a.slice().sort((x, y) => x - y)[2], off = med(offs), on = med(ons);
    console.log(`  첫 화면 표시(대화 첫 줄 얼굴까지, 중앙값 5회): 캐릭터 없음 ${off}ms · 캐릭터 있음 ${on}ms (차이 ${on - off}ms)`);
    check('첫 화면 표시 시간 차이 300ms 이하', on - off <= 300, { off, on });
  }
  /* 키보드·스크롤 간섭: PR #95 시험을 그대로(같은 실행에서) */
  {
    const r = require('child_process').spawnSync(process.execPath, [path.join(__dirname, 'asst-keyboard-scroll-test.js')], { encoding: 'utf8', timeout: 280000, stdio: ['ignore', 'pipe', 'pipe'] });
    const last = (r.stdout || '').trim().split('\n').slice(-2).join(' / ');
    console.log('  키보드·스크롤 시험: ' + last);
    check('키보드·스크롤 시험(asst-keyboard-scroll-test) 통과', r.status === 0, last);
  }
  await chromium.close(); if (wk) await wk.close();
  try { srv.close(); } catch (e) {}
  console.log(`내 비서 캐릭터 시험: ${pass}개 통과, ${fail}개 실패 (화면: ${shots})`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('시험 오류: ' + (e && e.stack || e)); process.exit(1); });
