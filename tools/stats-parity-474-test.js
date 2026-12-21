/* node tools/stats-parity-474-test.js
   #474 합성 공개 형식 자료. 통계의 입력·결과 함수 ↔ 비서 trade_volume 인자 검사·실행.
   같은 시군구 조건을 각각 전달한다. 브라우저, 자연어 해석, 모델 답변 시험은 별도.
   선택: STATS_FIXTURES=/local/path STATS_CODES=11680,26350 STATS_YM=202612
   로컬 data/ 공개 파일이 있을 때만 추가 대조한다. 네트워크 사용 없음. */
'use strict';
const { test, after } = require('node:test');
const A = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const S = require('../assets/stats-page.js');
const V = require('../assets/volume-core.js');
const T = require('../assets/assistant-tools.js');
const kinds = S.TYPES.map(([k]) => k), periods = [1, 3, 6, 12];
const districts = [{ c: '11680', n: '강남구' }, { c: '26350', n: '해운대구' }];
const to = '202611', ok = '202610';
const ym = Array.from({ length: 36 }, (_, i) =>
  new Date(Date.UTC(2023, 11 + i)).toISOString().slice(0, 7).replace('-', ''));
const files = {}, expected = {};
const sido = districts.map((g, i) => ({ n: i ? '부산광역시' : '서울특별시', g: [g] }));
files['land/index'] = { to, sido };
files['villa/index'] = { sido };
files.index = { dataTo: to, months: ym, sgg: {} };
for (const k of ['comm', 'offi']) files[k + '/index'] = { sgg: {} };
for (const k of ['house', 'presale']) files[k + '/index'] = { to, ok, g: {} };

// 36개월 원본을 먼저 만든 뒤 유형별 파일로 변환. 마지막 잠정월은 큰 값으로 구분.
districts.forEach(({ c, n }, district) => {
  const series = seed => ym.map((_, i) => seed + district * 16 + (i === 35 ? 80 : i % 7));
  const rowDates = a => a.flatMap((count, i) => Array.from({ length: count }, () => [Number(ym[i] + '03')]));
  const m = expected[c] = {
    apt: series(2), villa: series(3), house: series(4), house_rent: series(5),
    off: series(6), shop: series(7), building: series(8), factory: series(9),
    land: series(10), bunyang: series(11), ipju: series(12)
  };
  m.presale = m.bunyang.map((v, i) => v + m.ipju[i]);
  files.index.sgg[c] = { ca: m.apt, cd: ym.map(() => 1), c: m.apt.map(v => v - 1) };
  files['villa/h/' + c] = { to, ta: { a: rowDates(m.villa) } };
  files['house/' + c] = { to, ok, nm: n, t: { n: m.house }, r: { n: m.house_rent } };
  files['presale/' + c] = { to, ok, nm: n, s: { b: m.bunyang, i: m.ipju } };
  files['offi/index'].sgg[c] = { n: 1 };
  files['offi/' + c] = { to, hm: ym[0], units: [{ tc: [0, ...m.off] }] };
  files['comm/index'].sgg[c] = { n: 1 };
  const tr = rowDates(m.factory);
  files['comm/' + c] = { to, hm: ym[0], n: { c: [0, ...m.shop], g: [0, ...m.building] },
    ind: { tr: { c: tr }, n: { c: [0, tr.length] } } };
  files['land/' + c] = { to, c, n, s: { n: m.land } };
});
const originalFetch = global.fetch;
let requests = 0;
global.fetch = async () => { requests++; throw new Error('외부 요청 금지'); };
after(() => { global.fetch = originalFetch; A.equal(requests, 0); });
const read = key => files[key] || null;
function reset(reader) {
  V.setFetch(async url => reader(url.split('/data/').pop().replace(/\.json$/, '')));
}
function tool(args) { return T.run({ tool: 'trade_volume', args }, { VOL: V }); }
async function pair(kind, code, months, reader = read) {
  const request = S.queryInput(kind, code, String(months));
  A.deepEqual(request, { kind, code, months });
  reset(reader);
  const result = await V.query(request);
  const view = S.viewResult(result, request);
  reset(reader); // 같은 캐시의 성공 응답을 재사용하지 않는다.
  const ai = await tool({ kind, code, months });
  const label = [code, kind, months].join('/');
  A.equal(ai.ok, result.ok, label);
  A.equal(ai.why, result.why, label);
  if (!ai.ok) {
    A.equal(view, null, label);
    A.equal(ai.value?.now, undefined, label);
    A.match(S.message(result), ai.why === 'partial' ? /일부/ : /0건이라는 뜻은 아니/);
    return { ai, view };
  }
  A.ok(view, label);
  const v = ai.value;
  for (const k of ['kind', 'kindKo', 'area', 'code', 'months', 'from', 'to', 'now', 'yago', 'pct'])
    A.equal(view[k], v[k], label + ' ' + k);
  A.equal(view.asOf, ai.asOf);
  A.deepEqual(view.notes, ai.assume);
  A.deepEqual(result.src, ai.src);
  A.deepEqual(result.basis, ai.basis);
  A.deepEqual(view.points.map(p => [p.ym, p.n, p.partial]), v.monthly.map(([m, n]) => [m, n, m > v.to]));
  return { ai, view };
}

V.setToday('202612');
test('화면·비서·공용 모듈에서 지원하는 12가지 거래량 유형', () => {
  A.equal(kinds.length, 12);
  for (const list of [Object.keys(V.KINDS), T.TOOLS.trade_volume.args.kind.opts, Object.keys(expected['11680'])])
    A.deepEqual([...kinds].sort(), [...list].sort());
});
for (const { c, n } of districts) for (const kind of kinds) for (const months of periods) {
  test('합성 ' + [c, kind, months].join('/'), async () => {
    const { view, ai } = await pair(kind, c, months);
    A.ok(view, ai.why);
    const data = expected[c][kind];
    const sum = end => data.slice(end - months, end).reduce((x, y) => x + y, 0);
    const now = sum(35), prior = sum(23);
    A.deepEqual([view.area, view.from, view.to, view.now, view.yago, view.pct],
      [n, ym[35 - months], ok, now, prior, Math.round((now - prior) / prior * 100)]);
    A.deepEqual(view.points, ym.slice(-12).map((m, i) => ({ ym: m, n: data[24 + i], partial: m === to })));
    if (kind === 'apt') {
      A.equal(ai.value.nDir, months);
      A.equal(ai.value.direct, true);
      A.ok(view.notes.some(s => s.includes('직거래 ' + months + '건')));
    }
  });
}
test('누락·미등록 지역 12종 각각 보류. 수신 실패를 거래 0건으로 집계하지 않음', async () => {
  for (const k of kinds) {
    A.equal((await pair(k, '11680', 3, () => null)).ai.why, 'nodata');
    A.equal((await pair(k, '99999', 3)).ai.why, 'noregion');
  }
});
test('토지 자료 끝 달 불일치는 일부 수신, 단독 주택 결측은 자료 없음, 0건은 정상', async () => {
  const patch = (name, value) => key => key === name ? value : read(key);
  const land = 'land/11680', house = 'house/11680';
  A.equal((await pair('land', '11680', 3, patch(land, { ...read(land), to: ok }))).ai.why, 'partial');
  for (const v of [null, 0]) {
    const a = ym.map(() => 0); a[34] = v;
    const r = await pair('house', '11680', 1, patch(house, { ...read(house), t: { n: a } }));
    if (v === null) A.equal(r.ai.why, 'nodata');
    else A.deepEqual([r.view.now, r.view.yago, r.view.pct], [0, 0, null]);
  }
});
test('미지원 유형·잘못된 코드·13개월은 화면 입력과 비서 인자 검사에서 모두 거절', async () => {
  for (const [kind, code, months] of [['unknown', '11680', 3], ['apt', 'bad', 3], ['land', '11680', 13]]) {
    A.equal(S.queryInput(kind, code, months), null);
    A.equal((await tool({ kind, code, months })).why, 'args');
  }
});
test('지원 범위 차이 기록. 화면에 없는 2개월을 비서는 지원, 지역 없는 토지는 되물음', async () => {
  reset(read);
  A.equal(S.queryInput('land', '11680', 2), null);
  const two = await tool({ kind: 'land', code: '11680', months: 2 });
  A.equal(two.value.months, 2);
  A.equal(two.value.now, expected['11680'].land[33] + expected['11680'].land[34]);
  A.equal(S.queryInput('land', '', 3), null);
  const missing = await tool({ kind: 'land', months: 3 });
  A.equal(missing.why, 'need');
  A.deepEqual(missing.need, ['region']);
});
if (process.env.STATS_FIXTURES) {
  const dir = path.join(process.env.STATS_FIXTURES, 'data');
  const local = k => {
    const file = path.join(dir, k + '.json');
    return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
  };
  for (const c of (process.env.STATS_CODES || '11680').split(',')) {
    test('공개 파일 ' + c + ' 12종 × 4기간 모두 조회 및 일치', async () => {
      V.setToday(process.env.STATS_YM || '202612');
      for (const k of kinds) for (const n of periods) {
        const { ai, view } = await pair(k, c, n, local);
        A.ok(view, [c, k, n, ai.why].join('/'));
      }
    });
  }
}

// 저장소에 이미 있는 공개 출력 표본. 시점과 지역이 고정된 파일이라 최신 운영 조회와 구분한다.
const group = require('./fixtures/volume.json');
const land = require('./fixtures/land-volume.json');
function sourceFor(kind) {
  return key => {
    const [bucket, id] = key.split('/');
    if (bucket === 'house' || bucket === 'presale') return group[bucket][id] || null;
    if (kind === 'land') return land[id] || null;
    if (bucket === 'price') return null; // 구형 표본의 아파트는 중개 거래 칸(c)만 제공한다.
    return require('./fixtures/volume-358/' + key.replaceAll('/', '-') + '.json');
  };
}
// 공용 계산 함수와 독립적으로 원본 월별 수를 전개한다. 표본의 2024.11~2026.10 구간만 사용.
function rawSeries(kind, c, load) {
  const months = ym.slice(11, 35);
  const tail = series => series.slice(-25, -1);
  if (kind === 'apt') return tail(load('index').sgg[c].c);
  if (kind === 'land') return tail(load('land/' + c).s.n);
  if (kind === 'house' || kind === 'house_rent') return tail(load('house/' + c)[kind === 'house' ? 't' : 'r'].n);
  if (['presale', 'bunyang', 'ipju'].includes(kind)) {
    const { b, i } = load('presale/' + c).s;
    return tail(kind === 'bunyang' ? b : kind === 'ipju' ? i : b.map((x, j) => x + i[j]));
  }
  const doc = load((kind === 'villa' ? 'villa/h/' : kind === 'off' ? 'offi/' : 'comm/') + c);
  if (kind === 'villa' || kind === 'factory') {
    const rows = Object.values(kind === 'villa' ? doc.ta : doc.ind.tr).flat();
    return months.map(m => rows.filter(r => String(r[0]).startsWith(m)).length);
  }
  const packed = kind === 'off' ? doc.units.map(u => u.tc).filter(Array.isArray) : [doc.n[kind === 'shop' ? 'c' : 'g']];
  const index = m => Number(m.slice(0, 4)) * 12 + Number(m.slice(-2));
  return months.map(m => packed.reduce((sum, a) => {
    const offset = index(m) - index(doc.hm) - a[0];
    return sum + (offset < 0 ? 0 : a[offset + 1] || 0);
  }, 0));
}
for (const kind of kinds) {
  const code = ['house', 'house_rent', 'presale', 'bunyang', 'ipju'].includes(kind) ? '11680' : '36110';
  const region = code === '11680' ? '강남구' : '세종시';
  const reader = sourceFor(kind);
  for (const months of periods) test('저장소 공개 표본 ' + [region, kind, months].join('/'), async () => {
    V.setToday('202612');
    const { view, ai } = await pair(kind, code, months, reader);
    A.ok(view, ai.why);
    const rows = rawSeries(kind, code, reader);
    A.equal(rows.length, 24);
    A.ok(rows.every(Number.isSafeInteger));
    const sum = end => rows.slice(end - months, end).reduce((s, n) => s + n, 0);
    const now = sum(24), prior = sum(12);
    A.deepEqual([view.area, view.from, view.to, view.now, view.yago, view.pct],
      [region, ym[35 - months], ok, now, prior, prior ? Math.round((now - prior) / prior * 100) : null]);
    A.deepEqual(view.points.filter(p => !p.partial).map(p => p.n), rows.slice(-11));
    if (kind === 'apt') {
      A.match(view.kindKo, /직거래 제외/);
      A.equal(ai.value.direct, false);
      A.equal(ai.value.nDir, null);
    }
  });
}

// 공개 파일을 복사해 한 달만 의도적으로 훼손한다. 실제 공개 자료의 오류를 의미하지 않는다.
// 화면과 도구 중 어느 쪽이라도 잘못된 건수를 채택하면 실패한다.
{
  for (const invalid of [null, -1, 2.5, 'bad', '', true, Number.MAX_SAFE_INTEGER + 1]) test('오염된 계약 건수 보류 ' + JSON.stringify(invalid), async () => {
    const request = S.queryInput('land', '36110', 1);
    const readLand = sourceFor('land');
    const broken = key => {
      const source = readLand(key);
      if (key !== 'land/36110') return source;
      const n = source.s.n.slice();
      n[n.length - 2] = invalid;
      return { ...source, s: { ...source.s, n } };
    };
    reset(broken);
    const view = S.viewResult(await V.query(request), request);
    reset(broken);
    const ai = await tool(request);
    A.deepEqual({ page: view?.now ?? null, assistant: ai.value?.now ?? null, accepted: ai.ok },
      { page: null, assistant: null, accepted: false });
  });
}
