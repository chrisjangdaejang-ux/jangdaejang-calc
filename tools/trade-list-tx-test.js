/* calc #454 원자료 전체 연도별 파일(tx) 공용 읽기 시험: node tools/trade-list-tx-test.js
   엔진 tx_export 와 같은 모양의 gzip 연도 파일 → loadTx 가 고른 기간의 연도만 받는지, 칸 해석(단독·토지·통건물·공장·단독 전월세),
   최신순·해제 없음, 공개 시작 연도 전 건수 안내, 받기 실패 연도 알림, loadRows 가 색인 없을 때 옛 파일로, 비서 자동 표가 같은 자료를 쓰는지. */
'use strict';
const assert = require('node:assert/strict'), zlib = require('node:zlib');
const L = require('../assets/trade-list.js');
const HY = require('../assets/assistant-hybrid.js');
let n = 0; const fails = [];
async function check(name, fn) { try { await fn(); n++; console.log('통과: ' + name); } catch (e) { fails.push(name); console.log('실패: ' + name + ' — ' + (e && e.stack)); } }
const gz = o => { const b = zlib.gzipSync(Buffer.from(JSON.stringify(o))); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const F = {
  'tx/land/50110': { k: 'land', g: '50110', pub: '2023', y: { 2023: 2, 2026: 2 }, all: { 2019: 5, 2022: 3, 2023: 2, 2026: 2 }, from: '20230109', to: '20261215', x: 1 },
  'tx/land/50110/2026.json.gz': { k: 'land', g: '50110', y: '2026', r: [[20261215, '애월읍', '1**', '전', '계획관리', 330.58, 10000, 0], [20260301, '애월읍', '산7*', '임야', '보전관리', 991, 5000, 3]] },
  'tx/land/50110/2023.json.gz': { k: 'land', g: '50110', y: '2023', r: [[20230120, '한림읍', '2**', '답', '농림', 1000, 3000, 2], [20230109, '애월읍', '3**', '대', '제1종일반주거', 200, 40000, 1]] },
  'tx/house/11680': { k: 'house', g: '11680', pub: '2006', y: { 2025: 1, 2026: 1 }, all: { 2025: 1, 2026: 1 }, from: '20250510', to: '20261113' },
  'tx/house/11680/2026.json.gz': { r: [[20261113, '논현동', '다가구', '1**', 550.9, 252.6, '1996', 685000, 0]] },
  'tx/house/11680/2025.json.gz': { r: [[20250510, '역삼동', '단독', '7**', 120, 200, '1980', 300000, 1]] },
  'tx/bldg/11680': { k: 'bldg', g: '11680', pub: '2011', y: { 2026: 1 }, all: { 2026: 1 }, from: '20261126', to: '20261126' },
  'tx/bldg/11680/2026.json.gz': { r: [[20261126, '역삼동', '6**', '제2종근린생활', '제2종일반주거', 488.02, 165.3, null, 625000, 2, 2026]] },
  'tx/villa/11680': { k: 'villa', g: '11680', pub: '2010', y: { 2015: 1 }, all: { 2015: 1 }, from: '20150301', to: '20150301' },
  'tx/villa/11680/2015.json.gz': { r: [[20150301, '역삼동', '12-3', '가빌라', 28.79, 16.5, 2, 30000, 0, '다세대']] },
  'tx/hrent/11680': { k: 'hrent', g: '11680', pub: '2023', y: { 2026: 1 }, all: { 2015: 10, 2026: 1 }, from: '20261130', to: '20261130' },
  'tx/hrent/11680/2026.json.gz': { r: [[20261130, '대치동', '다가구', 25.0, 300, 90, 0]] }
};
const fetched = [];
const getJ = p => Promise.resolve(F[p] && !/\.gz$/.test(p) ? F[p] : null);
const getBin = p => { fetched.push(p); return Promise.resolve(F[p] ? gz(F[p]) : null); };
(async () => {
  await check('토지: 최근 1년만 고르면 2026년 파일만 받음', async () => {
    fetched.length = 0;
    const r = await L.loadTx('land', '50110', { getJ, getBin, from: L.periodFrom('20261215', 12) });
    assert.deepEqual(fetched, ['tx/land/50110/2026.json.gz']);
    assert.equal(r.length, 2); assert.equal(r[0].date, '20261215');
    assert.deepEqual([r[1].jibun, r[1].sub, r[1].zone, r[1].share, r[1].direct, r[1].area, r[1].amt], ['산7*', '임야', '보전관리', 1, 1, 991, 5000]);
  });
  await check('토지: 자료 전체 → 공개 연도 모두, 같은 연도는 다시 안 받음(캐시)', async () => {
    fetched.length = 0;
    const r = await L.loadTx('land', '50110', { getJ, getBin, from: '' });
    assert.deepEqual(fetched, ['tx/land/50110/2023.json.gz']);       // 2026 은 위에서 받아 둠
    assert.deepEqual(r.map(x => x.date), ['20261215', '20260301', '20230120', '20230109']);
    assert.equal(r.tx.older, 8);                                      // 2019·2022 = 공개 시작 전 → 숨기지 않고 안내
    assert.match(L.txSay('land', r), /2023년 1월 9일부터 2026년 12월 15일까지 조회할 수 있습니다.*2023년 이전 거래 8건은 아직 목록에 반영되지 않았습니다/);
  });
  await check('토지 표: 3.3㎡당 = 거래가 × 3.3058 ÷ 토지면적, 지분 거래는 중간값에서 뺌', async () => {
    const r = await L.loadTx('land', '50110', { getJ, getBin, from: '20260101' });
    const c = L.cells('land', r[0]); assert.equal(c[3], '1억 원'); assert.equal(c[4], L.won(Math.round(10000 * 3.305785 / 330.58)));
    assert.equal(L.head('land').length, c.length);
    const s = L.summary('land', r); assert.equal(s.mn, 1); assert.equal(s.med, 10000);
    assert.equal(L.href('land', { g: '50110' }), 'trades/?k=land&g=50110');
  });
  await check('단독·다가구: 30건 상한 없이 연도 파일 전체, 지번 가림 그대로', async () => {
    const r = await L.loadTx('house', '11680', { getJ, getBin });
    assert.equal(r.length, 2); assert.equal(r.capped, undefined);
    assert.deepEqual([r[0].jibun, r[0].sub, r[0].land, r[0].area, r[0].direct], ['1**', '다가구', 252.6, 550.9, 0]);
    assert.equal(r[1].direct, 1);
  });
  await check('통건물: 상가 공개 줄과 같은 칸(지분 표시)', async () => {
    const r = await L.loadTx('bldg', '11680', { getJ, getBin });
    assert.deepEqual([r[0].jibun, r[0].share, r[0].direct, r[0].land, r[0].area], ['6**', 1, 0, 165.3, 488.02]);
  });
  await check('단독 전월세: 신규·갱신, 공개 시작 전 건수 안내', async () => {
    const r = await L.loadTx('hrent', '11680', { getJ, getBin });
    assert.deepEqual([r[0].dep, r[0].mon, r[0].renew], [300, 90, '신규']); assert.equal(r.tx.older, 10);
  });
  await check('빌라: 최근 3년 거래 없는 건물의 옛 거래도(대지권 원자료 그대로)', async () => {
    const r = await L.loadTx('villa', '11680', { getJ, getBin });
    assert.deepEqual([r[0].name, r[0].jibun, r[0].land, r[0].floor, r[0].direct], ['가빌라', '12-3', 16.5, 2, 0]);
    assert.equal(L.cells('villa', r[0])[5], L.won(Math.round(30000 * 3.305785 / 16.5)));
  });
  await check('받기 실패 연도는 알림(숨기지 않음)', async () => {
    const idx = Object.assign({}, F['tx/land/50110'], { y: { 2024: 3 } });
    const r = await L.loadTx('land', '50110', { idx, getBin: () => Promise.resolve(null) });
    assert.deepEqual(r.tx.fail, ['2024']); assert.match(L.txSay('land', r), /2024년 자료를 불러오지 못해 일부 거래가 빠졌습니다/);
  });
  await check('loadRows: 색인 없으면 지금 공개 파일(rowsOf) — 아파트 등', async () => {
    const r = await L.loadRows('house', '99999', { getJ: p => Promise.resolve(p === 'house/99999' ? { rt: [['20261101', '갑동', '단독', '1**', 100, 150, '1990', 50000, '중개거래']] } : null), getBin });
    assert.equal(r.length, 1); assert.equal(r[0].dong, '갑동');
    const t = await L.loadRows('land', '99999', { getJ: () => Promise.resolve(null), getBin }); assert.deepEqual(Array.from(t), []);
  });
  await check('gzip 아닌 응답(서버가 풀어 보냄)도 읽음', async () => {
    const j = await L.gunzipJson(new TextEncoder().encode('{"r":[1]}').buffer); assert.deepEqual(j, { r: [1] });
  });
  await check('비서 자동 표: 단독·다가구는 연도별 파일(같은 자료)로', async () => {
    const yr = new Date().getFullYear();
    const T2 = { [`tx/house/11680`]: { y: { [yr]: 1 }, pub: '2006', all: { [yr]: 1 }, from: `${yr}0105`, to: `${yr}0105` } };
    const E = { ix: { sgg: { 11680: { name: '강남구' } } }, loadAux: p => Promise.resolve(T2[p] || null) };
    const orig = global.fetch; global.fetch = u => Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(gz({ r: [[Number(`${yr}0105`), '논현동', '다가구', '1**', 300, 150, '1990', 400000, 0]] })) });
    try {
      const g = await HY._autoTrades([{ tool: 'trade_volume', args: { kind: 'house', code: '11680' }, r: { ok: true } }], E);
      assert(g && g.length); assert.match(JSON.stringify(g), /논현동/);
    } finally { global.fetch = orig; }
  });
  await check('분양권·입주권: silv 연도 파일(presale-core 와 같은 칸), 해제 뺌, 단지 이름·동 붙임, 최근 1년만 받음', async () => {
    const S = { 'silv/44200/index': { years: [{ y: 2007, n: 1, raw: 1 }, { y: 2026, n: 2, raw: 3 }], c: [{ id: 3, nm: '탕정자이', dong: '탕정면', first: '20070710', last: '20261210' }] },
      'silv/44200/2026': { rows: [[3, 20261210, 84.9, 12, 52000, 'b', 0, 0, 1, 3000, 'e'], [3, 20261201, 84.9, 3, 50000, 'i', 0, 1, null, null, ''], [3, 20261111, 84.9, 5, 1, 'b', 1, 0, 1, 0, 'e']] },
      'silv/44200/2007': { rows: [[3, 20070710, 84.9, 2, 20000, 'b', 0, 2, 0, 100, 'a']] } };
    const asked = [], gj = p => { asked.push(p); return Promise.resolve(S[p] || null); };
    const r = await L.loadTx('presale', '44200', { getJ: gj, from: '20251211' });
    assert.deepEqual(asked, ['silv/44200/index', 'silv/44200/2026']);
    assert.equal(r.length, 2); assert.deepEqual([r[0].name, r[0].dong, r[0].sub, r[0].prem, r[1].sub, r[1].direct], ['탕정자이', '탕정면', '분양권', 3000, '입주권', 1]);
    const a = await L.loadTx('presale', '44200', { getJ: gj, from: '' }); assert.equal(a.length, 3); assert.equal(a[2].date, '20070710'); assert.equal(a.tx.last, '20261210');
  });
  await check('보관 저장소(R2): 색인 at=r2 면 연도 파일을 AI 상담 서버 /tx/… 에서, 아니면 공개 사이트 data/tx/…', async () => {
    const orig = global.fetch, urls = [];
    global.fetch = u => { urls.push(String(u)); return Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(gz({ r: [[20061201, '대치동', '1**', '단독', 100, 200, '1980', 50000, 1]] })) }); };
    try {
      const idx = { k: 'house', g: '11111', at: 'r2', pub: '2006', y: { 2006: 1 }, all: { 2006: 1 }, from: '20061201', to: '20061201' };
      const r = await L.loadTx('house', '11111', { idx, from: '' });
      assert.deepEqual(urls, ['https://jipyebo-ai.chrisjangdaejang.workers.dev/tx/house/11111/2006.json.gz']);
      assert.equal(r.length, 1); assert.equal(r.tx.older, 0);
      urls.length = 0;
      await L.loadTx('house', '11112', { idx: Object.assign({}, idx, { at: undefined, g: '11112' }), from: '' });
      assert.ok(/jangdaejang-data\/data\/tx\/house\/11112\/2006\.json\.gz$/.test(urls[0]), urls[0]);
      assert.equal(L.txUrl('tx/a/1/2.json.gz', 'r2'), 'https://jipyebo-ai.chrisjangdaejang.workers.dev/tx/a/1/2.json.gz');
    } finally { global.fetch = orig; }
  });
  console.log(`${n} 통과 / ${fails.length} 실패`);
  process.exit(fails.length ? 1 : 0);
})();
