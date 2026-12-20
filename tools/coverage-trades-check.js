/* calc #454 화면 대조: 공용 거래 목록(trades/)에서 '자료 전체'를 골랐을 때 화면 건수·최신 계약일·첫 줄 금액을 기대값(원자료에서 센 값)과 맞춰 봄.
   실행: NODE_USE_ENV_PROXY=1 EXPECT=기대.json node tools/coverage-trades-check.js
     BASE  화면 주소(기본 운영 https://chrisjangdaejang-ux.github.io/jangdaejang-calc/)
     TXDIR 로컬 tx 폴더를 주면 공개 자료 중 data/tx/ 만 그 폴더 파일로 대신(합치기 전 검증용), 나머지 자료는 운영 공개본 그대로
     EXPECT [{k, g, n, last}] — n = 원자료 해제 제외 건수, last = 마지막 계약일
   쓰기·결제·AI 호출은 prodGuard 로 막음(읽기만). 이름이 -test.js 가 아니라 CI 에서 돌지 않음(네트워크 필요). */
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/npm-tools/node_modules/playwright')); }
const L = require('./e2e/lib'), fs = require('fs'), path = require('path');
const BASE = process.env.BASE || 'https://chrisjangdaejang-ux.github.io/jangdaejang-calc/';
const PROD_DATA = 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/';
const EXP = JSON.parse(fs.readFileSync(process.env.EXPECT, 'utf8'));
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ locale: 'ko-KR', timezoneId: 'Asia/Seoul', viewport: { width: 1280, height: 900 } });
  await L.prodGuard(ctx);
  await ctx.route(/script\.google(usercontent)?\.com\/macros\/|workers\.dev/, r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: '{"ok":false,"why":"nokey"}' }));
  const TX = process.env.TXDIR;
  await ctx.route(/\/jangdaejang-data\/data\//, async route => {
    const u = new URL(route.request().url()), rel = u.pathname.replace(/^.*\/jangdaejang-data\/data\//, '');
    if (TX && rel.startsWith('tx/')) { const f = path.join(TX, rel.slice(3)); return fs.existsSync(f) ? route.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': rel.endsWith('.gz') ? 'application/gzip' : 'application/json' } }) : route.fulfill({ status: 404, body: '' }); }
    if (u.origin + '/' !== new URL(PROD_DATA).origin + '/') { const r = await route.fetch({ url: PROD_DATA + 'data/' + rel }); return route.fulfill({ response: r, headers: Object.assign({}, r.headers(), { 'access-control-allow-origin': '*' }) }); }
    return route.fallback();
  });
  /* 보관 저장소(R2) 연도 파일: 색인 at=r2 면 화면이 AI 상담 서버 GET /tx/… 로 받음 — 위의 workers.dev 막기보다 나중에 등록(먼저 적용됨).
     TXDIR 가 있으면 로컬 파일, 없으면 운영 서버 그대로(읽기 전용 경로라 비용·쓰기 없음) */
  await ctx.route(/workers\.dev\/(tx|silv)\//, async route => {
    const rel = new URL(route.request().url()).pathname.replace(/^\//, '');
    if (TX && rel.startsWith('tx/')) { const f = path.join(TX, rel.slice(3)); return fs.existsSync(f) ? route.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/octet-stream' } }) : route.fulfill({ status: 404, headers: { 'Access-Control-Allow-Origin': '*' }, body: '' }); }
    const r = await route.fetch(); return route.fulfill({ response: r, headers: Object.assign({}, r.headers(), { 'access-control-allow-origin': '*' }) });
  });
  const out = [];
  for (const e of EXP) {
    const p = await ctx.newPage(), errs = []; p.on('pageerror', x => errs.push(String(x.message).slice(0, 120)));
    await p.goto(BASE + 'trades/?k=' + e.k + '&g=' + e.g, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => { const s = document.getElementById('status'); return (document.getElementById('count').textContent || '') || (s && !/불러오는 중/.test(s.textContent)); }, null, { timeout: 60000 }).catch(() => null);
    await p.selectOption('#fPer', 'all').catch(() => null);
    await p.waitForFunction(() => !/불러오는 중/.test(document.getElementById('status').textContent || '') && document.getElementById('count').textContent, null, { timeout: 120000 }).catch(() => null);
    const g = await p.evaluate(() => ({ count: document.getElementById('count').textContent, first: (document.querySelector('#rows tr td') || {}).textContent || '', note: document.getElementById('sumNote').textContent, status: document.getElementById('status').textContent }));
    const m = /\/\s*([\d,]+)건/.exec(g.count || ''), n = m ? +m[1].replace(/,/g, '') : 0, lastShown = (g.first || '').replace(/\D/g, '');
    out.push(Object.assign({}, e, { screen_n: n, screen_last: lastShown, miss: e.n - n, ok: n === e.n && lastShown === String(e.last), note: g.note.slice(0, 200), errs: errs.join(' | ') }));
    console.log(`${e.k} ${e.g}: 화면 ${n.toLocaleString()}건 / 원자료 ${e.n.toLocaleString()}건 · 화면 최신 ${lastShown} / 원자료 ${e.last} → ${n === e.n && lastShown === String(e.last) ? '일치' : '차이 ' + (e.n - n)}`);
    await p.close();
  }
  fs.writeFileSync(process.env.OUT || '/tmp/coverage-trades.json', JSON.stringify(out, null, 1));
  await b.close();
})();
