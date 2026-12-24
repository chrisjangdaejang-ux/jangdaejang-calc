/* 단독·다가구 수익률 어림(대표 12/24 22:05 · 12/24 23:37 세 문제 재수정) — node tools/house-yield-test.js
   자료: tools/fixtures/house-yield/
     tx-house-11680·tx-hrent-11680 = 공개 원자료 전체 연도별 파일(tx — 검색 화면과 같은 자료) 2026-12-24 공개본 일부(강남구 매매 2022~2026 전부, 월세는 논현·대치 6건마다 1건)
     tx-house-12770·tx-hrent-12770 = 장흥군(거래 적은 군 — 최근 2년 0건 면) 매매 2019~2026·월세 2023~2026 전부
     house-11680·house-52111·rentd-* = 지금 공개 house/{구}.json(rt 30건 옛 모양)·rent/d 일부
   확인: ChatGPT 재현 3건(① 미수집 달을 0건으로 단정 ② 월세 결측이면 매매까지 숨김 ③ 시·군·구 전체가 최근 30건만) · ㎡당 보증금 계약별 비율 · 총/실투자 수익률 · 도구 */
'use strict';
const fs = require('fs'), path = require('path');
const FX = p => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'house-yield', p), 'utf8'));
const Y = require('../assets/house-yield.js'), AT = require('../assets/assistant-tools.js'), TL = require('../assets/trade-list.js');
let fail = 0, n = 0; const check = (k, ok, x) => { n++; if (!ok) { fail++; console.log('✗ ' + k, x !== undefined ? JSON.stringify(x).slice(0, 700) : ''); } else console.log('✓ ' + k); };
/* tx 픽스처 → trade-list loadTx 가 돌려주는 모양(검색 화면과 같은 공용 읽기를 그대로 거침) */
const zlib = require('zlib');
const txEnv = (...names) => { const M = {}; names.forEach(nm => { const d = FX(nm); M['tx/' + d.idx.k + '/' + d.idx.g] = d; });
  return { getJ: async p => (M[p] ? M[p].idx : null), getBin: async p => { const m = /^tx\/(\w+)\/(\d{5})\/(\d{4})\.json\.gz$/.exec(p); const d = m && M['tx/' + m[1] + '/' + m[2]]; return d && d.y[m[3]] ? zlib.gzipSync(Buffer.from(JSON.stringify(d.y[m[3]]))) : null; } }; };
const loadTX = async (code, ...names) => { const E = txEnv(...names), sI = await E.getJ('tx/house/' + code), rI = await E.getJ('tx/hrent/' + code);
  return { sale: sI ? await TL.loadTx('house', code, Object.assign({ idx: sI }, E)) : null, rent: rI ? await TL.loadTx('hrent', code, Object.assign({ idx: rI }, E)) : null }; };
/* 합성 tx: 매매 줄 [날짜, 동, 유형, 지번, 연면적, 대지, 준공, 금액, 직거래] · 월세 줄 [날짜, 동, 유형, 면적, 보증금, 월세, 갱신] */
const synTX = (sale, rent, idx) => { const S = sale.map(t => TL.txRow('house', t)), R = rent.map(t => TL.txRow('hrent', t)); S.tx = { idx: Object.assign({ k: 'house' }, idx), years: ['2026'] }; R.tx = { idx: Object.assign({ k: 'hrent' }, idx), years: ['2026'] }; return { sale: S, rent: R }; };
(async () => {
  /* ---------- ChatGPT 재현 ①: 24개월 중 1개월 미수집 → '최근 2년 0건' 단정 금지 ---------- */
  const IDX = { m0: '200601', m1: '202612', to: '20261210', from: '20060103', miss: ['202503'] };
  const T1 = synTX([[20261110, '갑동', '다가구', '1*', 300, 150, '1995', 50000, 0]], [[20261001, '을동', '다가구', 30, 1000, 50, 0]], IDX);
  const a1 = Y.houseYield({ TX: T1, dong: '을동', name: '가구' });
  check('① tx 색인 miss 202503 → 0건 단정 없이 "자료가 들어온 기간(… 2025년 3월 제외)에는 없었어요 · 2025년 3월은 확인 못 함"', a1.recentNone && !/최근 2년\(.*\) 동안/.test(a1.notes[0]) && /2025년 3월 제외/.test(a1.notes[0]) && /2025년 3월은 아직 자료가 들어오지 않아 확인하지 못했어요/.test(a1.notes[0]) && a1.cover.miss.join() === '202503', a1.notes);
  const a1b = Y.houseYield({ TX: synTX([], [], Object.assign({}, IDX, { miss: [] })), dong: '을동', name: '가구' });
  check('① 빠진 달이 없으면 "최근 2년(2025.01~마지막 계약일 2026.12.10 계약) 동안 없었어요"', /최근 2년\(2025\.01~2026\.12\.10 계약\) 동안 다가구 매매 거래가 없었어요/.test(a1b.notes[0]), a1b.notes);
  const H505 = { nm: '가구', to: '202611', ta: [], rt: [], c2: { from: '202412', to: '202611', tm: ['202503'], rm: [], tl: '20261110', rl: '' }, e: { 을동: { sold: [], w2: { n: 0 } } } };
  const a1c = Y.houseYield({ H: H505, dong: '을동' });
  check('① 엔진 #505 c2.tm(미수집 달)도 같은 규칙', a1c.recentNone && /2025년 3월은 아직 자료가 들어오지 않아/.test(a1c.notes[0]), a1c.notes);
  const Hold = { nm: '가구', from: '202401', to: '202611', t: { n: Array(35).fill(1).map((v, i) => i === 14 ? null : v) }, rt: [['20261110', '갑동', '다가구', '1*', 300, 150, '1995', 50000, '중개거래']], e: {} };
  const a1d = Y.houseYield({ H: Hold, dong: '을동' });
  check("① 옛 파일(rt 30건)은 '없었다'고 단정하지 않고 '목록 안에는'으로만", a1d.recentNone && /최근 매매 1건 안에는/.test(a1d.notes[0]) && !/없었어요/.test(a1d.notes[0]), a1d.notes);
  /* ---------- ChatGPT 재현 ②: 매매 1건 + 월세 결측 → 매매 숨김 금지 ---------- */
  const T2 = synTX([[20261110, '갑동', '다가구', '1*', 300, 150, '1995', 50000, 0]], [], Object.assign({}, IDX, { miss: [] }));
  const a2 = Y.houseYield({ TX: T2, dong: '갑동', name: '가구' });
  check('② 월세 자료가 전혀 없어도 매매 1건은 그대로(rows 1·n_sale 1·n_yield 0·수익률만 비움) · ok', a2.ok && a2.rows.length === 1 && a2.n_sale === 1 && a2.n_yield === 0 && a2.rows[0].price === 50000 && a2.rows[0].yld == null && /월세 자료가 없어/.test(a2.rows[0].why) && /매매 거래는 그대로 보여 드려요/.test(a2.notes[0]), a2);
  const a2b = Y.houseYield({ H: { nm: '가구', to: '202611', ta: [['20261101', '갑동', '다가구', '1*', 0, 150, '1995', 50000, '중개거래']], rt: [], c2: { from: '202412', to: '202611', tm: [], rm: [], tl: '20261101' }, e: { 갑동: { sold: [], w2: { n: 1, ppm: 1, depm: 10, dep: 300, area: 30, mon: 30 } } }, w2: { n: 1, ppm: 1, depm: 10, dep: 300, area: 30, mon: 30 } }, dong: '갑동' });
  check('② 연면적이 비어도 매매는 보이고 수익률만 "연면적이 없어 계산 못 함"', a2b.rows.length === 1 && a2b.rows[0].yld == null && /연면적/.test(a2b.rows[0].why), a2b.rows);
  /* ---------- ChatGPT 재현 ③: 시·군·구 전체(두 동 40건) → 30건 아님 ---------- */
  const ta40 = []; for (let i = 0; i < 40; i++) ta40.push([`2026${String(1 + (i % 11)).padStart(2, '0')}${String(1 + (i % 27)).padStart(2, '0')}`, i % 2 ? '갑동' : '을동', '다가구', '1*', 300, 150, '1995', 50000 + i, '중개거래']);
  ta40.sort((x, y) => y[0].localeCompare(x[0]));
  const H3 = { nm: '가구', to: '202611', ta: ta40, rt: ta40.slice(0, 30), c2: { from: '202412', to: '202611', tm: [], rm: [], tl: ta40[0][0] }, e: {}, w2: { n: 5, ppm: 1, depm: 10, dep: 300, area: 30, mon: 30 } };
  const s3 = Y.salesOf(H3, '');
  check('③ 동을 비우면(시·군·구 전체) ta 40건 전부 · src ta (rt 30건 아님)', s3.recent.length === 40 && s3.src === 'ta' && new Set(s3.recent.map(r => r.dong)).size === 2, { n: s3.recent.length, src: s3.src });
  const a3 = Y.houseYield({ H: H3, dong: '' });
  check('③ 수익률 표본도 40건(n_sale 40·n_yield 40)', a3.n_sale === 40 && a3.n_yield === 40, { n: a3.n_sale, y: a3.n_yield });
  const T3 = synTX(ta40.map(r => [+r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], 0]), [[20261001, '갑동', '다가구', 30, 1000, 50, 0]], Object.assign({}, IDX, { miss: [] }));
  check('③ tx(원자료 전체)도 40건', Y.houseYield({ TX: T3, dong: '', name: '가구' }).n_sale === 40);
  const RL = TL.rowsOf('house', H3);
  check('③ 검색 화면 공용 읽기(trade-list rowsOf house)도 ta 40건 · "최근 30건만" 표시 없음', RL.length === 40 && !RL.capped, { n: RL.length, capped: RL.capped });
  const NR = require('../assets/asst-nonres.js');
  const rk = NR.rank ? NR.rank([{ code: '99999', name: '가구', doc: Object.assign({ to: '202611' }, H3) }], { kind: 'house', metric: 'hi', n: 3 }) : null;
  check('③ 건물 순위(nonres_rank house)도 ta 전체에서(전체 40건)', !rk || rk.total === 40, rk && { total: rk.total, head: rk.head });
  /* ---------- 산식: ㎡당 보증금 = 계약별 비율 가운데값 · 총/실투자 수익률 · 건물 전체 보증금 ---------- */
  const T4 = synTX([[20261110, '갑동', '다가구', '1*', 300, 150, '1995', 100000, 0]], [[20261001, '갑동', '다가구', 10, 1000, 30, 0], [20261002, '갑동', '다가구', 50, 2000, 60, 0], [20261003, '갑동', '다가구', 100, 0, 150, 0]], Object.assign({}, IDX, { miss: [] }));
  const a4 = Y.houseYield({ TX: T4, dong: '갑동', name: '가구' }), x4 = a4.rows[0];
  check('④ ㎡당 보증금 = 계약별 보증금/면적(100·40·0)의 가운데값 40(가운데 보증금 ÷ 가운데 면적 = 20 아님) · 무보증금 0 포함 · ㎡당 월세 1.5', a4.rent.depm === 40 && a4.rent.ppm === 1.5 && a4.rent.n === 3, a4.rent);
  check('④ 연 월세 = 1.5×12×300×0.8 = 4,320만 · 보증금(건물 전체) = 40×300×0.8 = 9,600만 · 총 4.3% · 실투자 4,320/(100,000−9,600) = 4.8%', x4.rentY === 4320 && x4.dep === 9600 && x4.gross === 4.3 && x4.net === 4.8 && a4.yld === 4.3 && a4.yldNet === 4.8, x4);
  const as4 = a4.assume.join(' ');
  check('④ 가정 문구: 임대 가능 비율 80% · 건물 전체 보증금 · 총/실투자 수익률 정의(대출·세금·공실 제외) · 월세 기간', /임대 가능 비율 80%/.test(as4) && /건물 전체/.test(as4) && /총수익률 = 연 월세 어림 ÷ 매매가/.test(as4) && /매매가 − 보증금 어림/.test(as4) && /대출 이자·세금·공실/.test(as4) && /2026\.10\.01~2026\.10\.03 계약/.test(as4), a4.assume);
  const a4b = Y.houseYield({ TX: T4, dong: '갑동', name: '가구', ratio: 0.9 });
  check('④ 임대 가능 비율 90%면 그 값으로', a4b.rows[0].rentY === Math.round(1.5 * 12 * 300 * 0.9) && /90%/.test(a4b.assume[0]), a4b.assume);
  /* ---------- 실제 공개 자료(강남구 tx) ---------- */
  const G = await loadTX('11680', 'tx-house-11680.json', 'tx-hrent-11680.json'), Hg = FX('house-11680.json');
  const cnt = (dong, kind) => G.sale.filter(r => r.dong === dong && r.sub === kind && r.date.slice(0, 6) >= '202501' && r.date.slice(0, 6) <= '202612').length;
  const nh = Y.houseYield({ H: Hg, TX: G, dong: '논현동' }), dc = Y.houseYield({ H: Hg, TX: G, dong: '대치동' }), all = Y.houseYield({ H: Hg, TX: G, dong: '' });
  const nhOld = Y.houseYield({ H: Hg, dong: '논현동' }), dcOld = Y.houseYield({ H: Hg, dong: '대치동' });
  check(`실제 강남 논현동: 원자료 최근 2년 다가구 매매 전부(${cnt('논현동', '다가구')}건, 옛 30건 목록으론 ${nhOld.n}건) · 월세 논현동 다가구 계약`, nh.src === 'tx' && nh.n_sale === cnt('논현동', '다가구') && nh.n_sale > nhOld.n && nh.rent.scope === '논현동' && nh.rent.kind === '다가구' && nh.n_yield === nh.n_sale, { n: nh.n_sale, old: nhOld.n, rent: nh.rent });
  check(`실제 강남 대치동: 옛 목록엔 0건('목록 안에는') → 원자료로 ${cnt('대치동', '다가구')}건`, dcOld.recentNone && /안에는/.test(dcOld.notes[0]) && !dc.recentNone && dc.n_sale === cnt('대치동', '다가구'), { n: dc.n_sale, old: dcOld.notes[0] });
  const nAll = G.sale.filter(r => r.sub === '다가구' && r.date.slice(0, 6) >= '202501').length;
  check(`실제 강남구 전체: 모든 동 최근 2년 다가구 ${nAll}건(30건 아님) · 기간은 실제 마지막 계약일까지`, all.n_sale === nAll && nAll > 30 && new Set(all.rows.map(r => r.dong)).size >= 5 && all.cover.span === `2025.01~${G.sale.tx.idx.to.replace(/(\d{4})(\d\d)(\d\d)/, '$1.$2.$3')}`, { n: all.n_sale, span: all.cover.span });
  /* ---------- 실제 공개 자료(장흥군 — 거래 적은 군) ---------- */
  const J = await loadTX('12770', 'tx-house-12770.json', 'tx-hrent-12770.json');
  const yc = Y.houseYield({ TX: J, dong: '유치면', name: '장흥군' });
  const oldY = J.sale.filter(r => r.dong === '유치면' && r.sub === '다가구' && r.date.slice(0, 6) < '202501').sort((a, b) => b.date.localeCompare(a.date));
  check("실제 장흥군 유치면: 최근 2년 다가구 매매 0건 → '최근 2년(2025.01~… 계약) 동안 없었어요' + 이전 거래 날짜", yc.recentNone && /장흥군 유치면에는 최근 2년\(2025\.01~2026\.12\.\d\d 계약\) 동안 다가구 매매 거래가 없었어요 — 그 이전 거래/.test(yc.notes[0]) && yc.old.length === Math.min(5, oldY.length) && yc.old[0].date === oldY[0].date.replace(/(\d{4})(\d\d)(\d\d)/, '$1.$2.$3'), { notes: yc.notes, old: yc.old.slice(0, 2) });
  const ay = Y.houseYield({ TX: J, dong: '안양면', name: '장흥군' });
  check('실제 장흥군 안양면: 다가구는 없고 단독 매매가 있으면 그 건수도 밝힘(숨기지 않음)', ay.recentNone && (ay.notes.some(t => /단독 매매는 \d+건 있었어요/.test(t)) || !J.sale.some(r => r.dong === '안양면' && r.sub === '단독' && r.date >= '20250101')), ay.notes.slice(0, 3));
  /* ---------- 도구 region_lease kind house ---------- */
  const ix = { sgg: { '11680': { name: '강남구', sido: '서울특별시' } }, sido: [{ short: '서울', name: '서울특별시' }] };
  const TE = txEnv('tx-house-11680.json', 'tx-hrent-11680.json');
  const E = { ix, loadNR: async (f, c) => (c === '11680' ? (f === 'house' ? Hg : f === 'rent/d' ? FX('rentd-11680.json') : null) : null), loadAux: TE.getJ, getBin: TE.getBin };
  const t1 = await AT.run({ id: 't', tool: 'region_lease', args: { kind: 'house', region: '강남구', dong: '논현동' } }, E);
  check('도구: 원자료 전체로 — 머리말(총·실투자 가운데값·기간·건수)·표·가정·기준일(실제 마지막 계약일)', t1.ok && /논현동 다가구 수익률 어림 — 총수익률 가운데값 연 [\d.]+% · 보증금을 뺀 실투자 기준 연 [\d.]+% \(2025\.01~2026\.\d\d\.\d\d 계약 매매 \d+건 중 \d+건 계산\)/.test(t1.value.head) && t1.value.n_sale === nh.n_sale && t1.tbl.head.includes('실투자 수익률') && /건물 전체/.test(t1.assume) && /원자료 전체/.test(t1.asOf) && /매매 \d{4}년 \d+월 \d+일(·월세 \d{4}년 \d+월 \d+일)? 계약분까지/.test(t1.asOf), { head: t1.value && t1.value.head, asOf: t1.asOf });
  const t2 = await AT.run({ id: 't', tool: 'region_lease', args: { kind: 'house', region: '강남구 대치동' } }, E);
  check("도구: '강남구 대치동'(지역 글 안의 동) — 원자료에 있는 동도 알아봄", t2.ok && /대치동/.test(t2.value.head) && t2.value.n_sale === dc.n_sale, t2.value && t2.value.head);
  const t2b = await AT.run({ id: 't', tool: 'region_lease', args: { kind: 'house', region: '강남구' } }, E);
  check('도구: 시·군·구 전체 — 30건 제한 없이 전부(표는 12줄, 나머지 건수 more_rows)', t2b.ok && t2b.value.n_sale === all.n_sale && t2b.value.more_rows === Math.max(0, all.n_sale - 12), { n: t2b.value && t2b.value.n_sale, more: t2b.value && t2b.value.more_rows });
  const E0 = { ix, loadNR: E.loadNR };   // 원자료를 못 받으면(옛 환경) 공개 파일로 — 일부라고 밝힘
  const t3 = await AT.run({ id: 't', tool: 'region_lease', args: { kind: 'house', region: '강남구', dong: '논현동' } }, E0);
  check('도구: 원자료를 못 받으면 옛 목록으로 — "최근 30건 목록(일부)"라고 밝힘', t3.ok && /일부/.test(t3.value.data_scope) && t3.value.notes.some(t => /최근 매매 30건 목록뿐/.test(t)), t3.value && t3.value.notes);
  const t4 = await AT.run({ id: 't', tool: 'region_lease', args: { kind: 'house', region: '아무데나' } }, E);
  check('도구: 지역을 모르면 되물음', t4.ok === false && t4.why === 'need', t4);
  const AD = require('../assets/asst-data-tools.js');
  check('비서 자료 창구(AUX_RE)가 원자료 색인 tx/house·tx/hrent 를 받음(검색 화면과 같은 전체 자료)', AD.AUX_RE.test('tx/house/11680') && AD.AUX_RE.test('tx/hrent/11680') && AD.AUX_RE.test('tx/villa/11680') && !AD.AUX_RE.test('tx/../x'));
  console.log(`\n${n - fail}/${n} 통과`); process.exit(fail ? 1 : 0);
})();
