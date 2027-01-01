/* 달력 말('작년·올해·이번 달·지난 분기·작년 상반기·지난주')은 자료 끝 달이 아니라 오늘(한국 시간) 기준 — 가짜 시계로 해·달이 바뀌는 때를 모두 돌려 봄.
   2027.01.01 에 '작년 순위'가 2025년으로 나가던 것(자료 끝이 아직 지난해 12월). 컴퓨터 시간대가 한국·UTC·미국이어도 같아야 함 — node tools/calendar-words-test.js
   ROOT=다른 작업 폴더 로 고치기 전 코드를 돌려 볼 수 있음 */
const fs = require('fs'), path = require('path'), cp = require('child_process'), ROOT = process.env.ROOT || path.join(__dirname, '..'), A = p => require(path.join(ROOT, 'assets', p));
if (!process.env.CALW_TZ) {   // 시간대마다 새 프로세스로(프로세스 안에서 TZ 를 바꾸면 일부만 바뀜)
  let bad = 0; for (const TZ of ['Asia/Seoul', 'UTC', 'America/Los_Angeles']) { const r = cp.spawnSync(process.execPath, [__filename], { env: Object.assign({}, process.env, { TZ, CALW_TZ: TZ }), encoding: 'utf8' }); process.stdout.write(r.stdout + r.stderr); if (r.status !== 0) bad++; }
  console.log(`calendar-words: 시간대 3곳 중 실패 ${bad}곳`); process.exit(bad ? 1 : 0);
}
let ok = 0, bad = 0; const check = (n, c, d) => { if (c) ok++; else { bad++; if (bad <= 10) console.log('  실패 ' + n, d !== undefined ? JSON.stringify(d).slice(0, 300) : ''); } };
const RD = Date; let NOW = 0; class FD extends RD { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } } const at = kst => { NOW = RD.parse(kst + ':00+09:00'); global.Date = FD; };
/* 시각(한국) → 말마다 기대하는 기간(손으로 적은 답 — 코드와 따로) */
const Y = (y, a, b) => { const e = [31, y % 4 ? 28 : 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]; return [`${y}${String(a).padStart(2, '0')}01`, `${y}${String(b).padStart(2, '0')}${e[b - 1]}`]; };
const W = ['작년', '재작년', '올해', '이번 달', '지난달', '작년 상반기', '작년 하반기', '작년 4분기', '이번 분기', '지난 분기', '상반기', '하반기', '지난 반기', '작년 3월', '이번 주', '지난주', '1년 전 거래'];
const T = {
  '2026-12-31T23:59': [Y(2025, 1, 12), Y(2024, 1, 12), Y(2026, 1, 12), Y(2026, 12, 12), Y(2026, 11, 11), Y(2025, 1, 6), Y(2025, 7, 12), Y(2025, 10, 12), Y(2026, 10, 12), Y(2026, 7, 9), Y(2026, 1, 6), Y(2026, 7, 12), Y(2026, 1, 6), Y(2025, 3, 3), ['20261228', '20270103'], ['20261221', '20261227'], Y(2025, 12, 12)],
  '2027-01-01T00:00': [Y(2026, 1, 12), Y(2025, 1, 12), Y(2027, 1, 12), Y(2027, 1, 1), Y(2026, 12, 12), Y(2026, 1, 6), Y(2026, 7, 12), Y(2026, 10, 12), Y(2027, 1, 3), Y(2026, 10, 12), Y(2027, 1, 6), Y(2026, 7, 12), Y(2026, 7, 12), Y(2026, 3, 3), ['20261228', '20270103'], ['20261221', '20261227'], Y(2026, 1, 1)],
  '2027-02-28T23:59': [Y(2026, 1, 12), Y(2025, 1, 12), Y(2027, 1, 12), Y(2027, 2, 2), Y(2027, 1, 1), Y(2026, 1, 6), Y(2026, 7, 12), Y(2026, 10, 12), Y(2027, 1, 3), Y(2026, 10, 12), Y(2027, 1, 6), Y(2026, 7, 12), Y(2026, 7, 12), Y(2026, 3, 3), ['20270222', '20270228'], ['20270215', '20270221'], Y(2026, 2, 2)],
  '2027-03-01T00:00': [Y(2026, 1, 12), Y(2025, 1, 12), Y(2027, 1, 12), Y(2027, 3, 3), Y(2027, 2, 2), Y(2026, 1, 6), Y(2026, 7, 12), Y(2026, 10, 12), Y(2027, 1, 3), Y(2026, 10, 12), Y(2027, 1, 6), Y(2026, 7, 12), Y(2026, 7, 12), Y(2026, 3, 3), ['20270301', '20270307'], ['20270222', '20270228'], Y(2026, 3, 3)],
  '2027-07-01T00:00': [Y(2026, 1, 12), Y(2025, 1, 12), Y(2027, 1, 12), Y(2027, 7, 7), Y(2027, 6, 6), Y(2026, 1, 6), Y(2026, 7, 12), Y(2026, 10, 12), Y(2027, 7, 9), Y(2027, 4, 6), Y(2027, 1, 6), Y(2027, 7, 12), Y(2027, 1, 6), Y(2026, 3, 3), ['20270628', '20270704'], ['20270621', '20270627'], Y(2026, 7, 7)],
  '2028-02-29T00:00': [Y(2027, 1, 12), Y(2026, 1, 12), Y(2028, 1, 12), Y(2028, 2, 2), Y(2028, 1, 1), Y(2027, 1, 6), Y(2027, 7, 12), Y(2027, 10, 12), Y(2028, 1, 3), Y(2027, 10, 12), Y(2028, 1, 6), Y(2027, 7, 12), Y(2027, 7, 12), Y(2027, 3, 3), ['20280228', '20280305'], ['20280221', '20280227'], Y(2027, 2, 2)]
};
/* 같은 답이어야 하는 시각: 한국 0~9시(UTC 는 아직 전날)·하루 끝·이튿날 */
const SAME = { '2027-01-01T08:59': ['2027-01-01T00:00'], '2027-01-01T09:00': ['2027-01-01T00:00'], '2027-01-02T00:00': ['2027-01-01T00:00'], '2027-02-28T00:00': ['2027-02-28T23:59'], '2027-03-01T08:59': ['2027-03-01T00:00'], '2027-07-01T08:59': ['2027-07-01T00:00'], '2028-02-29T23:59': ['2028-02-29T00:00'],
  '2027-06-30T23:59': ['2027-07-01T00:00', { 3: Y(2027, 6, 6), 4: Y(2027, 5, 5), 8: Y(2027, 4, 6), 9: Y(2027, 1, 3), 11: Y(2026, 7, 12), 12: Y(2026, 7, 12), 16: Y(2026, 6, 6) }], '2028-02-28T23:59': ['2028-02-29T00:00'], '2028-03-01T00:00': ['2028-02-29T00:00', { 3: Y(2028, 3, 3), 4: Y(2028, 2, 2), 16: Y(2027, 3, 3) }], '2026-12-31T00:00': ['2026-12-31T23:59'] };
Object.keys(SAME).forEach(k => { const [b, d] = SAME[k]; T[k] = T[b].map((x, i) => (d && d[i]) || x); });
const TL = A('trade-list.js'), NR = A('asst-nonres.js'), AT = A('assistant-tools.js'), M = A('mine-core.js'), IX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'owner-seq', 'index.json'), 'utf8'));
const kst = () => new RD(NOW + 9 * 3600e3).toISOString().slice(0, 10), key = d => String(d).replace(/-/g, '');
/* 원자료: 다달이 3·9·15·21·27일 거래, 끝은 어제 — 한국 날짜로 만든 자료 */
const rowsOf = y => { const R = [], end = key(new RD(NOW + 9 * 3600e3 - 864e5).toISOString().slice(0, 10)); for (let m = 1; m <= 12; m++) for (const d of [3, 9, 15, 21, 27]) { const x = `${y}${String(m).padStart(2, '0')}${String(d).padStart(2, '0')}`; if (x <= end) R.push([+x, '가동', '', '업무', '', 80, 120, 1, 30000 + m * 100 + d, 0, 2001]); } return { R, end }; };
function env() { const ys = ['2023', '2024', '2025', '2026', '2027', '2028'], end = rowsOf(2023).end, to6 = end.slice(0, 6), yy = {}; ys.forEach(y => { const n = rowsOf(y).R.length; if (n) yy[y] = n; });
  const bin = async p => { const m = /tx\/[a-z]+\/\d{5}\/(\d{4})/.exec(p); return m ? Buffer.from(JSON.stringify({ r: rowsOf(m[1]).R })) : null; };
  global.fetch = async u => { const b = await bin(String(u)); return { ok: !!b, arrayBuffer: async () => b, json: async () => null }; };
  return { end, E: { ix: IX, M, loadAux: async p => (/^tx\//.test(p) ? { y: yy, pub: '2011', from: '20230103', to: end, miss: [] } : null), getBin: bin, loadNR: async () => ({ to: to6, tr: { g: [], c: [] }, sum: {} }), loadSido: async () => [] } }; }
(async () => {
  for (const t of Object.keys(T).sort()) {
    at(t); const td = kst(); check(`${t} 오늘 날짜(한국)`, td === t.slice(0, 10), td);
    if (TL.kstToday) check(`${t} kstToday`, TL.kstToday() === t.slice(0, 10), TL.kstToday()); else check('공용 오늘 날짜 함수', false);
    for (let i = 0; i < W.length; i++) { const w = W[i], [f, e] = T[t][i];
      if (TL.calKey) { const k = TL.calKey(`강남구 ${w} 통건물 최고가 순위`.replace('1년 전 거래', '1년 전 거래')), r = TL.calRange(k, td) || {}; check(`${t} '${w}' 기간`, r.from === f && r.to === e, { k, r, want: [f, e] }); } else check(`'${w}' 공용 해석 함수`, false);
      /* 비서 도구(nonres_rank) 처음부터 끝까지: 오늘 날짜를 따로 주지 않아도 컴퓨터 시계에서 한국 날짜로 */
      const { end, E } = env(); Object.keys(TL.TXC || {}).forEach(x => delete TL.TXC[x]); const r = await AT.run({ tool: 'nonres_rank', args: { kind: 'building', region: '서울특별시 강남구', period: w, metric: 'hi', n: 10 } }, E), s = JSON.stringify(r.value || {});
      const days = []; for (let y = +f.slice(0, 4); y <= +e.slice(0, 4); y++) rowsOf(y).R.forEach(x => { if (String(x[0]) >= f && String(x[0]) <= e) days.push(x[0]); });
      if (days.length) { const got = ((r.value || {}).rows || []).map(x => (/(\d{4})\.(\d\d)\.(\d\d) 계약/.exec(String(x)) || []).slice(1).join('')); check(`${t} nonres_rank '${w}': ${f}~${e} 거래만 ${days.length}건`, r.ok && got.length === Math.min(10, days.length) && got.every(x => x >= f && x <= e) && r.value.total === days.length, { got: got.slice(0, 3), total: (r.value || {}).total, want: days.length, head: (r.value || {}).head }); }
      else if (f > end) check(`${t} nonres_rank '${w}': 아직 신고 전이라고 밝힘`, !r.ok && /계약까지만 신고가 들어와 있어/.test(s) && !/거래가 없었어요/.test(s), r.value || r);
      else check(`${t} nonres_rank '${w}': 거래 0건인 기간을 다른 기간 거래로 채우지 않음`, !r.ok, r.value || r); }
  }
  /* 땅: 말한 기간 전체 거래의 가운데값('작년 상반기'를 물었는데 그 끝 3개월이나 '최근 1년' 값이라고 하지 않음) */
  for (const [t, w] of [['2027-01-01T00:00', '작년 상반기'], ['2027-01-01T00:00', '작년'], ['2027-01-01T00:00', '작년 9월'], ['2027-07-01T00:00', '지난 분기'], ['2028-02-29T00:00', '작년']]) { at(t); const { E } = env(), R = y => rowsOf(y).R.map(x => [x[0], '가동', '1*', '대', '', 300, 9000 + (x[0] % 10000)]);
    E.getBin = async p => Buffer.from(JSON.stringify({ r: R((/(\d{4})(?:\.json)?/.exec(p.replace(/\/\d{5}\//, '/')) || [])[1]) })); global.fetch = async u => ({ ok: true, arrayBuffer: async () => E.getBin(String(u)) }); E.loadNR = async () => ({ to: '202612', e: {} }); Object.keys(TL.TXC || {}).forEach(x => delete TL.TXC[x]);
    const C = TL.calRange ? TL.calRange(TL.calKey(w), kst()) : Y(2026, 1, 12), f = C.from || C[0], e = C.to || C[1], L = R(f.slice(0, 4)).filter(x => String(x[0]) >= f && String(x[0]) <= e), r = await AT.run({ tool: 'nonres_rank', args: { kind: 'land', region: '서울특별시 강남구', period: w } }, E), s = String(((r.value || {}).rows || [])[0]), dk = d => `${d.slice(0, 4)}.${d.slice(4, 6)}.${d.slice(6)}`;
    check(`${t} 땅 '${w}': ${L.length}건 전체`, r.ok && s.indexOf(`${dk(f)}~${dk(e)} 계약 ${L.length}건`) > 0 && !/최근 (3개월|1년)/.test(s) && !/최근 3개월 거래가/.test(JSON.stringify(r.value)), { s, n: L.length }); }
  /* 땅, 기간을 말하지 않음: 마지막 계약일부터 1년 — 마지막 계약이 지난해면 그 앞 해 거래도 들어감 */
  for (const [t, D, n] of [['2027-01-01T00:00', [20241201, 20251210, 20251220, 20261120], 3], ['2027-03-01T00:00', [20251119, 20251121, 20260301, 20261120], 3], ['2028-02-29T00:00', [20261231, 20270105, 20270301, 20280105], 2], ['2028-02-29T00:00', [20261231, 20270106, 20270301, 20280105], 3]]) { at(t); const { E } = env(), R = y => D.filter(d => String(d).slice(0, 4) === y).map(d => [d, '가동', '1*', '대', '', 300, 9000, 0]), last = D[D.length - 1], yy = {}; D.forEach(d => { const y = String(d).slice(0, 4); yy[y] = (yy[y] || 0) + 1; });
    E.loadAux = async p => (/^tx\//.test(p) ? { y: yy, pub: '2011', from: '20110101', to: String(last), miss: [] } : null); E.getBin = async p => Buffer.from(JSON.stringify({ r: R((/\/(\d{4})\./.exec(p) || [])[1]) })); global.fetch = async u => ({ ok: true, arrayBuffer: async () => E.getBin(String(u)) }); E.loadNR = async () => ({ to: '202612', e: {} }); Object.keys(TL.TXC || {}).forEach(x => delete TL.TXC[x]);
    const r = await AT.run({ tool: 'nonres_rank', args: { kind: 'land', region: '서울특별시 강남구' } }, E), s = JSON.stringify(r.value || {}); check(`${t} 땅 기본 1년 ${n}건`, n >= 3 ? r.ok && /계약 3건/.test(s) : !r.ok && /2건/.test(s), r.value || r); }
  /* 기간이 아닌 말·다른 뜻의 말에 걸리지 않음 */
  if (TL.calKey) for (const s of ['작년보다 거래가 늘었어?', '작년 대비 얼마나 올랐어', '전년 동기 대비', '지난 해운대구 건물', '지난 주택 거래', '이번 주택 순위', '전월세 순위', '최근 2분기', '최근 12분기', '최근 24분기', '지난 11분기', '4분기 연속', '분기별 거래', '10년 전에 지은 건물', '최근 3개월', '최근 1년', '재개발 1구역']) check(`'${s}'는 달력 기간이 아님`, TL.calKey(s) === '', TL.calKey(s));
  /* 최근 N개월은 그대로 자료 끝 기준(대표 결정 규칙) · 날짜 범위는 그 날짜 그대로 */
  for (const [s, w] of [['최근 3개월', 'm3'], ['최근 1년', 'm12'], ['최근 2분기', 'm6'], ['최근 12분기', 'm36'], ['최근 24분기', 'm36'], ['지난 2분기', 'r20260401-20260630'], ['2024-12-27~2026-12-27', 'm24'], ['2026-01~2026-06', 'r20260101-20260630'], ['2026-03', 'ym202603'], ['2025', 'y2025'], ['2026년 1월부터 6월까지', 'r20260101-20260630']]) { const k = NR.absKey ? NR.absKey(NR.periodKey(s, '2027-01-01'), '2027-01-01') : NR.periodKey(s); check(`'${s}' → ${w}`, k === w, k); }
  /* 오피스텔: 같은 달 안이라도 마지막 계약일 뒤의 주는 '0건'이 아니라 아직 신고 전 */
  for (const [t, last, w, none] of [['2027-01-04T00:00', 20270101, '이번 주', 1], ['2027-01-20T00:00', 20270105, '지난주', 1], ['2027-01-20T00:00', 20270119, '지난주', 0], ['2028-03-01T00:00', 20280227, '이번 달', 1]]) { at(t); const { E } = env(); E.loadNR = async () => ({ to: String(last).slice(0, 6), hm: '201101', units: [{ d: '역삼동', j: '1-1', n: '가오피스텔', a: 20, by: 2015, t: [[20261110, 20, 3, 21000, 0, 0], [last, 20, 4, 25000, 0, 0]] }] });
    const r = await AT.run({ tool: 'nonres_rank', args: { kind: 'offi', region: '서울특별시 강남구', period: w } }, E), s = JSON.stringify(r.value || {}); check(`${t} 오피스텔 ${w}(마지막 계약 ${last})`, !r.ok && (none ? /계약까지만 신고가 들어와 있어/.test(s) && !/거래가 없었어요/.test(s) : /거래가 없었어요/.test(s)), r.value || r); }
  { at('2027-01-01T00:00'); const { E } = env(); const r = await AT.run({ tool: 'nonres_rank', args: { kind: 'building', region: '서울특별시 강남구', period: '보름달 뜬 날', metric: 'hi' } }, E); check('못 읽은 기간은 그렇다고 밝힘', r.ok && /읽지 못해 최근 1년으로/.test(r.value.head), r.value || r); }
  console.log(`calendar-words(${process.env.CALW_TZ}): ${ok} 통과 · ${bad} 실패`); if (bad) process.exitCode = 1;
})().catch(e => { console.log('시험 중단', e); process.exitCode = 1; });
