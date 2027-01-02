/* 운영 사이트 화면 점검(engine #381 첫 운영 점검 2026-12-20): 홈·통계·AI 비서(규칙 길잡이)·서비스 워커
   실행: NODE_USE_ENV_PROXY=1 node tools/prod-pages-test.js  (BASE=운영 주소, 기본 github.io)
   쓰기·신청·결제·유료 AI 호출은 모두 가짜 응답으로 막음(운영 기록·AI 비용 0) — 읽기(공개 자료·지도)만 진짜 */
if (process.env.CI && process.env.PROD_E2E !== '1') { require('./verdict.js').unknown('browser', 'CI 에서는 안 돌림 — 직접: node tools/prod-pages-test.js'); process.exit(0); }
require('./verdict.js');   // 못 받음·브라우저 없음을 통과로 세지 않음
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/npm-tools/node_modules/playwright')); }
const L = require('./e2e/lib');
const fs = require('fs');
const BASE = process.env.BASE || 'https://chrisjangdaejang-ux.github.io/jangdaejang-calc/';
const DATA = new URL('/jangdaejang-data/data/', BASE).href;
const OUT = process.env.OUT || '/tmp/prod-pages'; fs.mkdirSync(OUT, { recursive: true });
const MAIN_V = process.env.MAIN_V || (/const V = '([^']+)'/.exec(fs.readFileSync(require('path').join(__dirname, '..', 'sw.js'), 'utf8')) || [])[1];   // 이 저장소(main) sw.js 판
const rows = [], notes = []; const check = (area, name, ok, why) => { rows.push({ area, name, ok: !!ok, why: ok ? '' : JSON.stringify(why).slice(0, 300) }); };
const NET = /Failed to load resource|net::|ERR_/;
async function guard(ctx) {
  await L.prodGuard(ctx);
  /* AI 는 꺼진 것으로(규칙 길잡이 경로) — 유료 AI 호출 0건 */
  await ctx.route(/script\.google(usercontent)?\.com\/macros\//, async route => { let b = {}; try { b = JSON.parse(route.request().postData() || '{}'); } catch (e) {} if (b.action === 'llmStatus') return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ ok: true, live: false, why: 'nokey' }) }); if (b.action === 'llm' || b.action === 'llmEval') return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ ok: false, why: 'nokey' }) }); return route.fallback(); });
  await ctx.route(/workers\.dev/, r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ ok: false, why: 'nokey' }) }));
}
function watch(p) { const e = []; p.on('pageerror', x => e.push('스크립트 오류: ' + String(x.message).slice(0, 160))); p.on('console', m => { if (m.type() === 'error' && !NET.test(m.text())) e.push('콘솔 오류: ' + m.text().slice(0, 160)); }); return e; }
const VIEWS = [{ w: 360, h: 800, m: true }, { w: 390, h: 844, m: true }, { w: 412, h: 915, m: true }, { w: 1280, h: 800, m: false }];
const KINDS = ['아파트', '빌라', '오피스텔', '단독·다가구', '상가', '건물(통건물)', '토지', '분양·분양권', '재개발·재건축', '전월세', '원룸·투룸'];
(async () => {
  const b = await chromium.launch();
  for (const v of (process.env.SWONLY ? [] : VIEWS)) {
    const ctx = await b.newContext({ viewport: { width: v.w, height: v.h }, isMobile: v.m, hasTouch: v.m, locale: 'ko-KR', timezoneId: 'Asia/Seoul', deviceScaleFactor: v.m ? 2 : 1 });
    await guard(ctx);
    /* 홈 */
    { const p = await ctx.newPage(), errs = watch(p), A = `홈 ${v.w}`;
      await p.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await p.waitForFunction(() => { const d = document.getElementById('h2Dash'); return d && !d.hidden && /오늘의 통계/.test(d.innerText); }, null, { timeout: 30000 }).catch(() => {});
      await p.waitForTimeout(1500);
      /* 화면이 받은 그 파일과 비교(점검 도중 자료가 다시 집계될 수 있어 화면마다 새로 받음) */
      const ss = await p.evaluate(u => fetch(u, { cache: 'no-store' }).then(r => r.json()), DATA + 'site-stats.json');
      const s = await p.evaluate(K => {
        const as = Array.from(document.querySelectorAll('a')); const vis = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
        const kinds = K.map(k => { const a = as.find(x => vis(x) && x.innerText.replace(/\s+/g, '').startsWith(k.replace(/\s+/g, ''))); return a ? a.getAttribute('href') : null; });
        const d = document.getElementById('h2Dash');
        return { kinds, dash: d && !d.hidden ? d.innerText : '', body: document.body.innerText, scrollW: document.documentElement.scrollWidth };
      }, KINDS);
      check(A, '부동산 종류 단추 11개 모두 보임', s.kinds.every(Boolean), KINDS.filter((k, i) => !s.kinds[i]));
      check(A, "'건물(통건물)' 단추 → mine/?t=c&ck=g (통건물만)", /mine\/\?t=c&ck=g$/.test(s.kinds[5] || ''), s.kinds[5]);
      check(A, '자료 계기판이 site-stats.json 숫자 그대로', s.dash && s.dash.includes(ss.trades.text.replace(/^.*?\s(?=[\d,]+)/, '')) && (!ss.period || s.dash.includes(ss.period.text)), { want: ss.trades.text, got: s.dash.slice(0, 200) });
      const ts = ss.today_stat || {};
      check(A, '오늘의 통계 글 = 자료 그대로', ts.text && s.dash.includes(ts.text), { want: ts.text, got: s.dash.slice(0, 300) });
      if (/^sgg_/.test(ts.k || '') && ts.basis && ts.basis.n_sgg) check(A, `오늘의 통계 모집단 표기(${ts.basis.n_sgg}개 시·군·구 중)`, s.dash.includes(ts.basis.n_sgg.toLocaleString('ko-KR') + '개 시·군·구 중'), s.dash.slice(-300));
      else check(A, `오늘의 통계 모집단 표기 — 이번 통계(${ts.k})는 전국 합계라 모집단 문구 없음이 맞음`, !/비교 대상:/.test(s.dash), s.dash.slice(-300));
      check(A, "'미래가치' 글자 안 보임(2차 출시)", !/미래가치/.test(s.body), (s.body.match(/.{0,30}미래가치.{0,30}/) || [''])[0]);
      check(A, '가로 넘침 없음', s.scrollW <= v.w + 1, s.scrollW);
      check(A, '스크립트·콘솔 오류 없음', !errs.length, errs);
      if (v.m && v.w !== 412) await p.screenshot({ path: `${OUT}/home_${v.w}.png` });
      await p.close(); }
    /* 통계 */
    { const p = await ctx.newPage(), errs = watch(p), A = `통계 ${v.w}`;
      const r = await p.goto(BASE + 'stats/', { waitUntil: 'domcontentloaded', timeout: 60000 });
      await p.waitForTimeout(6000);
      const s = await p.evaluate(() => ({ t: document.body.innerText, sw: document.documentElement.scrollWidth, svg: document.querySelectorAll('svg path, canvas').length }));
      check(A, '열림(200)·내용 있음', r.status() === 200 && s.t.length > 300, [r.status(), s.t.length]);
      check(A, '그래프 그려짐', s.svg > 0, s.svg);
      check(A, 'NaN/undefined 글자 없음', !/NaN|undefined/.test(s.t), (s.t.match(/.{0,30}(NaN|undefined).{0,30}/) || [''])[0]);
      /* 통계 화면의 '미래가치' 언급은 그 화면 담당(기간 표기·유료 숨김 작업)에 넘길 참고 — 합격 수에는 넣지 않음 */
      if (/미래가치/.test(s.t)) notes.push(`[${A}] 화면에 '미래가치' 글자: "${(s.t.match(/.{0,40}미래가치.{0,30}/) || [''])[0]}"`);
      check(A, '가로 넘침 없음', s.sw <= v.w + 1, s.sw);
      check(A, '스크립트·콘솔 오류 없음', !errs.length, errs);
      if (v.w === 390) await p.screenshot({ path: `${OUT}/stats_390.png` });
      await p.close(); }
    /* AI 비서(규칙 길잡이) */
    /* AI 비서(AI 꺼짐 → 규칙 길잡이 경로) — #385 대출 경계 수정이 운영에서 그대로 나오는지. 질문마다 새 화면(앞 대화 영향 없이) */
    if (v.w === 390 || v.w === 1280) {
      const QS = [
        ['금천구 상가 3억 대출 얼마나 나와요?', t => /주택담보대출 계산으로 한도를 낼 수 없어요/.test(t) && /감정/.test(t) && !/1억 2,000만|빌릴 수 있어요/.test(t), '상가 → 확인 방법 안내 카드(주택 한도 숫자 없음)'],
        ['월세 보증금 2천 대출 한도', t => /월세 보증금 대출은/.test(t) && /2,000만 원/.test(t) && !/빌릴 수 있어요/.test(t), '월세 보증금 → 보증금 대출 안내(매매 한도 없음)'],
        ['기존 월 50만 갚고 있고 새 대출은 월 150만까지 감당, 얼마 빌려?', t => /3억 1,4\d\d만/.test(t) && /가정/.test(t), '월 150만 감당 → 약 3억 1,4xx만 원 + 가정 표시'],
        ['상가 기존 대출 3천만 원 금리 1%p 오르면?', t => /2만 5,000원/.test(t) && !/빌릴 수 있어요/.test(t), '상가 대출 3천 금리 1%p → 월 약 2만 5,000원'],
        ['5억 아파트 대출 한도', t => /3억 5,000만 원/.test(t) && /빌릴 수 있어요/.test(t), '5억 아파트 → 주택 계산 그대로(3억 5,000만 원)']];
      for (const [q, ok, label] of QS) {
        const p = await ctx.newPage(), errs = watch(p), A = `AI 비서 ${v.w}`;
        await p.addInitScript(() => { try { localStorage.setItem('jdj_assistant_preview', '1'); } catch (e) {} });
        await p.goto(BASE + 'assistant/', { waitUntil: 'load', timeout: 60000 });
        const has = await p.waitForSelector('#chat textarea, #chat input[type="text"]', { timeout: 30000 }).then(() => true).catch(() => false);
        if (!has) { check(A, `'${q}' 화면 열림·입력 칸 있음`, false, 'no input'); await p.close(); continue; }
        const rd = n0 => p.evaluate(n => Array.from(document.querySelectorAll('#chat .gb.bot')).slice(n).map(b => b.innerText.replace(/\s+/g, ' ')).join(' / '), n0).catch(e => '(화면이 다른 주소로 넘어감: ' + p.url() + ')');   // 답 대신 다른 화면으로 넘어가면 그 주소를 남김
        const n0 = await p.evaluate(() => document.querySelectorAll('#chat .gb.bot').length); const inp = await p.$('#chat textarea, #chat input[type="text"]');
        await inp.fill(q); await inp.press('Enter');
        let tx = ''; for (let i = 0; i < 80; i++) { await p.waitForTimeout(250); tx = await rd(n0); if (ok(tx)) break; }
        await p.waitForTimeout(800); tx = await rd(n0);
        check(A, `'${q}' → ${label}`, ok(tx), tx.slice(0, 300));
        check(A, `'${q}' 스크립트·콘솔 오류 없음`, !errs.length, errs);
        if (v.w === 390 && /금천구/.test(q)) await p.screenshot({ path: `${OUT}/assistant_390.png` });
        await p.close();
      }
    }
    await ctx.close();
  }
  /* 서비스 워커: ① 운영 sw.js 판 = main ② 옛 판 캐시를 가진 재방문 브라우저가 새 판으로 바뀌는지 */
  { const A = '서비스 워커';
    const served = await fetch(BASE + 'sw.js', { cache: 'no-store' }).then(r => r.text()); const sv = (/const V = '([^']+)'/.exec(served) || [])[1];
    check(A, `운영 sw.js 판(${sv}) = main 판(${MAIN_V})`, sv && sv === MAIN_V, [sv, MAIN_V]);
    const dir = fs.mkdtempSync('/tmp/swprof-');
    /* 옛 판: 운영 sw.js 에서 판 이름만 바꾼 것(내용이 달라 브라우저가 새 판으로 보고 교체해야 함) */
    const ov = 'jdj-v0-old', OLD = served.replace(/const V = '[^']+'/, "const V = '" + ov + "'");
    let useOld = true;
    const ctx = await chromium.launchPersistentContext(dir, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR', serviceWorkers: 'allow' });
    await guard(ctx);
    await ctx.route(/\/jangdaejang-calc\/sw\.js/, r => useOld ? r.fulfill({ status: 200, contentType: 'application/javascript', body: OLD }) : r.fallback());
    const p = await ctx.newPage(); const errs = watch(p);
    await p.goto(BASE, { waitUntil: 'load', timeout: 60000 });
    await p.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 45000 }).catch(() => {});
    await p.waitForTimeout(3000);
    const k1 = await p.evaluate(() => caches.keys());
    check(A, `1차 방문: 옛 판(${ov}) 서비스 워커·캐시 설치됨`, k1.includes(ov), k1);
    /* 옛 캐시 안의 홈 화면을 낡은 내용으로 바꿔 둠 → 새 방문에서 이게 보이면 실패 */
    await p.evaluate(async ov => { const c = await caches.open(ov); const ks = await c.keys(); for (const r of ks) if (/\/jangdaejang-calc\/$/.test(r.url)) await c.put(r, new Response('<html><body>OLD-CACHED-PAGE</body></html>', { headers: { 'Content-Type': 'text/html' } })); }, ov);
    useOld = false;
    await p.reload({ waitUntil: 'load' });
    await p.waitForTimeout(1500);
    const t2 = await p.evaluate(() => document.body.innerText.slice(0, 200));
    check(A, '재방문(온라인): 옛 캐시 화면이 아니라 운영 최신 화면이 보임(네트워크 우선)', !/OLD-CACHED-PAGE/.test(t2) && /집예보/.test(t2), t2);
    /* 실제 휴대폰처럼: 다시 방문하면 브라우저가 sw.js 새 판을 확인(register·update) */
    const upd = await p.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update().then(() => 'ok', e => 'update 실패: ' + e.message)));
    if (upd !== 'ok') console.log('sw update:', upd);

    const tI = Date.now(); for (let i = 0; i < 300; i++) { const k = await p.evaluate(() => caches.keys()); if (k.includes(MAIN_V) && !k.includes(ov)) break; await p.waitForTimeout(1000); }
    const k2 = await p.evaluate(() => caches.keys()); console.log('옛 캐시 지워지기까지 ' + Math.round((Date.now() - tI) / 1000) + '초');
    const ctrl = await p.evaluate(() => navigator.serviceWorker.getRegistration().then(r => ({ active: r && r.active && r.active.state, waiting: !!(r && r.waiting), installing: !!(r && r.installing) })));
    check(A, `재방문: 새 판(${MAIN_V}) 서비스 워커로 교체·옛 캐시(${ov}) 지움`, k2.includes(MAIN_V) && !k2.includes(ov), { k2, ctrl });
    await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(1500);
    const asset = await p.evaluate(async v => { const c = await caches.open(v); return (await c.keys()).length; }, MAIN_V);
    check(A, `새 판 캐시에 화면 파일 저장됨(${asset}개)`, asset > 20, asset);
    check(A, '스크립트·콘솔 오류 없음', !errs.length, errs);
    await ctx.close();
  }
  /* 카카오 CDN(t1.kakaocdn.net)이 막힌 사용자(회사망·광고 차단기·카카오 장애): 예전엔 '지도를 준비하고 있어요…'에서 영영 멈춤 → 15초 뒤 기본 지도(Leaflet)로 */
  { const A = '지도(카카오 막힘)';
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR' });
    await guard(ctx); await ctx.route(/t1\.kakaocdn\.net/, r => r.abort());
    const p = await ctx.newPage(), errs = watch(p), t0 = Date.now();
    await p.goto(BASE + 'map/?fk=v&fg=12790&f=1', { waitUntil: 'domcontentloaded', timeout: 60000 });
    const eng = await p.waitForFunction(() => document.documentElement.dataset.mapEngine, null, { timeout: 45000 }).then(h => h.jsonValue()).catch(() => '');
    check(A, `카카오 지도 본체가 안 받아져도 기본 지도로 바뀜(${eng || '멈춤'} · ${Math.round((Date.now() - t0) / 1000)}초)`, /^leaflet/.test(eng || ''), eng);
    check(A, '스크립트 오류 없음', !errs.filter(e => /스크립트/.test(e)).length, errs);
    await ctx.close(); }
  await b.close();
  const bad = rows.filter(r => !r.ok);
  for (const r of rows) console.log(`${r.ok ? '○' : '✗'} [${r.area}] ${r.name}${r.ok ? '' : ' — ' + r.why}`);
  for (const n of [...new Set(notes)]) console.log('참고 ' + n);
  console.log(`\n화면 점검: ${rows.length - bad.length}/${rows.length} 통과`);
  fs.writeFileSync(OUT + '/pages.json', JSON.stringify(rows, null, 1));
  process.exit(bad.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
