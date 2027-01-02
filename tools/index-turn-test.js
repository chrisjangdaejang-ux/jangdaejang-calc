/* 색인이 새 판으로 바뀌는 순간(해가 바뀔 때·정정·해제·연도 늘고 줄기)에도 옛 거래를 '완전한 자료'로 말하지 않는지 · 실행: node tools/index-turn-test.js
   1/2 ChatGPT #1064 반례: ① 분양권 새 색인 2건인데 외워 둔 1건을 완전하다고 함 ② 새 색인에만 있는 2027년 파일을 읽지도 않고 0건·완전(7종류). 자료·통신은 모두 가짜 */
'use strict';
const zlib = require('zlib'), crypto = require('crypto'), T = require('../assets/trade-list.js'), NR = require('../assets/asst-nonres.js');
let ok = 0, bad = 0; const check = (n, c, x) => { if (c) ok++; else { bad++; if (bad < 30) console.log('✗ ' + n, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
const ROW = { villa: d => [d, '가동', '1-1', '가빌라', 50, 30, 2, 20000, 0, '다세대'], house: d => [d, '가동', '단독', '1**', 100, 200, '2000', 50000, 0], land: d => [d, '가동', '1**', '대', '주거', 100, 30000, 0], comm: null, hrent: null };
/* 종류마다 공용 해석기(txRow)가 읽는 칸 모양을 저장소 시험(trade-state-test)에서 그대로 가져옴 */
const src = require('fs').readFileSync(require('path').join(__dirname, 'trade-state-test.js'), 'utf8'), m = /ROW = (\{[\s\S]*?\});\n/.exec(src) || /ROW = (\{[^\n]*?\})(?:,|;)/.exec(src); const ROWS = Object.assign({}, ROW, m ? new Function('return ' + m[1])() : {});
const md5 = b => crypto.createHash('md5').update(b).digest('hex');
let seq = 60000, W = null, LOG = [];
/* 가짜 공개 저장소: 처음 reads 번은 옛 색인(캐시), 새로 받으면(reload) 새 색인 */
globalThis.fetch = async (u, o) => { LOG.push(String(u).split('/data/')[1]); const p = String(u).split('/data/').pop().split('?')[0], v = W(p, (o || {}).cache === 'reload');
  if (v == null) return { ok: false, status: 404, json: async () => null, arrayBuffer: async () => new ArrayBuffer(0) };
  const b = Buffer.isBuffer(v) ? v : Buffer.from(JSON.stringify(v)); return { ok: true, status: 200, json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; };
const KINDS = ['villa', 'house', 'hrent', 'comm', 'bldg', 'indu', 'land'].filter(k => T.KINDS[k] && T.KINDS[k].tx);
const pack = (k, ds) => zlib.gzipSync(JSON.stringify({ r: ds.map(ROWS[T.KINDS[k].tx]) }));
const mkIdx = (F, to, sum) => ({ y: Object.fromEntries(Object.keys(F).map(y => [y, F[y].n])), yd: sum ? Object.fromEntries(Object.keys(F).map(y => [y, [0, md5(F[y].b)]])) : undefined, from: '20250101', to });
const say = (k, R, a, b, last) => T.rangeTables(k, R, { from: a, to: b, last, loadedFrom: '20250101' }).value;
(async () => {
  check('연도별 파일을 쓰는 종류 7가지', KINDS.length === 7, KINDS);
  for (const k of KINDS) for (const sum of [false, true]) {
    const tag = k + (sum ? ' 지문 있음' : ' 건수만'), F = (o) => Object.fromEntries(Object.entries(o).map(([y, ds]) => [y, { n: ds.length, b: pack(k, ds) }]));
    const A = F({ 2025: [20250601], 2026: [20260102] }), B = F({ 2025: [20250601], 2026: [20260102, 20261231], 2027: [20270102] }), C = F({ 2026: [20260102, 20261231] });
    const go = async (Old, New, o) => { const g = String(++seq), i1 = mkIdx(Old, '20261231', sum), i2 = mkIdx(New, '20270102', sum); LOG = [];
      W = (p, re) => { const y = /\/(\d{4})\.json\.gz$/.exec(p); if (y) return New[y[1]] ? New[y[1]].b : null; return new RegExp(`^tx/[a-z]+/${g}\\.json$`).test(p) ? (re ? (o && o.idx2 !== undefined ? o.idx2 : i2) : i1) : null; };
      return { R: await T.loadRows(k, g, { idx: i1, from: '20250101', to: '20270102' }), g, i1, i2 }; };
    /* 해가 늘어남 */
    let { R } = await go(A, B), v = say(k, R, '20270101', '20270102', '20270102');
    const has = R.filter(r => r.date === '20270102').length;
    check(tag + ' · 해가 늘면 새해 파일을 읽음', has === 1 && R.tx.years.includes('2027') && v.n === 1 && v.complete === true, [R.tx.years, v.n, v.complete]);
    check(tag + ' · 해가 늘면 지난해 정정도 들어옴', R.filter(r => r.date.startsWith('2026')).length === 2 && !R.stale, R.stale);
    /* 해가 줄어듦: 없어진 해를 못 받음으로 세거나 남기지 않음 */
    ({ R } = await go(B, C)); check(tag + ' · 해가 줄면 그 해 줄이 안 남음', R.length === 2 && R.tx.years.join() === '2026' && !R.miss, [R.length, R.tx.years, R.miss]);
    /* 색인을 새로 받지 못함: 완전하다고 하지 않음 */
    ({ R } = await go(A, B, { idx2: null })); v = say(k, R, '20260101', '20261231', '20261231');
    check(tag + ' · 색인을 다시 못 받으면 완전하다고 하지 않음', !!R.stale && v.complete === false && !T.coverage(R, '20260101', '20261231').zero, [R.stale, v.complete]);
    /* 새 색인도 파일과 안 맞음(또 바뀌는 중) */
    const bad2 = mkIdx(F({ 2025: [20250601], 2026: [20260102, 20261230, 20261231], 2027: [20270102] }), '20270102', sum);
    ({ R } = await go(A, B, { idx2: bad2 })); check(tag + ' · 새 색인과도 안 맞으면 그렇다고 밝힘', (R.stale || []).some(s => String(s.y) === '2026') && R.filter(r => r.date.startsWith('2027')).length === 1, R.stale);
    /* 같은 구를 두 곳에서 동시에 */
    { const g = String(++seq), i1 = mkIdx(A, '20261231', sum), i2 = mkIdx(B, '20270102', sum); W = (p, re) => { const y = /\/(\d{4})\.json\.gz$/.exec(p); return y ? (B[y[1]] || {}).b : re ? i2 : i1; };
      const P = await Promise.all([1, 2, 3].map(() => T.loadRows(k, g, { idx: i1, from: '20250101', to: '20270102' }))); check(tag + ' · 동시에 읽어도 모두 새 판', P.every(r => r.length === 4 && !r.stale), P.map(r => r.length)); }
  }
  /* 분양권·입주권 */
  const c = [{ id: 1, nm: '가단지', dong: '가동', first: '20250601', last: '20270102' }], r = (d, ty, x, amt) => [1, d, 84, 3, amt || 50000, ty, x || 0, 0, -1, 0, 'e'];
  const ix = (Y, built) => ({ built, from: '20250601', to: '20270102', c, years: Object.keys(Y).map(y => ({ y, n: Y[y].length, raw: Y[y].length })) });
  for (const viaGetJ of [false, true]) {
    const tag = '분양권' + (viaGetJ ? ' 비서 길' : ' 화면 길'), g = String(++seq); let Y = { 2026: [r('20260301', 'b')] }, built = '2027-01-01';
    W = p => { const m2 = /^silv\/\d{5}\/(index|\d{4})\.json$/.exec(p); return !m2 ? null : m2[1] === 'index' ? ix(Y, built) : Y[m2[1]] ? { rows: Y[m2[1]] } : null; };
    const get = viaGetJ ? { getJ: async p => { const v2 = W(p.replace(/$/, '.json')); if (!v2) throw Object.assign(Error('x'), { status: 404 }); return v2; } } : {}, go = () => T.loadRows('presale', g, Object.assign({ idx: ix(Y, built), from: '20260101', to: '20270102' }, get));
    check(tag + ' · 처음 1건', (await go()).length === 1);
    Y = { 2026: [r('20260301', 'b'), r('20260401', 'i')] }; built = '2027-01-02'; let R = await go();
    check(tag + ' · 새 색인 2건(입주권+분양권) → 2건', R.length === 2 && new Set(R.map(q => q.sub)).size === 2 && say('presale', R, '20260101', '20261231', '20270102').n === 2, R.length);
    Y = { 2026: [r('20260301', 'b', 0, 51000), r('20260401', 'i')] }; built = '2027-01-03'; R = await go(); check(tag + ' · 건수가 같은 금액 정정도 들어옴', R.some(q => q.amt === 51000) && !R.some(q => q.amt === 50000 && q.sub === '분양권'), R.map(q => q.amt));
    Y = { 2026: [r('20260301', 'b', 1, 51000), r('20260401', 'i')] }; built = '2027-01-04'; R = await go(); check(tag + ' · 해제되면 빠짐', R.length === 1 && R[0].sub === '입주권', R.length);
    Y = Object.assign({}, Y, { 2027: [r('20270102', 'b')] }); built = '2027-01-05'; R = await go(); check(tag + ' · 새해 파일이 들어옴', R.length === 2 && R.tx.years.includes('2027'), R.tx.years);
    /* 색인만 옛것 */
    const old = ix({ 2026: [r('20260401', 'i')] }, '2027-01-04'); Y = { 2026: [r('20260401', 'i'), r('20261230', 'b')], 2027: [r('20270102', 'b')] }; built = '2027-01-06';
    R = await T.loadRows('presale', String(++seq), Object.assign({ idx: old, from: '20260101', to: '20270102' }, get)); check(tag + ' · 옛 색인 + 새 파일 → 새 색인으로 연도부터 다시', R.length === 3 && !R.stale, [R.length, R.stale, R.tx && R.tx.years]);
  }
  /* 새 색인이 '그 해 거래 없음'이라고 하면 옛 공개 파일에서 되살리지 않음(ChatGPT 2차 반례: 6종류) · 색인이 덮지 않는 해와 못 받은 해만 옛 파일로 */
  const LEG = { house: d => ({ to: '202612', ta: [[d, '가동', '단독', '1*', 100, 200, '2000', 50000, 0]], rt: [] }), hrent: d => ({ to: '202612', rr: [[d, '가동', '단독', 100, 10000, 50, '', '']] }), comm: d => ({ to: '202612', tr: { c: [[d, '가동', '1*', '제2종근린', '상업', 50, 20, 1, 30000, 0, '2000']], g: [] } }), bldg: d => ({ to: '202612', tr: { c: [], g: [[d, '가동', '1*', '제2종근린', '상업', 200, 100, '', 90000, 0, '2000']] } }), villa: d => ({ to: '202612', ta: { '가동|1-1|가빌라': [[d, 50, 2, 20000, 0]] } }), presale: d => ({ to: '202612', rt: [[d, '가동', '가단지', '1-1', 84, 3, 50000, '분', '']] }) };
  for (const k of ['house', 'hrent', 'comm', 'bldg', 'villa', 'land', 'indu', 'presale']) { const silv = k === 'presale', fix = LEG[k], tx = T.KINDS[k].tx;
    for (const [nm, newIdx, D, want] of [
      ['색인이 덮는 해에 없음', { 2026: 1 }, 20250701, 'zero'], ['색인을 다시 못 받음', null, 20250701, 'unsure'], ['색인 시작 전 거래', { 2026: 1 }, 20230701, 'old']]) {
      const g = String(++seq), from = `${String(D).slice(0, 4)}0101`, to = `${String(D).slice(0, 4)}1231`, year0 = String(D).slice(0, 4);
      const I = Y => silv ? { built: '2027-01-02', from: '20240101', to: '20261231', c: [Object.assign({}, c[0], { first: '20240101' })], years: Object.keys(Y).map(y => ({ y, n: Y[y], raw: Y[y] })) } : { y: Y, from: '20240101', to: '20261231', pub: 2024 };
      const i1 = I(want === 'old' ? { 2026: 1 } : { 2025: 1, 2026: 1 });
      W = (p, re) => { if (new RegExp(silv ? `^silv/${g}/index` : `^tx/[a-z]+/${g}\\.json$`).test(p)) return re && newIdx ? I(newIdx) : null; return null; };
      const R = await T.loadRows(k, g, { idx: i1, from, to, d1: fix ? fix(D) : {}, d2: k === 'villa' ? { b: [] } : undefined }), v2 = say(k, R, from, to, '20261231'), cv = T.coverage(R, from, to);
      const had = fix ? T.filter(T.rowsOf ? T.rowsOf(k, fix(D), { b: [] }, g) || [] : [], {}).length : 0; if (fix && want === 'zero') check(`${k} 옛 파일 예시가 실제로 읽힘`, had === 1, had);
      if (want === 'zero') check(`${k} · ${nm}: 옛 거래를 되살리지 않고 0건`, R.length === 0 && v2.n === 0 && !R.miss && cv.zero === true, [R.length, v2.n, v2.complete, R.miss, cv]);
      if (want === 'unsure') check(`${k} · ${nm}: 완전하다고 하지 않음`, v2.complete !== true && !cv.zero && !!R.miss, [R.length, v2.complete, R.miss]);
      if (want === 'old' && fix && !silv) check(`${k} · ${nm}: 옛 파일 것을 그대로 보여 줌`, R.length === 1, [R.length, R.miss]);
    } }
  /* 분양권: 같은 날·같은 건수 정정, 해제, 단지 이름, 다시 받기가 옛 파일이거나 실패, 건수 뜻 */
  { const one = (amt, x) => [[1, '20261231', 84, 3, amt, 'b', x || 0, 0, -1, 0, 'e']], IX = (o) => Object.assign({ built: '2027-01-02', from: '20260101', to: '20261231', c: [{ id: 1, nm: '가단지', dong: '가동', n: 1, nx: 0, first: '20260101', last: '20261231' }], years: [{ y: '2026', n: 1, raw: 1, bad: 0 }] }, o || {});
    const sum = o => md5(Buffer.from(JSON.stringify(o))), yr = (rows, n, raw) => [{ y: '2026', n: n == null ? rows.length : n, raw: raw == null ? rows.length : raw, bad: 0, md5: sum({ rows }) }];
    const step = async (g, i, file, reload) => { W = (p, re) => { const m2 = /\/(index|\d{4})\.json$/.exec(p); if (m2[1] === 'index') return i; const v2 = re && reload !== undefined ? reload : file; return v2 ? { rows: v2 } : null; }; const R = await T.loadRows('presale', g, { idx: i, from: '20260101', to: '20261231' }); return { R, v: say('presale', R, '20260101', '20261231', '20261231') }; };
    let g = String(++seq), q; await step(g, IX({ years: yr(one(50000)) }), one(50000)); q = await step(g, IX({ years: yr(one(51000)) }), one(51000)); check('분양권 지문: 같은 날 금액 정정', q.R[0].amt === 51000 && q.v.complete === true, q.R);
    q = await step(g, IX({ years: yr(one(52000)) }), one(51000)); check('분양권 지문: 파일이 아직 옛것이면 완전하다고 하지 않음', q.v.complete === false && !!q.R.stale, q.v.complete); q = await step(g, IX({ years: yr(one(52000)) }), one(52000)); check('분양권 지문: 다음에 물으면 새 값', q.R[0].amt === 52000 && !q.R.stale, q.R);
    g = String(++seq); await step(g, IX(), one(50000)); q = await step(g, IX({ c: [{ id: 1, nm: '가단지', dong: '가동', n: 0, nx: 1, first: '20260101', last: '20261231' }] }), one(50000, 1)); check('분양권: 같은 날 해제되면 0건', q.R.length === 0 && !q.R.stale, q.R);
    g = String(++seq); await step(g, IX(), one(50000)); q = await step(g, IX({ c: [{ id: 1, nm: '정정단지', dong: '가동', n: 1, nx: 0, first: '20260101', last: '20261231' }] }), one(50000)); check('분양권: 단지 이름 정정', q.R[0].name === '정정단지', q.R);
    for (const [nm, rel] of [['옛 파일', undefined], ['실패', null]]) { g = String(++seq); await step(g, IX(), one(50000)); q = await step(g, IX({ built: '2027-01-03' }), one(50000), rel); check(`분양권 지문 없음: 새 날짜인데 다시 받기가 ${nm}이면 완전하다고 하지 않음`, q.v.complete === false && !!q.R.stale, q.v.complete); q = await step(g, IX({ built: '2027-01-03' }), one(51000)); check(`분양권 지문 없음: ${nm} 뒤 회복되면 새 값`, q.R[0].amt === 51000 && !q.R.stale, q.R); }
    g = String(++seq); q = await step(g, IX({ years: [{ y: '2026', n: 1, raw: 2, bad: 1 }] }), one(50000).concat(one(60000))); check('분양권: 원자료 수(raw)와 같다고 맞는 파일로 치지 않음', !!q.R.stale && q.v.complete === false, q.R.stale);
    g = String(++seq); q = await step(g, IX({ years: [{ y: '2026', n: 2, raw: 2, bad: 0 }] }), one(1, 1).concat(one(50000), one(60000))); check('분양권: 해제 뺀 수가 우연히 같아도 맞는 파일로 치지 않음', !!q.R.stale, q.R.stale);
    g = String(++seq); q = await step(g, IX({ c: [{ id: 1, nm: '가단지', dong: '가동', n: 1, nx: 1, first: '20260101', last: '20261231' }], years: [{ y: '2026', n: 2, raw: 2, bad: 0 }] }), one(1, 1).concat(one(50000))); check('분양권: 2줄 중 해제 1건 → 1건·완전', q.R.length === 1 && q.v.complete === true, q.R.stale);
  }
  /* 3차 반례: 첫 거래일이 뒤로 움직임 · 그 해 원자료가 모두 빈 값 · 길이가 같은 단지 이름 정정 · 10분 뒤 일반 받기는 옛것, 새로 받기는 새것 */
  { const nm = (n2, a) => [{ id: 1, nm: n2, dong: '가동', n: 1, nx: 0, first: a || '20260101', last: '20261231' }];
    for (const [t2, ys] of [['색인에서 그 해가 빠짐', [{ y: '2026', n: 1, raw: 1, bad: 0 }]], ['그 해 원자료가 모두 빈 값', [{ y: '2025', n: 0, raw: 1, bad: 1 }, { y: '2026', n: 1, raw: 1, bad: 0 }]]]) { const g = String(++seq), i1 = { built: '2027-01-02', from: '20250701', to: '20261231', c: nm('가단지', '20250701'), years: [{ y: '2025', n: 1, raw: 1, bad: 0 }, { y: '2026', n: 1, raw: 1, bad: 0 }] }, i2 = { built: '2027-01-02', from: '20261231', to: '20261231', c: nm('가단지', '20261231'), years: ys };
      W = (p, re) => (/index\.json$/.test(p) ? (re ? i2 : i1) : null); const R = await T.loadRows('presale', g, { idx: i1, from: '20250101', to: '20251231', d1: LEG.presale(20250701) }), v2 = say('presale', R, '20250101', '20251231', '20261231');
      check('분양권 첫 거래일이 움직임 · ' + t2 + ': 옛 거래를 완전하다고 하지 않음', !(v2.n > 0 && v2.complete) && !(ys.length === 2 && v2.complete), [R.length, v2.n, v2.complete, R.miss]); }
    for (const sum of [false, true]) { const g = String(++seq), rows = [[1, '20260101', 84, 3, 50000, 'b', 0, 0, -1, 0, 'e'], [1, '20261231', 84, 3, 50000, 'b', 0, 0, -1, 0, 'e']], mk = n2 => ({ built: '2027-01-02', from: '20260101', to: '20261231', c: nm(n2), years: [Object.assign({ y: '2026', n: 2, raw: 2, bad: 0 }, sum ? { md5: md5(Buffer.from(JSON.stringify({ rows }))) } : {})] });
      let I = mk('Aa단지'); W = p => (/index\.json$/.test(p) ? I : { rows }); const go = () => T.loadRows('presale', g, { idx: I, from: '20260101', to: '20261231' }); await go(); I = mk('BB단지'); const R = await go(); check(`분양권: 길이가 같은 이름 정정${sum ? '(지문 있음)' : ''}`, R.length === 2 && R.every(q => q.name === 'BB단지'), R.map(q => q.name)); }
    { const g = String(++seq), I = { built: '2027-01-02', from: '20260101', to: '20261231', c: nm('가단지'), years: [{ y: '2026', n: 1, raw: 1, bad: 0 }] }, r1 = a => ({ rows: [[1, '20261231', 84, 3, a, 'b', 0, 0, -1, 0, 'e']] }), go = () => T.loadRows('presale', g, { idx: I, from: '20260101', to: '20261231' }); W = p => (/index/.test(p) ? I : r1(50000)); await go(); W = (p, re) => (/index/.test(p) ? I : r1(re ? 51000 : 50000)); const now = Date.now; Date.now = () => now() + 601000; const R = await go(); Date.now = now; check('분양권: 10분 뒤에는 캐시를 건너뛰고 확인', R[0].amt === 51000, R.map(q => q.amt)); }
  }
  /* 4차 반례: 세 판 A→B(금액 정정)→C(해제). B 를 외운 뒤 C 색인으로 물을 때, 처음 받은 것·새로 받은 것이 각각 무엇이든 해제된 거래를 완전한 자료로 되살리지 않음 */
  { const rw = (a, x2) => [[1, '20261215', 84, 3, a, 'b', x2, 0, -1, 0, 'e'], [1, '20261205', 84, 3, 40000, 'i', 0, 0, -1, 0, '']], V3 = { A: rw(50000, 0), B: rw(51000, 0), C: rw(51000, 1) }, IXv = (k, sum) => ({ built: '2027-01-02', from: '20261205', to: '20261215', c: [{ id: 1, nm: '가단지', dong: '가동', n: k === 'C' ? 1 : 2, nx: k === 'C' ? 1 : 0, first: '20261205', last: '20261215', v: k === 'A' ? 1 : 2 }], years: [Object.assign({ y: '2026', n: 2, raw: 2, bad: 0 }, sum ? { md5: md5(Buffer.from(JSON.stringify({ rows: V3[k] }))) } : {})] });
    for (const sum of [false, true]) for (const a1 of ['A', 'B', 'C']) for (const a2 of ['A', 'B', 'C', '']) { const g = String(++seq); let st = ['B', 'B', 'B']; W = (p, re) => (/index/.test(p) ? IXv(st[0], sum) : (re ? st[2] : st[1]) ? { rows: V3[re ? st[2] : st[1]] } : null);
      await T.loadRows('presale', g, { idx: IXv('B', sum), from: '20260101', to: '20261231' }); st = ['C', a1, a2]; const R = await T.loadRows('presale', g, { idx: IXv('C', sum), from: '20260101', to: '20261231' }), v2 = say('presale', R, '20260101', '20261231', '20261231'), right = R.length === 1 && R[0].sub === '입주권';
      check(`분양권 세 판 · 처음 ${a1} · 새로 ${a2 || '실패'}${sum ? ' · 지문' : ''}: 틀린 값을 완전하다고 하지 않음`, right || v2.complete !== true, [R.map(q => q.amt), v2.complete]); if (a1 === 'C' && a2 === 'C') check('분양권 세 판 · 둘 다 새것이면 완전', right && v2.complete === true, [R.length, v2.complete]); } }
  /* 지문 없는 색인: 건수가 같아도 끝 날이 바뀌면 다시 받음 */
  for (const k of KINDS) { const g = String(++seq), go = async (d, to) => { const b = pack(k, [d]), i = { y: { 2026: 1 }, from: '20260101', to }; W = p => /\.gz$/.test(p) ? b : i; return T.loadRows(k, g, { idx: i, from: '20260101', to: '20261231' }); }; await go(20261230, '20261230'); const R = await go(20261231, '20261231'); check(k + ' 지문 없음: 끝 날이 바뀌면 새 거래', R.length === 1 && R[0].date === '20261231', R.map(r2 => r2.date)); }
  /* 해를 넘는 기간 열쇠를 다시 읽어도 그대로(비서가 만든 열쇠를 도구가 한 번 더 읽음) */
  for (const q of ['2025년 11월부터 2026년 2월까지 상가 거래', '작년 11월부터 올해 2월까지 토지 거래', '재작년 3월~작년 5월 공장 거래', '작년 상반기', '2026년 3월', '지난 분기', '최근 3개월', '올해 3월~5월', '작년']) { const k1 = NR.periodKey(q, '2027-01-02'), k2 = NR.periodKey(k1, '2027-01-02');
    check(`기간 열쇠 다시 읽기: ${q}`, !!k1 && k1 === k2 && NR.absKey(k1, '20270102') === NR.absKey(k2, '20270102'), [k1, k2]); }
  check('해를 넘는 기간이 그 날짜로', NR.absKey(NR.periodKey('y2025-m11|y2026-m02', '20270102'), '20270102') === 'r20251101-20260228', NR.absKey('y2025-m11|y2026-m02', '20270102'));
  console.log(`index-turn(색인이 바뀌는 순간): ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
})();
