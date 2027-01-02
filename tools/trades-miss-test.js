/* 거래 목록(trades/): 못 받은 자료를 '거래 없음·0건'으로 말하지 않음(2027-01-02) — 실행: node tools/trades-miss-test.js
   실제 화면을 띄우고 자료 받기만 일부러 실패시킴. 종류 7가지 × (정상 · 색인 실패 · 연도 파일 모두 실패 · 한 연도만 실패 · 자료가 정말 없음) */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), zlib = require('zlib'), ROOT = path.join(__dirname, '..');
const T = require('../assets/trade-list.js');
let ok = 0, bad = 0; const check = (n, c, x) => { if (c) ok++; else { bad++; console.log('✗ ' + n, x === undefined ? '' : JSON.stringify(x).slice(0, 600)); } };
/* ① 표: 못 받은 연도가 낀 기간은 건수를 내지 않음, 안 낀 기간은 그대로, 정말 없으면 0건 */
{ const mk = d => ({ date: d, dong: '가동', amt: 10000, area: 30, direct: 0 }), R = Object.assign([mk('20261201'), mk('20261105')], { miss: ['2025'] }), S = T.statsTable('villa', T.filter(R, { dong: '가동' }), { to: '20261230' }), c = S.rows.map(r => r[1]);
  check('① 거른 뒤에도 못 받은 연도를 기억', (T.filter(R, { dong: '나동' }).miss || [])[0] === '2025');
  check('① 2026년 안의 기간은 건수 그대로 · 2025년이 낀 1년은 확인 못 함', /^1건|^2건/.test(c[0]) && c.some(x => /^확인 못 함\n2025년 자료 못 받음/.test(x)) && S.rows.filter(r => /확인 못 함/.test(r[1])).every(r => r.slice(2).every(x => x === '-')), c);
  check('① 못 받은 것이 없으면 0건은 0건', T.statsTable('villa', T.filter([mk('20261201')], { dong: '나동' }), { to: '20261230' }).rows.every(r => /^0건/.test(r[1]))); }
/* ② 오래 거래가 없는 곳의 '최근 3개월'은 자료 기준일부터 */
{ const R = [{ date: '20250310', dong: '가동', amt: 10000, area: 30, direct: 0 }], a = T.statsTable('villa', R, { to: '20261230' }); check('② 최근 3개월 = 자료 마지막 계약일부터(마지막 거래 2025.03 이어도 0건)', a.rows.filter(r => /최근 [136]개월/.test(r[0])).every(r => /^0건/.test(r[1])) && /2026\.12\.30|12\.30/.test(a.rows[0][0]), a.rows.map(r => r.slice(0, 2)));
  check('② 길잡이 단지 표도 기준일을 넘김', /L\.groups\('apt', tr, \{ g: d\.code, dong: d\.dong, name: d\.apt, to: P\.sggLast && P\.sggLast\(d\.code, sg\.units\)/.test(fs.readFileSync(path.join(ROOT, 'assets/guide.js'), 'utf8'))); }
/* ②-2 분양권·입주권(silv) · 1년 전 비교 · 옛 파일로 돌아갈 때(ChatGPT #1040) */
const LATER = (async () => { const ix = { years: [{ y: 2025, n: 1 }, { y: 2026, n: 1 }], c: [{ id: 1, dong: '가동', nm: '단지', first: '20251225', last: '20261220' }] }, Y = { 2025: { rows: [[1, 20251225, 84, 5, 80000, 'b', 0, 0]] }, 2026: { rows: [[1, 20261220, 84, 5, 100000, 'i', 0, 0]] } };
  let g = 40000; const run = async (fail, idx) => { const c = String(++g); return T.loadTx('presale', c, { idx: idx || ix, getJ: async p => { const y = p.split('/').pop(); return fail.includes(y) ? null : Y[y]; } }); }, year = R => T.statsTable('presale', R, { to: '20261220' }).rows.find(r => /최근 1년/.test(r[0]));
  const a = await run([]), b = await run(['2025']), c = await run(['2025', '2026']), z = await run([], { years: [], c: [] });
  check('②-2 분양권 정상 2건 · 정말 빈 색인 0건', /^2건/.test(year(a)[1]) && !a.miss && /^0건/.test((year(z) || [0, '0건'])[1]) && !z.miss, [year(a), z.miss]);
  check('②-2 분양권 지난해 못 받음: 1년은 확인 못 함, 1개월은 1건', /확인 못 함/.test(year(b)[1]) && year(b)[2] === '-' && /^1건/.test(T.statsTable('presale', b, { to: '20261220' }).rows.find(r => /최근 1개월/.test(r[0]))[1]), year(b));
  check('②-2 분양권 모두 못 받음: 모든 기간 확인 못 함', c.miss.join() === '2025,2026' && T.statsTable('presale', c, { to: '20261220' }).rows.every(r => /확인 못 함/.test(r[1])), T.statsTable('presale', c, { to: '20261220' }).rows);
  const mk = (d, p) => ({ date: d, dong: '가동', amt: p, area: 30, direct: 0 }), Q = ['20261201', '20261105', '20261020', '20251201', '20251105', '20251020'].map((d, i) => mk(d, 10000 + i)), st = (R, m) => T.statsTable('villa', m ? Object.assign(R.slice(), { miss: m }) : R, { to: '20261230' }).yoy;
  check('②-2 1년 전 비교: 정상이면 있고, 지난해를 못 받았으면 내지 않음', st(Q) && !st(Q, ['2025']), [!!st(Q), !!st(Q, ['2025'])]);
  /* 상세 지도(map/?k=land) 땅 거래 목록 — 실제 landList 코드 */
  { const src = /  function landList\(o, to\) \{[\s\S]*?\n  \}\n/.exec(fs.readFileSync(path.join(ROOT, 'assets/bldmap.js'), 'utf8'))[0], BCx = require('../assets/bldmap-core.js'), MBx = require('../assets/map-bld.js'), row = d => ({ date: d, dong: '가동', sub: '대', amt: 10000, area: 100 });
    const go = async load => { const el = { innerHTML: '' }; new Function('window', 'BC', 'S', '$', 'esc', 'sggName', 'let LL = null;' + src + ';landList({ g: "50110", dong: "가동" }, "202612");')({ JDJ_TLIST: Object.assign({}, T, { loadTx: load }), JDJ_MAPB: MBx }, BCx, { yr: 3, jm: '' }, id => id === 'bmLand' ? el : null, x => String(x), () => '제주시'); await new Promise(r => setTimeout(r, 15)); return el.innerHTML; };
    const none = /땅 거래가 없어요/, w = { ok: await go(async () => [row('20261201')]), empty: await go(async () => []), nul: await go(async () => null), err: await go(async () => { throw new Error('x'); }), miss0: await go(async () => Object.assign([], { miss: ['2026'] })), miss1: await go(async () => Object.assign([row('20251201')], { miss: ['2026'] })) };
    check('②-3 상세 지도 땅 목록: 정말 없을 때만 없다고', none.test(w.empty) && ['ok', 'nul', 'err', 'miss0', 'miss1'].every(k => !none.test(w[k])), w);
    check('②-3 못 받음·일부 못 받음을 밝히고, 못 받은 해가 있으면 최근 시세를 내지 않음', /불러오지 못했어요/.test(w.nul) && /불러오지 못했어요/.test(w.err) && /2026년 거래 자료를 받지 못했어요/.test(w.miss0) && /받은 자료만으로/.test(w.miss1) && !/최근 시세/.test(w.miss1) && /최근 시세/.test(w.ok), w); }
  const lr = await T.loadRows('villa', String(++g), { idx: { y: { 2026: 3 }, to: '20261230' }, getBin: async () => null, getJ: async () => null }); check('②-2 연도 파일도 옛 파일도 못 받으면 못 받은 연도가 남음', lr.miss && lr.miss[0] === '2026', lr.miss); })().catch(e => check('②-2 실행', false, e.message));
let pw = null; try { pw = require(process.env.PLAYWRIGHT_PATH || 'playwright'); } catch (e) {}
if (!pw) { LATER.then(() => { console.log('playwright 없음 — 화면 시험 건너뜀'); process.exit(bad ? 1 : 0); }); }
const ROW = { villa: (d, g) => [d, g, '1-1', '가빌라', 50, 30, 2, 20000, 0, '다세대'], house: (d, g) => [d, g, '단독', '1**', 100, 200, '2000', 50000, 0], land: (d, g) => [d, g, '1**', '대', '자연녹지지역', 100, 30000, 0], offi: (d, g) => [d, g, '1-1', '나오피스텔', 30, 5, 15000, 0], apt: (d, g) => [d, g, '1-1', '다아파트', 84.9, 5, 80000, 0, 2000],
  comm: (d, g) => [d, g, '1-1', '판매', '일반상업', 20, null, 1, 30000, 0, 2010], bldg: (d, g) => [d, g, '1**', '판매', '일반상업', 300, 150, null, 300000, 0, 2010] };
const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f = path.join(f, 'index.html'); if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css' }[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
if (pw) (async () => {
  await LATER; await new Promise(r => srv.listen(0, '127.0.0.1', r)); const port = srv.address().port, br = await pw.chromium.launch(), H = { 'access-control-allow-origin': '*' };
  const open = async (k, mode, W) => { const ctx = await br.newContext({ viewport: { width: W || 390, height: 900 }, serviceWorkers: 'block' });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, async rt => { const u = rt.request().url(), m = /\/tx\/([a-z]+)\/(\d{5})(?:\/(\d{4})\.json\.gz|\.json)/.exec(u);
      if (mode === 'file2') return m ? rt.fulfill({ status: 404, headers: H, body: '' }) : /villa\/h\/27260/.test(u) ? rt.fulfill({ status: 200, headers: H, contentType: 'application/json', body: JSON.stringify({ hm: '201001', to: '202612', ta: { '가동|1-1|가빌라': [[20261201, 50, 2, 20000, 0, 30], [20261101, 50, 3, 21000, 0, 30]] } }) }) : rt.abort();
      const sv = /\/silv\/(\d{5})\/(index|\d{4})\.json/.exec(u);
      if (sv) { const y = sv[2]; if (y === 'index') return mode === 'index' ? rt.abort() : mode === 'index5' ? rt.fulfill({ status: 503, headers: H, body: '' }) : rt.fulfill({ status: 200, headers: H, contentType: 'application/json', body: JSON.stringify({ years: [{ y: 2025, n: 3 }, { y: 2026, n: 3 }], c: [{ id: 1, dong: '가동', nm: '단지', first: '20250301', last: '20261228' }] }) });
        if (mode === 'years' || mode === 'year' + y.slice(2)) return rt.abort(); return rt.fulfill({ status: 200, headers: H, contentType: 'application/json', body: JSON.stringify({ rows: (y === '2026' ? [20261228, 20261101, 20260701] : [20251230, 20250601, 20250301]).map(d => [1, d, 84, 5, 80000, 'b', 0, 0]) }) }); }
      if (!m) return /github\.io/.test(u) ? (mode === 'none' || mode === 'normal' || mode === 'empty' || /year/.test(mode) ? rt.fulfill({ status: 404, headers: H, body: '' }) : rt.abort()) : rt.abort();
      if (!m[3]) { if (mode === 'index') return rt.abort(); if (mode === 'index5') return rt.fulfill({ status: 503, headers: H, body: '' }); if (mode === 'none') return rt.fulfill({ status: 404, headers: H, body: '' });
        return rt.fulfill({ status: 200, headers: H, contentType: 'application/json', body: JSON.stringify({ v: 1, k: m[1], g: m[2], at: 'r2', y: { 2025: 3, 2026: 3 }, all: { 2025: 3, 2026: 3 }, from: '20250101', to: '20261228' }) }); }
      if (mode === 'years' || (mode === 'year25' && m[3] === '2025') || (mode === 'year26' && m[3] === '2026')) return rt.abort();
      const d = m[3] === '2026' ? [20261228, 20261101, 20260701] : [20251230, 20250601, 20250301]; return rt.fulfill({ status: 200, headers: H, body: zlib.gzipSync(JSON.stringify({ k: m[1], g: m[2], y: m[3], r: d.map(x => ROW[k](x, '가동')) })) }); });
    const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await p.goto(`http://127.0.0.1:${port}/trades/?k=${k}&g=27260&gu=${encodeURIComponent('수성구')}${mode === 'empty' ? '&d=' + encodeURIComponent('나동') : ''}`, { waitUntil: 'load' });
    await p.waitForFunction(() => { const s = document.getElementById('status'); return (s && /없어요|못했|못 받/.test(s.innerText)) || document.querySelectorAll('#rows tr').length; }, null, { timeout: 15000 }).catch(() => null); await p.waitForTimeout(250);
    const z = await p.evaluate(() => ({ st: document.getElementById('status').hidden ? '' : document.getElementById('status').innerText, sum: document.getElementById('sum').innerText, rows: document.querySelectorAll('#rows tr').length, tb: document.getElementById('sRows').innerText, sw: document.documentElement.scrollWidth - innerWidth })); await ctx.close(); return Object.assign(z, { errs }); };
  const NONE = /거래가 없어요|자료가 아직 없어요|자료가 없어요|(^|\D)0건/;
  for (const k of Object.keys(ROW).filter(k => T.KINDS[k].tx).concat('presale')) {
    const n = await open(k, 'normal'); check(`③ ${k} 정상: 목록이 나오고 안내 없음`, n.rows >= 3 && !n.st && !n.errs.length, n);
    for (const m of ['index', 'index5', 'years', 'year26']) { if (!T.KINDS[k].txOnly && /index/.test(m)) { const z = await open(k, m); check(`④ ${k} ${m}: 없다고 하지 않음`, !NONE.test(z.st + z.sum + z.tb) && /못했|못 받/.test(z.st), z); continue; }
      const z = await open(k, m); check(`④ ${k} ${m}: 없다고 하지 않고 못 받았다고 함`, !NONE.test(z.st + z.sum + z.tb) && /못했|못 받/.test(z.st) && !z.errs.length, z); }
    const y = await open(k, 'year25'); check(`⑤ ${k} 지난해만 못 받음: 받은 거래는 보여 주고 1년 건수는 확인 못 함`, y.rows >= 2 && /2025년 거래 자료를 받지 못했어요/.test(y.st) && /확인 못 함/.test(y.tb), y);
    const e = await open(k, 'empty'); check(`⑥ ${k} 정말 거래가 없는 동: 없다고 말함`, /공개 거래가 없어요/.test(e.st) && e.rows === 0, e); }
  for (const k of ['apt', 'offi']) { const z = await open(k, 'index'); check(`④ ${k} 공개 파일 실패: 못 받았다고 함`, !NONE.test(z.st + z.sum + z.tb) && /불러오지 못했어요/.test(z.st), z); }
  { const z = await open('villa', 'file2'); check('④ 빌라 두 파일 중 하나만 받음: 거래는 보여 주되 건수를 전체처럼 말하지 않음', z.rows === 2 && /받지 못했어요/.test(z.st) && /확인 못 함/.test(z.tb) && !/년 거래 자료/.test(z.st), z); }
  const no = await open('land', 'none'); check('⑥ 토지 자료 파일이 정말 없는 지역(404): 자료 없음', /자료가 아직 없어요/.test(no.st), no);
  const pc = await open('villa', 'year25', 1366); check('⑦ PC 폭 넘침 없음', pc.sw <= 0, pc.sw);
  await br.close(); srv.close(); console.log(`trades-miss(거래 목록 못 받음·없음 구분): ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('오류', e); process.exit(1); });
