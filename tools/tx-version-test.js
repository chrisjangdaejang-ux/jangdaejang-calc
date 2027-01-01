/* 색인과 연도 파일의 판 맞추기 — 색인은 새것, 서버 사본은 옛것일 때 다시 받음(trade-list txYear + worker txfile ?m=지문). 2027.01.01 노원 7,847 ↔ 7,823 · 의정부 5,475 ↔ 5,467.
   실제 서버에는 접속하지 않음(가짜 버킷·가짜 캐시) — node tools/tx-version-test.js */
const fs = require('fs'), path = require('path'), os = require('os'), zlib = require('zlib'), crypto = require('crypto'), ROOT = process.env.ROOT || path.join(__dirname, '..'), TL = require(path.join(ROOT, 'assets', 'trade-list.js'));
let ok = 0, bad = 0; const t = (n, c, d) => { if (c) ok++; else { bad++; console.log('  실패', n, JSON.stringify(d === undefined ? '' : d).slice(0, 300)); } };
const md5 = b => crypto.createHash('md5').update(b).digest('hex');
const ROW = { apt: d => [d, '가동', '1', '가아파트', 84, 3, 50000, 0, 2000], land: d => [d, '가동', '1*', '대', '', 300, 9000, 0], villa: d => [d, '가동', '1', '나빌라', 50, 30, 2, 20000, 0], house: d => [d, '가동', '단독', '1*', 100, 200, 2000, 30000, 0], comm: d => [d, '가동', '', '업무', '', 80, 120, 1, 30000, 0, 2001], bldg: d => [d, '가동', '', '업무', '', 80, 120, 1, 30000, 0, 2001], indu: d => [d, '가동', '', '공장', '', 80, 120, 1, 30000, 0, 2001], rent: d => [d, '가동', '1', '가아파트', 84, 3, 30000, 0, 0], hrent: d => [d, '가동', '단독', 50, 5000, 30, 0, 2000] };
const file = (k, y, n) => zlib.gzipSync(Buffer.from(JSON.stringify({ k, y, r: Array.from({ length: n }, (x, i) => ROW[k](+`${y}12${String(1 + i % 28).padStart(2, '0')}`)) })));
const index = (k, fs0, o) => { const I = { k, at: 'r2', pub: '2006', from: '20250101', to: '20261230', miss: [], y: {}, yd: {} }; Object.keys(fs0).forEach(y => { I.y[y] = JSON.parse(zlib.gunzipSync(fs0[y])).r.length; I.yd[y] = ['sig', md5(fs0[y]), 0, y + '0101', y + '1231']; }); if (o && o.noYd) delete I.yd; return I; };
const clear = () => Object.keys(TL.TXC).forEach(k => delete TL.TXC[k]);
(async () => {
  for (const n of [0, 1, 55, 56, 57, 63, 64, 65, 119, 120, 1000, 100001]) { const b = crypto.randomBytes(n); t('md5 길이 ' + n, TL.md5 && TL.md5(b) === md5(b)); }
  const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'txv-')); fs.copyFileSync(path.join(ROOT, 'worker', 'src', 'txfile.js'), path.join(TMP, 'txfile.mjs')); const W = await import(path.join(TMP, 'txfile.mjs'));
  const real = Date.now; let clock = real();
  Date.now = () => clock;
  for (const k of Object.keys(ROW).filter(k => (TL.KINDS[k] || {}).tx === k)) for (const oldWorker of [false, true]) {
    /* 어제 판(20건)이 서버 캐시에 있고, 오늘 새 판(27건)이 올라감 */
    clear(); const g = '11350', o25 = file(k, '2025', 9), a = file(k, '2026', 20), b = file(k, '2026', 27), OBJ = { [`tx/${k}/${g}/2026.json.gz`]: a, [`tx/${k}/${g}/2025.json.gz`]: o25 }; let reads = 0, idx = index(k, { 2025: o25, 2026: a });
    const store = new Map(); globalThis.caches = { default: { match: async r => { const x = store.get(r.url); return x ? x.clone() : undefined; }, put: async (r, x) => { store.set(r.url, x); } } };
    const env = { TXB: { get: async p => { reads++; const x = OBJ[p]; return x ? { body: new Blob([x]).stream(), size: x.length, httpEtag: `"${md5(x)}"` } : null; } } }, wait = [], calls = [];
    global.fetch = async (u, op) => { calls.push([u, op && op.cache]); u = String(u); if (/workers\.dev\/tx/.test(u)) { const r = await W.txFile(new Request(oldWorker ? u.split('?')[0] : u), env, { waitUntil: p => wait.push(p) }, {}); await Promise.all(wait.splice(0)); return r; } return new Response(JSON.stringify(idx)); };
    const load = async I => TL.loadTx(k, g, I ? { idx: I } : {});
    let L = await load(); t(`${k} 처음: 29건`, L.length === 29 && !(L.tx.stale || []).length, L.length);
    OBJ[`tx/${k}/${g}/2026.json.gz`] = b; idx = index(k, { 2025: o25, 2026: b }); clock += 3600e3;
    L = await load(idx);
    const C = (TL.coverage || (() => ({})))(L, '20260101', '20261230');
    if (!oldWorker) { t(`${k} 새 판이 올라오면 새 파일로(36건)`, L.length === 36 && !(L.tx.stale || ['없음']).length && C.zero, { n: L.length, s: L.tx.stale }); t(`${k} 바뀌지 않은 해는 다시 받지 않음`, calls.filter(c => /2025/.test(c[0])).length === 1); const r0 = reads; clear(); await load(idx); t(`${k} 새 판도 서버 캐시에서`, reads === r0, reads - r0); }
    else { t(`${k} 서버가 아직 옛 파일만 주면: 쓰되 밝힘`, L.length === 29 && (L.tx.stale || ['없음']).length === 1 && !C.zero && /2026년 거래 파일이 새 자료로 바뀌는 중이라 7건이 다를 수/.test(C.say), { n: L.length, C }); t(`${k} 2025년만 물으면 문제없음`, (TL.coverage || (() => ({})))(L, '20250101', '20251231').zero);
      store.clear(); L = await load(idx); t(`${k} 서버 사본이 바뀐 뒤 다시 물으면 새 판`, L.length === 36 && !(L.tx.stale || ['없음']).length, L.length); }
  }
  /* 거꾸로: 들고 있던 색인이 옛것이고 파일이 새것 → 색인을 새로 받음 */
  { clear(); const a = file('villa', '2026', 20), b = file('villa', '2026', 27); global.fetch = async u => (/json\.gz/.test(String(u)) ? new Response(b) : new Response(JSON.stringify(index('villa', { 2026: b })))); const L = await TL.loadTx('villa', '11350', { idx: Object.assign(index('villa', { 2026: a }), { at: '' }) }); t('옛 색인·새 파일: 색인을 새로 받아 맞춤', L.length === 27 && !(L.tx.stale || ['없음']).length && L.tx.idx.y['2026'] === 27, L.tx); }
  /* 지문이 없는 예전 색인은 건수로 */
  { clear(); const a = file('villa', '2026', 20), b = file('villa', '2026', 27), I = index('villa', { 2026: b }, { noYd: 1 }); global.fetch = async u => (/json\.gz/.test(String(u)) ? new Response(a) : new Response(JSON.stringify(I))); const L = await TL.loadTx('villa', '11350', { idx: I }); t('지문 없는 색인: 건수로 견줌', L.length === 20 && (L.tx.stale || ['없음']).length === 1, L.tx); }
  /* 분양권·입주권(공개 사이트 파일)도 건수로 견줌 */
  for (const [fixed, want] of [[true, 27], [false, 20]]) { clear(); const mk = n => ({ rows: Array.from({ length: n }, (x, i) => [1, 20261201 + i % 28, 84, 3, 50000, 'b', 0, 0, 0, 0]) }), ix = { years: [{ y: 2026, n: 27 }], c: [{ id: 1, nm: '가단지', dong: '가동', first: 20261201, last: 20261228 }] }; global.fetch = async (u, o) => new Response(JSON.stringify(/index/.test(String(u)) ? ix : mk(o && o.cache === 'reload' && fixed ? 27 : 20)));
    const L = await TL.loadTx('presale', '11350', {}); t(`분양권 옛 파일 → ${fixed ? '다시 받아 맞춤' : '안 맞으면 밝힘'}`, L.length === want && (L.tx.stale || []).length === (fixed ? 0 : 1), [L.length, L.tx.stale]); }
  /* 서버: 엉뚱한 지문으로 R2 읽기를 늘리지 못함(1분에 한 번) · 안 맞는 답은 저장하지 않음 */
  { const x = file('apt', '2026', 5); let reads = 0; const store = new Map(), wait = []; globalThis.caches = { default: { match: async r => { const v = store.get(r.url); return v ? v.clone() : undefined; }, put: async (r, v) => { store.set(r.url, v); } } }; const env = { TXB: { get: async () => { reads++; return { body: new Blob([x]).stream(), size: x.length, httpEtag: `"${md5(x)}"` }; } } }, q = async m => { const r = await W.txFile(new Request('https://a.workers.dev/tx/apt/11350/2026.json.gz' + (m ? '?m=' + m : '')), env, { waitUntil: p => wait.push(p) }, {}); await Promise.all(wait.splice(0)); return r; };
    await q(); for (let i = 0; i < 20; i++) await q(String(i).padStart(32, 'a')); t('엉뚱한 지문 20번: R2 읽기 1번', reads === 1, reads); clock += 61e3; for (let i = 0; i < 20; i++) await q(String(i).padStart(32, 'b')); t('1분 뒤 20번: 1번 더', reads === 2, reads);
    let r = await q('c'.repeat(32)); t('지문이 다른 답은 저장하지 않게', r.headers.get('Cache-Control') === 'no-store'); r = await q(md5(x)); t('지문이 맞으면 하루', /max-age=86400/.test(r.headers.get('Cache-Control'))); t('안쪽 시각 머리는 내보내지 않음', !r.headers.get('X-Tx-At')); }
  Date.now = real; console.log(`tx-version: ${ok} 통과 · ${bad} 실패`); if (bad) process.exitCode = 1;
})().catch(e => { console.log('시험 중단', e); process.exitCode = 1; });
