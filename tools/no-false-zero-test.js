/* '거래 없음'은 그 기간 자료를 모두 읽었을 때만(대표 지시 2027-01-02 · 운영: 2024년 해남군 답 순위가 원본 1,768건인데 '거래가 없었어요') — 실행: node tools/no-false-zero-test.js
   순위(nonres_rank) 8종 × 과거 모든 연도 × 자료 상태(모두 받음·한 해 못 받음·색인 못 받음·자료 시작 전·아직 신고 전·정말 0건·조건에만 안 맞음), '작년·재작년·올해·지난달'은 오늘 날짜로,
   분양권 단지 조회의 해 넘김, 필지·단독·토지 안내의 일부 해 누락. 정답은 이 파일이 만든 거래를 직접 세어 구함. ROOT=다른 폴더 로 고치기 전 코드에도 돌림 */
'use strict';
const fs = require('fs'), path = require('path'), ROOT = process.env.ROOT || path.join(__dirname, '..'), A = p => require(path.join(ROOT, 'assets', p));
const IX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'owner-seq', 'index.json'), 'utf8')), AT = A('assistant-tools.js'), T = A('trade-list.js'), NR = A('asst-nonres.js'), M = A('mine-core.js');
let ok = 0, bad = 0; const check = (n, c, d) => { if (c) ok++; else { bad++; if (bad <= 14) console.log('  실패 ' + n, d !== undefined ? JSON.stringify(d).slice(0, 420) : ''); } };
const TX = { land: ['land'], shop: ['comm'], building: ['bldg'], factory: ['indu'], villa: ['villa'], house: ['house'] }, ROW = { land: d => [d, '가동', '1*', '대', '', 300, 9000], villa: d => [d, '가동', '1', '나빌라', 50, 30, 2, 20000, 0], house: d => [d, '가동', '단독', '1*', 100, 200, 2000, 30000, 0] };
['comm', 'bldg', 'indu'].forEach(k => { ROW[k] = d => [d, '가동', '', '업무', '', 80, 120, 1, 30000, 0, 2001]; });
const EMPTY = { comm: { to: '202612', tr: { g: [], c: [] }, sum: {} }, land: { to: '202612', e: {} }, villa: { b: [], to: '202612' }, house: { ta: [], to: '202612' }, offi: { to: '202612', hm: '201101', units: [] } };
const G = Object.keys(IX.sgg).filter(c => IX.sgg[c].sido !== '세종특별자치시');
/* 해마다 3월·11월에 4건씩(years 에 있는 해만) */
function env(code, o) { const per = {}, mk = (k, y) => [].concat(...[3, 11].map(m => [1, 2, 3, 4].map(i => { const r = ROW[k](+`${y}${String(m).padStart(2, '0')}0${i}`); r[({ villa: 7, house: 7, land: 6 })[k] || 8] += i; return r; })));
  const aux = async p => { const m = /^tx\/([a-z]+)\/(\d{5})$/.exec(p); if (!m || o.noidx) return null; const y = {}; (o.years || []).forEach(z => { y[z] = 8; }); return { y, pub: o.pub || '2011', from: `${(o.years || ['2026'])[0]}0301`, to: o.to || '20261230', miss: o.miss || [] }; };
  const bin = async p => { const m = /tx\/([a-z]+)\/(\d{5})\/(\d{4})/.exec(p), x = `${m[1]}${m[3]}`; if ((o.fail || []).indexOf(m[3]) >= 0) return null; return Buffer.from(JSON.stringify({ r: per[x] = per[x] || mk(m[1], m[3]) })); };
  global.fetch = async u => { if (/json\.gz/.test(String(u))) { const b = await bin(String(u)); return { ok: !!b, arrayBuffer: async () => b }; } return { ok: false, json: async () => null }; };
  return { ix: IX, M, today: o.today || '2027-01-01', loadAux: aux, getBin: bin, loadNR: async f => EMPTY[f] || null, loadSido: async () => [] }; }
const run = async (kind, code, period, o, more) => { Object.keys(T.TXC).forEach(k => delete T.TXC[k]); const g = IX.sgg[code]; return AT.run({ tool: 'nonres_rank', args: Object.assign({ kind, region: `${g.sido} ${g.name}`, period }, more || {}) }, env(code, o)); };
const SAY0 = /신고된 거래가 없었어요/, txt = r => JSON.stringify(r.value || {}), ALLY = Array.from({ length: 16 }, (x, i) => String(2011 + i));
(async () => {
  let ci = 0; const pickG = () => G[(ci++ * 37) % G.length];
  for (const kind of Object.keys(TX)) {
    for (const y of ALLY) { const c = pickG(), r = await run(kind, c, `${y}년`, { years: ALLY }); check(`${kind} ${IX.sgg[c].name} ${y}년: 있는 거래를 찾음`, r.ok && (r.value.rows || []).length > 0 && new RegExp(y + '\\.').test(r.value.rows[0]) && !SAY0.test(txt(r)), r.value || r); }
    for (const [say, want] of [['재작년', '2025'], ['작년', '2026']]) { const c = pickG(), r = await run(kind, c, say, { years: ALLY }); check(`${kind} ${say} = ${want}년(오늘 2027.01.01)`, r.ok && r.value.rows.every(x => new RegExp(want + '\\.').test(x)), r.value || r); }
    { const c = pickG(), r = await run(kind, c, '지난달', { years: ALLY }); check(`${kind} 지난달 = 2026년 12월, 모두 읽었고 0건`, !r.ok && SAY0.test(txt(r)) && /2026년 12월/.test(txt(r)), r.value || r); }
    for (const y of ['2012', '2019', '2024']) { const c = pickG();
      let r = await run(kind, c, `${y}년`, { years: ALLY, fail: [y] }); check(`${kind} ${y}년 파일을 못 받음: 없다고 하지 않고 그 해를 밝힘`, !r.ok && !SAY0.test(txt(r)) && new RegExp(`${y}년 자료를 지금 받지 못했어요`).test(txt(r)), r.value || r);
      r = await run(kind, c, `${y}년`, { noidx: 1 }); check(`${kind} ${y}년 색인을 못 받음: 없다고 하지 않음`, !r.ok && !SAY0.test(txt(r)) && /받지 못|불러오지 못/.test(txt(r)), r.value || r);
      r = await run(kind, c, `${y}년`, { years: ALLY.filter(z => z !== y) }); check(`${kind} ${y}년 정말 0건: 모두 읽었다고 밝히며 없다고 함`, !r.ok && SAY0.test(txt(r)) && /모두 확인/.test(txt(r)), r.value || r);
      r = await run(kind, c, `${y}년 11월`, { years: ALLY, miss: [`${y}11`], fail: [] }); check(`${kind} ${y}년 11월이 '못 받은 달': 완전한 값처럼 말하지 않음`, /년 11월 자료를 지금 받지 못/.test(txt(r)), r.value || r);
      r = await run(kind, c, `${y}년`, { years: ALLY }, { price_min: 9000000 }); if (kind !== 'land') check(`${kind} ${y}년 조건에만 안 맞음: 신고 8건은 있다고 밝힘`, !r.ok && !SAY0.test(txt(r)) && /신고된 거래가 (8|16)건 있지만/.test(txt(r)), r.value || r); }
    { const c = pickG(); let r = await run(kind, c, '2008년', { years: ALLY }); check(`${kind} 2008년(자료 시작 2011년 전): 확인할 수 없다고`, !r.ok && !SAY0.test(txt(r)) && /2011년 1월 1일부터라/.test(txt(r)), r.value || r);
      r = await run(kind, c, '올해', { years: ALLY }); check(`${kind} 올해(2027년 — 아직 신고 전): 없다고 하지 않음`, !r.ok && !SAY0.test(txt(r)) && /2026년 12월 30일 계약까지만/.test(txt(r)), r.value || r); }
  }
  /* 땅: 동마다 3건이 안 돼 값을 못 내는 것과 거래가 없는 것은 다름 */
  { const c = '11680', E1 = env(c, { years: ALLY }), b0 = E1.getBin, x0 = E1.loadAux; E1.loadAux = async p => { const I = await x0(p); if (I && I.y) Object.keys(I.y).forEach(y => { I.y[y] = 2; }); return I; }; E1.getBin = async p => { const j = JSON.parse(String(await b0(p))); j.r = j.r.slice(0, 2); return Buffer.from(JSON.stringify(j)); }; const f0 = global.fetch; global.fetch = async u => (/json\.gz/.test(String(u)) ? { ok: true, arrayBuffer: async () => E1.getBin(String(u)) } : f0(u)); Object.keys(T.TXC).forEach(k => delete T.TXC[k]);
    const r = await AT.run({ tool: 'nonres_rank', args: { kind: 'land', region: '서울 강남구', period: '2024년' } }, E1); check("땅 2건뿐: '2건 있지만 값을 낼 만큼 아님'", !r.ok && /신고된 거래가 2건 있지만/.test(txt(r)) && !SAY0.test(txt(r)), r.value); }
  /* 시·도 전체 땅 순위: 20곳 넘어도 모두 같은 자료로(1위가 'undefined undefined 42건'이던 것) */
  { Object.keys(T.TXC).forEach(k => delete T.TXC[k]); const E1 = env('41135', { years: ALLY }); E1.loadNR = async f => (f === 'land' ? { to: '202612', pjv: 2, pfrom: '202401', e: { 가동: { pj: { 대: [42, 1, 99999999, 1, 1, 0] } } } } : null); const r = await AT.run({ tool: 'nonres_rank', args: { kind: 'land', region: '경기도' } }, E1);
    check('경기도 땅 순위에 undefined·3년 묶음 값이 섞이지 않음', r.ok && !/undefined/.test(txt(r)) && r.value.total === Object.keys(IX.sgg).filter(c => IX.sgg[c].sido === '경기도').length, r.value && { rows: r.value.rows, total: r.value.total }); }
  /* 오피스텔: 기간을 말하면 그 기간의 실제 계약 · 목록(최근 3년) 밖은 확인할 수 없다고 */
  { const E1 = env('11680', { years: [] }); E1.loadNR = async f => (f === 'offi' ? { to: '202612', hm: '201101', units: [{ d: '역삼동', j: '1-1', n: '가오피스텔', a: 20, by: 2015, s: [180, 1000, 1000], t: [[20240510, 20, 3, 21000, 0, 0], [20250610, 20, 4, 25000, 0, 0]] }] } : null); const q = p => AT.run({ tool: 'nonres_rank', args: { kind: 'offi', region: '서울 강남구', period: p } }, E1);
    let r = await q('2024년'); check('오피스텔 2024년 실제 계약', r.ok && /2억 1,000만 원/.test(r.value.rows[0]) && /2024\.05\.10 계약/.test(r.value.rows[0]) && !/시세 어림/.test(txt(r)), r.value || r); r = await q('2026년'); check('오피스텔 2026년 정말 0건', !r.ok && SAY0.test(txt(r)), r.value || r); r = await q('2020년'); check('오피스텔 2020년(목록 밖)은 확인할 수 없다고', !r.ok && !SAY0.test(txt(r)) && /2024년 1월 1일부터라/.test(txt(r)), r.value || r); }
  /* 여러 구 중 한 구만 못 받음: 순위는 내되 빠진 곳을 밝힘 */
  for (const kind of ['house', 'shop', 'villa', 'land']) { Object.keys(T.TXC).forEach(k => delete T.TXC[k]); const cs = Object.keys(IX.sgg).filter(c => IX.sgg[c].sido === '제주특별자치도'), E1 = env(cs[0], { years: ALLY }), a0 = E1.getBin, block = p => p.indexOf('/' + cs[0] + '/2024') >= 0; E1.getBin = async p => (block(p) ? null : a0(p)); const f0 = global.fetch; global.fetch = async u => (block(String(u)) ? { ok: false } : f0(u));
    const r = await AT.run({ tool: 'nonres_rank', args: { kind, region: '제주도', period: '2024년' } }, E1), nm = IX.sgg[cs[0]].name; check(`${kind} 제주 두 곳 중 ${nm} 자료를 못 받음: 이름을 대고 밝힘`, r.ok && r.value.rows.length > 0 && r.value.head.indexOf(nm) > 0 && /2024년 자료를 지금 받지 못했어요/.test(r.value.head), r.value || r); }
  /* 기간을 말하지 않아도: 한 구를 못 받았으면 순위에 밝힘(땅 — 마지막 계약일부터 1년에 필요한 앞 해 파일) */
  { Object.keys(T.TXC).forEach(k => delete T.TXC[k]); const cs = Object.keys(IX.sgg).filter(c => IX.sgg[c].sido === '제주특별자치도'), E1 = env(cs[0], { years: ALLY, to: '20261120' }), a0 = E1.getBin, block = p => p.indexOf('/' + cs[0] + '/2025') >= 0; E1.getBin = async p => (block(p) ? null : a0(p)); const f0 = global.fetch; global.fetch = async u => (block(String(u)) ? { ok: false } : f0(u));
    let r = await AT.run({ tool: 'nonres_rank', args: { kind: 'land', region: '제주도' } }, E1); const nm = IX.sgg[cs[0]].name; check(`땅(기간 말 안 함) ${nm} 2025년 파일을 못 받음: 밝힘`, r.ok && r.value.head.indexOf(nm) > 0 && /2025년 자료를 지금 받지 못했어요/.test(r.value.head), r.value || r);
    for (const kind of ['villa', 'house', 'land']) { Object.keys(T.TXC).forEach(k => delete T.TXC[k]); const E2 = env(cs[0], { years: ALLY }), n0 = E2.loadNR; E2.loadNR = async (f, c) => (c === cs[0] ? null : n0(f, c)); r = await AT.run({ tool: 'nonres_rank', args: { kind, region: '제주도', period: '2026년' } }, E2); check(`${kind} ${nm} 요약 파일이 없음: 넣지 못했다고 밝힘`, r.ok && new RegExp(`넣지 못한 곳: ${nm}`).test(r.value.basis), r.value || r); } }
  /* 공용 판정 함수 */
  if (T.coverage) { const tx = (x) => ({ tx: Object.assign({ idx: { miss: [] }, first: '20110104', last: '20261230', pub: '2011', fail: [] }, x) }); [[tx({}), '20240101', '20241231', true], [tx({ fail: ['2024'] }), '20240101', '20241231', false], [tx({ fail: ['2020'] }), '20240101', '20241231', true], [tx({}), '20101231', '20111231', false], [tx({}), '20270101', '20270131', false], [null, '20240101', '20241231', false], [[], '20240101', '20241231', false]].forEach(([r, f, t, w], i) => check('판정 ' + i, T.coverage(r, f, t).zero === w, T.coverage(r, f, t))); } else check('공용 판정 함수 있음', false);

  /* 분양권 단지: 기간을 말하지 않으면 마지막 계약일부터 1년 — 해가 바뀐 직후에도 지난해 거래가 들어감 */
  const PD = A('asst-tool-market.js').presaleDeal;
  for (const last of ['20270105', '20261231', '20270228', '20280229', '20240101']) { const Y = +last.slice(0, 4), rows = {}, all = []; for (let y = Y - 2; y <= Y; y++) { rows[y] = []; for (let m = 1; m <= 12; m++) { const d = +`${y}${String(m).padStart(2, '0')}05`; if (d <= +last) { rows[y].push([1, d, 84, 3, 40000 + m, 'b', 0, 0, 0, 100, 'e']); all.push(d); } } } if (all.indexOf(+last) < 0) { rows[Y].push([1, +last, 84, 3, 45000, 'b', 0, 0, 0, 100, 'e']); all.push(+last); }
    const cx = { id: 1, nm: '가단지', dong: '가동', n: all.length, nb: all.length, ni: 0, first: all[0], last: +last, ys: Object.fromEntries(Object.keys(rows).map(y => [y, rows[y].length])) }, mkE = fail => ({ ix: IX, loadAux: async p => (/index$/.test(p) ? { gn: '강남구', c: [cx], years: Object.keys(rows).map(y => ({ y: +y, n: rows[y].length })) } : (fail || []).indexOf(p.slice(-4)) >= 0 ? null : { rows: rows[p.slice(-4)] }) }), f = T.periodFrom(last, 12), want = all.filter(d => d >= +f).length;
    let r = await PD({ code: '11680', name: '가단지' }, mkE()); check(`분양권 마지막 계약 ${last}: 최근 1년 ${want}건`, r.ok && r.value.n === want && /최근 1년/.test(r.basis[0]), r.value || r);
    const py = String(+f.slice(0, 4)); if (py !== last.slice(0, 4)) { r = await PD({ code: '11680', name: '가단지' }, mkE([py])); check(`분양권 ${py}년을 못 받으면 밝힘`, r.ok && new RegExp(py + '년 거래 자료를 지금 받지 못').test(JSON.stringify(r.value) + r.basis[0]), r.value); }
    r = await PD({ code: '11680', name: '가단지', from: `${Y - 1}0101`, to: `${Y - 1}1231` }, mkE([String(Y - 1)])); check(`분양권 말한 해(${Y - 1})를 못 받으면 0건이라고 하지 않음`, !r.ok && r.why === 'nodata' && /없다고 말하지 말고/.test(txt(r)), r); }
  /* 기간 표 합계(단지·동 실거래 도구): 종류 × 못 받음·자료 없음·신고 전 → 합계 n 은 null, 다 읽고 정말 없으면 0 */
  { const TL = require('../assets/trade-list.js'); for (const k of ['apt', 'offi', 'rent', 'villa', 'land', 'comm'].filter(k => TL.KINDS[k])) {
      const V = (f, e, o) => TL.rangeTables(k, [], Object.assign({ from: f, to: e, last: '20261230', loadedFrom: '20240101' }, o || {})), bad = R => !R || R.value.n !== null || R.value.complete || !/0건이 아님/.test(R.value.use) || /0건을/.test(R.tables[0].note);
      check(`${k} 합계: 자료 시작 전은 모름`, !bad(V('20230101', '20231231'))); check(`${k} 합계: 아직 신고 전은 모름`, !bad(V('20270101', '20270131'))); check(`${k} 합계: 못 받은 해는 모름`, !bad(V('20250101', '20251231', { miss: ['2025'] })));
      const z = V('20250101', '20251231'); check(`${k} 합계: 다 읽고 없으면 0건`, z && z.value.n === 0 && z.value.complete === true); const m = V('20251201', '20270131'); check(`${k} 합계: 신고 전 달이 섞이면 완전하다고 하지 않음`, m && m.value.n === 0 && m.value.complete === false && /신고 전인 달/.test(m.value.use)); } }
  console.log(`no-false-zero: ${ok} 통과 · ${bad} 실패`); if (bad) process.exitCode = 1;
})().catch(e => { console.log('시험 중단', e); process.exitCode = 1; });
