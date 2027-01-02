/* 거래 자료의 읽은 상태가 하나로 이어지는지(통합 2027-01-02) · 실행: node tools/trade-state-test.js
   #1040(못 받은 해·전체·파일 없음·옛 파일이 덮는 날) · #1043(색인과 판이 다른 파일) · #1035/#1045(색인에 적힌 못 받은 달)이
   같은 결과를 읽는 모든 곳 — 기간별 표 · 달력 기간 표 · 1년 전 비교 · coverage · 이어 붙이기 · 거래 목록 화면 — 에서 같은 뜻이어야 함.
   규칙: ① 물어본 기간에 표시가 걸리면 0건·완전함이라고 하지 않음 ② 걸리지 않은 기간은 그대로 셈 */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), zlib = require('zlib'), crypto = require('crypto'), ROOT = path.join(__dirname, '..'), T = require('../assets/trade-list.js'), V = require('../assets/volume-core.js');
let ok = 0, bad = 0; const check = (n, c, x) => { if (c) ok++; else { bad++; if (bad < 25) console.log('✗ ' + n, x === undefined ? '' : JSON.stringify(x).slice(0, 500)); } };
const TO = '20261220', ROW = { villa: d => [d, '가동', '1-1', '가빌라', 50, 30, 2, 20000, 0, '다세대'], house: d => [d, '가동', '단독', '1**', 100, 200, '2000', 50000, 0], land: d => [d, '가동', '1**', '대', '자연녹지지역', 100, 30000, 0], comm: d => [d, '가동', '1-1', '판매', '일반상업', 20, null, 1, 30000, 0, 2010], bldg: d => [d, '가동', '1**', '판매', '일반상업', 300, 150, null, 300000, 0, 2010], indu: d => [d, '가동', '1**', '공장', '공업', 300, 150, null, 300000, 0, 2010], hrent: d => [d, '가동', '단독', 50, 5000, 0, 1] };
const DAYS = { 2025: [20250310, 20251015, 20251020, 20251125, 20251202], 2026: [20260115, 20261012, 20261105, 20261203, 20261210] };
let seq = 50000;
/* 한 구의 자료: 상태 st 를 실제 로더에 먹여 만든다(표시를 손으로 붙이지 않음) */
async function make(kind, st, empty) { const g = String(++seq), tx = T.KINDS[kind].tx, F = {}, idx = { y: {}, yd: {}, from: '20250101', to: TO, miss: st === 'month' ? ['202610'] : [] };
  for (const y of ['2025', '2026']) { const b = zlib.gzipSync(JSON.stringify({ r: empty ? [] : DAYS[y].filter(d => !(st === 'month' && String(d).startsWith('202610'))).map(ROW[tx]) })); F[y] = b; idx.y[y] = DAYS[y].length; idx.yd[y] = [DAYS[y].length, st === 'stale' && y === '2026' ? 'f'.repeat(32) : crypto.createHash('md5').update(b).digest('hex')]; if (empty && st === 'clean') idx.y[y] = 0; }
  return T.loadRows(kind, g, { getJ: async p => p.startsWith('tx/') ? (st === 'lost' ? null : st === 'none' ? (() => { throw Object.assign(new Error('x'), { status: 404 }); })() : idx) : st === 'none' ? (() => { throw Object.assign(new Error('x'), { status: 404 }); })() : null, getBin: async p => { const y = /(\d{4})\.json/.exec(p)[1]; return st === 'year' && y === '2026' ? null : F[y]; } }); }
(async () => {
  for (const kind of ['villa', 'house', 'land', 'comm', 'bldg', 'indu', 'hrent']) for (const st of ['clean', 'year', 'month', 'stale', 'lost', 'none']) for (const empty of [false, true]) {
    const R = await make(kind, st, empty), tag = `${kind} ${st}${empty ? ' 빈 자료' : ''}`, all = T.filter(R, { dong: '가동' }), none = T.filter(R, { dong: '나동' });
    const cell = (L, k) => (T.statsTable(kind, L, { to: TO }).rows.find(r => r[0].startsWith(k)) || [])[1] || '', full = st === 'clean';
    /* 기간별 표: 1년에는 모든 표시가 걸림 */
    check(tag + ' · 기간별 표: 거래 없는 동의 0건은 표시가 없을 때만', /^0건/.test(cell(none, '최근 1년')) === full, cell(none, '최근 1년'));
    check(tag + ' · 기간별 표: 최근 1개월은 그 달이 걸릴 때만 막힘', /^0건/.test(cell(none, '최근 1개월')) === (full || st === 'month'), cell(none, '최근 1개월'));
    const yy = T.statsTable(kind, all, { to: TO }).yoy; if (!empty && kind !== 'hrent') check(tag + ' · 1년 전 비교는 온전할 때만', !!yy === full, yy);
    /* 달력 기간 표 */
    const rt = (L, a, b) => T.rangeTables(kind, L, { from: a, to: b, last: TO, loadedFrom: '20250101' }), o = rt(none, '20261001', '20261031').value.months[0], n = rt(none, '20261101', '20261130').value.months[0];
    check(tag + ' · 2026.10 0건은 온전할 때만', (o.n === 0 && !/못 받음|없음|바뀌/.test(o.state)) === full, o); check(tag + ' · 2026.11 은 그 달이 안 걸리면 0건', (n.n === 0 && !/못 받음|없음|바뀌/.test(n.state)) === (full || st === 'month'), n);
    const W = rt(none, '20261001', '20261031').value; check(tag + ' · 합계도 모두 읽었을 때만 0건(#1035 고정본)', (W.n === 0) === full && (full || (/확인하지 못했어요/.test(W.use) && !/까닭\(\)/.test(W.use))), [W.n, W.use.slice(0, 160)]);
    check(tag + ' · 달력 표 complete', rt(all, '20261001', '20261031').value.complete === full, rt(all, '20261001', '20261031').value.complete);
    if (['year', 'month', 'stale'].includes(st)) { const p = rt(none, '20251101', '20251130').value; check(tag + ' · 걸리지 않은 2025.11 은 그대로 0건·완전', p.months[0].n === 0 && p.complete === true, p.months[0]); check(tag + ' · coverage 2025 는 문제없음', T.coverage(R, '20251101', '20251130').zero === true, T.coverage(R, '20251101', '20251130')); }
    const C = T.coverage(R, '20261001', '20261031'); if (!(empty && full)) check(tag + ' · coverage 2026.10 은 온전할 때만 0건 말하기', C.zero === full, C); check(tag + ' · 까닭을 말함', full || !!C.say, C);
    check(tag + ' · 거른 뒤에도 표시가 따라감', JSON.stringify([none.miss, none.none, none.stale]) === JSON.stringify([R.miss, R.none, R.stale]));
  }
  /* 거래량(#1045): 모르는 달은 합계를 내지 않음 — 같은 말(0건이라는 뜻이 아님) */
  { const a = Array(24).fill(5); a[21] = null; const r = V.calCount(a, '202612', '202611', '202609', '202611'); check('거래량: 못 받은 달이 끼면 건수 없음', r.n == null && r.miss[0] === '202610' && /0건이라는 뜻이 아니에요/.test(r.say), r); }
  check('글: 해와 달을 함께', T.missSay(['2025', '202605', '202505']) === '2025년·2026년 5월 거래 자료를 받지 못했어요. 거래가 없다는 뜻이 아니에요.', T.missSay(['2025', '202605', '202505']));
  let pw = null; try { pw = require(process.env.PLAYWRIGHT_PATH || 'playwright'); } catch (e) {}
  if (pw) { const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f = path.join(f, 'index.html'); if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css' }[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
    await new Promise(r => srv.listen(0, '127.0.0.1', r)); const br = await pw.chromium.launch(), H = { 'access-control-allow-origin': '*' };
    for (const W of [390, 1366]) for (const st of ['clean', 'month', 'stale']) for (const d of ['가동', '나동']) { const c = await br.newContext({ viewport: { width: W, height: 850 }, serviceWorkers: 'block' }), B = {}; for (const y of ['2025', '2026']) B[y] = zlib.gzipSync(JSON.stringify({ r: DAYS[y].map(ROW.villa) })); const md = y => crypto.createHash('md5').update(B[y]).digest('hex');
      await c.route(/^https?:\/\/(?!127\.0\.0\.1)/, rt => { const m = /\/tx\/villa\/27260(?:\/(\d{4})\.json\.gz|\.json)/.exec(rt.request().url()); if (!m) return rt.abort(); if (m[1]) return rt.fulfill({ status: 200, headers: H, body: B[m[1]] }); return rt.fulfill({ status: 200, headers: H, contentType: 'application/json', body: JSON.stringify({ at: 'r2', y: { 2025: 5, 2026: st === 'stale' ? 9 : 5 }, yd: { 2025: [5, md('2025')], 2026: st === 'stale' ? [9, 'f'.repeat(32)] : [5, md('2026')] }, all: {}, miss: st === 'month' ? ['202605'] : [], from: '20250101', to: TO }) }); });
      const p = await c.newPage(), er = []; p.on('pageerror', e => er.push(e.message)); await p.goto(`http://127.0.0.1:${srv.address().port}/trades/?k=villa&g=27260&gu=${encodeURIComponent('수성구')}&d=${encodeURIComponent(d)}`, { waitUntil: 'load' }); await p.waitForFunction(() => document.getElementById('sRows').children.length, null, { timeout: 12000 }).catch(() => null); await p.waitForTimeout(200);
      const z = await p.evaluate(() => ({ st: document.getElementById('status').hidden ? '' : document.getElementById('status').innerText, tb: document.getElementById('sRows').innerText, sum: document.getElementById('sum').innerText, n: document.querySelectorAll('#rows tr').length, sw: document.documentElement.scrollWidth - innerWidth })); await c.close();
      const want = { clean: d === '가동' ? /^$/ : /공개 거래가 없어요/, month: /2026년 5월 거래 자료를 받지 못했어요/, stale: /2026년 거래 파일이 새 자료로 바뀌는 중/ }[st]; check(`목록 화면 ${W} ${st} ${d}`, want.test(z.st) && z.sw <= 0 && !er.length && (st === 'clean' || (!/공개 거래가 없어요/.test(z.st) && !/(^|\D)0건/.test(z.sum))) && (d === '나동' || z.n > 0), [z, er]); }
    await br.close(); srv.close(); }
  console.log(`trade-state(읽은 상태 하나로): ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('오류', e); process.exit(1); });
