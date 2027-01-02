/* AI 비서 숫자·표기·사실 공통 오류 회귀(#982 켠 상태 205턴 독립 대조, 2027-01-01) — 실행: node tools/asst-numbers-test.js
   ① 값 옆 건수 = 그 값을 낸 건수(평형 확인·지분·면적 미기재) ② 최근 N개월이 해를 넘겨도 빠지지 않음(모든 유형 × 1·3·6·12·24·36개월 × 1월 1일·말일·윤년)
   ③ 순위 금액은 실제 계약 한 건, 단지 수와 거래 수 구분, 큰 금액은 억 단위 글자, 수익률 순위 ≠ 전세가율 순위 ④ 빌리는 돈 ≠ 집값, 임대차 3법 시행일
   정답은 이 파일이 만든 거래를 날짜마다 직접 세어 구함(화면 계산 함수를 쓰지 않음). ROOT=다른 작업 폴더 로 고치기 전 코드에도 돌릴 수 있음 */
'use strict';
const fs = require('fs'), path = require('path'), ROOT = process.env.ROOT || path.join(__dirname, '..'), A = p => require(path.join(ROOT, 'assets', p));
const V = A('asst-view.js'), T = A('trade-list.js'), F = A('asst-facts.js'), R = A('asst-rank.js'), M = A('mine-core.js'), G = A('guide-core.js');
const IX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'owner-seq', 'index.json'), 'utf8')), CODES = Object.keys(IX.sgg).sort();
global.fetch = async () => ({ ok: false, json: async () => null, arrayBuffer: async () => null });
const sec = {}; let cur = '';
const check = (n, c, d) => { const s = sec[cur] = sec[cur] || { ok: 0, bad: 0 }; if (c) s.ok++; else { s.bad++; if (s.bad <= 4) console.log(`  실패[${cur}] ${n}`, d !== undefined ? JSON.stringify(d).slice(0, 300) : ''); } };
const ymd = d => d.toISOString().slice(0, 10).replace(/-/g, ''), day = s => new Date(Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6))), add = (s, n) => { const d = day(s); d.setUTCDate(d.getUTCDate() + n); return ymd(d); };
/* N개월 전 같은 날의 다음 날(말일은 말일끼리) — 하루씩 세어 구함 */
function startOf(to, m) { const last = s => add(s, 1).slice(6) === '01', y = +to.slice(0, 4) * 12 + +to.slice(4, 6) - 1 - m, ym = String(Math.floor(y / 12)) + String(y % 12 + 1).padStart(2, '0'); let d = ym + '01'; while (!last(d) && (last(to) || d.slice(6) < to.slice(6))) d = add(d, 1); return add(d, 1); }
const num = s => +String(s || '').split('건')[0].replace(/,/g, '');
const mid = a => { a = a.slice().sort((x, y) => x - y); const n = a.length; return n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2; };

/* 유형마다 연도 파일 줄 만들기: 날마다 한 건 + 5일마다 지분(지분 표시가 있는 유형) + 7일마다 면적 빈 거래 */
const ROWS = { house: (d, i) => [+d, '가동', '단독', '1*', i % 7 ? 100 : 0, i % 11 ? 200 : 0, 2000, 10000 + i, 0], hrent: (d, i) => [+d, '가동', '단독', 50, 5000, i % 2 ? 40 : 0, i % 3 ? 0 : 1, 2000],
  villa: (d, i) => [+d, '가동', '1', '나빌라', i % 7 ? 50 : 0, i % 11 ? 30 : 0, 2, 20000 + i, 0], land: (d, i) => [+d, '가동', '1*', '대', '', i % 7 ? 300 : 0, 9000 + i, i % 5 ? 0 : 2] };
['comm', 'bldg', 'indu'].forEach(k => { ROWS[k] = (d, i) => [+d, '가동', '1*', '업무', '', i % 7 ? 80 : 0, i % 11 ? 60 : 0, 1, 30000 + i, i % 5 ? 0 : 2, 2001]; });
function world(k, end, opt) { const K = T.KINDS[k], files = {}, all = []; let n = 0;
  for (let d = add(startOf(end, 40), 0); d <= end; d = add(d, 1)) { const y = d.slice(0, 4); n++; (files[y] = files[y] || []).push(K.silv ? [1, +d, n % 7 ? 84 : 0, 3, 40000 + n, 'b', 0, 0, 0, 100, 'e'] : ROWS[k](d, n)); all.push(d); }
  const asked = [];
  const aux = async p => { asked.push(p); if (K.silv) { const m = /^silv\/\d{5}\/(\d{4})$/.exec(p); if (m) return [].concat((opt || {}).fail || []).indexOf(m[1]) >= 0 ? null : { rows: files[m[1]] }; if (/^silv\/\d{5}\/index$/.test(p)) return { years: Object.keys(files).map(y => ({ y: +y, n: files[y].length })), c: [{ id: 1, nm: '가단지', dong: '가동', first: +all[0], last: +end }] }; return null; }
    return p.indexOf('tx/' + K.tx + '/') === 0 ? { y: Object.fromEntries(Object.entries(files).map(([y, L]) => [y, L.length])), from: all[0], to: end } : null; };
  return { files, all, asked, E: { ix: IX, today: (d => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`)((opt || {}).today || add(end, 5)), loadAux: aux, getBin: async p => { const y = /(\d{4})\.json\.gz$/.exec(p)[1]; asked.push(p); return [].concat((opt || {}).fail || []).indexOf(y) >= 0 ? null : Buffer.from(JSON.stringify({ r: files[y] })); } } }; }
const clear = () => Object.keys(T.TXC).forEach(k => delete T.TXC[k]);
/* 고치기 전 코드(E.getBin 을 쓰지 않음)도 같은 자료를 받게: 바이너리 창구를 fetch 로도 */
const withFetch = async (W, f) => { const o = global.fetch; global.fetch = async u => { const b = /json\.gz$/.test(String(u)) ? await W.E.getBin(String(u)) : null; return { ok: !!b, arrayBuffer: async () => b, json: async () => null }; }; try { return await f(); } finally { global.fetch = o; } };

(async () => {
  const RealDate = Date, KN = Object.keys(T.KINDS).filter(k => T.KINDS[k].tx || T.KINDS[k].silv), ENDS = ['20261227', '20261231', '20270101', '20270131', '20270228', '20270110', '20280229', '20280228', '20240229', '20270630', '20281231'], MON = [1, 3, 6, 12, 24, 36];
  const at = async (iso, f) => { global.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(iso + 'T03:00:00Z'); } static now() { return +new RealDate(iso + 'T03:00:00Z'); } }; try { return await f(); } finally { global.Date = RealDate; } };

  cur = '② 해 넘김';
  let ci = 0;
  for (const k of KN) for (const end of ENDS) { const W = world(k, end), code = CODES[(ci++ * 17) % CODES.length];
    for (const m of MON) { clear(); const g = await at(W.E.today, () => withFetch(W, () => V.tradesFor(k, { code, months: m }, W.E))), t = g && g.find(x => x.months);
      for (const mm of new Set([m, 1, 3, 6, 12])) { const row = t && t.rows[t.months.indexOf(mm)], f = startOf(end, mm), n = W.all.filter(d => d >= f && d <= end).length;
        check(`${k} ${code} 끝 ${end} · ${m}개월로 물음 · 최근 ${mm}개월`, row && num(row[1]) === n && !/부터 센 값/.test(row[1]) && row[0].indexOf(`${f.slice(0, 4)}.${f.slice(4, 6)}.${f.slice(6)}~`) >= 0, { 답: row && row.slice(0, 2), 정답: n, f }); } }
    clear(); const g = await at(W.E.today, () => withFetch(W, () => V.tradesFor(k, { code, months: 12 }, W.E))), t = g && g.find(x => x.months);
    if (!T.KINDS[k].rent) check(`${k} 끝 ${end}: 1년 전 같은 3개월 비교도 셈`, t && t.yoy && t.yoy.ago.from === startOf(end, 15), t && t.yoy);
    check(`${k} 끝 ${end}: 모두 센 답에 '최근 30건 안에서 찾은 값' 안내 없음`, g && !g.some(x => /최근 \d+건 안에서 찾은 값/.test(x.note || ''))); }
  /* 자료 끝 날이 오래된 지역(작은 군 — 마지막 계약이 재작년)도 그 날부터 1년 */
  for (const k of KN) { const W = world(k, '20250310', { today: '20270102' }); clear(); const g = await at('2027-01-02', () => withFetch(W, () => V.tradesFor(k, { code: '47940', months: 12 }, W.E))), t = g && g.find(x => x.months), f = startOf('20250310', 12);
    check(`${k}: 자료 끝이 2025.03.10 인 곳도 1년 모두`, t && num(t.rows[0][1]) === W.all.filter(d => d >= f).length, t && t.rows[0]); }
  /* 지난해 파일을 못 받으면 '○부터 센 값', 끝 해를 못 받으면 센 척하지 않음 */
  for (const k of KN) { let W = world(k, '20270110', { fail: '2026' }); clear(); let g = await at('2027-01-11', () => withFetch(W, () => V.tradesFor(k, { code: '11680', months: 12 }, W.E))), t = g && g.find(x => x.months);
    check(`${k}: 2026년 파일을 못 받으면 2027.01.01부터 센 값이라고 밝힘`, t && /2027\.01\.01부터 센 값/.test(t.rows[0][1]), t && t.rows[0]);
    W = world(k, '20270110', { fail: '2027' }); clear(); g = await at('2027-01-11', () => withFetch(W, () => V.tradesFor(k, { code: '11680', months: 12 }, W.E)));
    check(`${k}: 끝 해(2027) 파일을 못 받으면 나머지만으로 최근 거래라고 하지 않음`, g === null, g && g[0] && g[0].rows && g[0].rows[0]); }
  /* ChatGPT #1028 HOLD 반례 그대로: 2024·2026·2027년만 받고 2025년을 못 받은 최근 36개월(끝 2027.01.10) — 731건을 세면서 '2026.01.01부터 센 값'이라고 함(맞는 수 375건).
     값·건수·가운데값·기간 글자·목록 요약·사실표가 모두 같은 거래 묶음인지 봄. 누락이 여럿·첫 해·끝 해·누락 없음도 */
  cur = '⑤ 못 받은 해';
  const PI = { house: 7, villa: 7, land: 6, comm: 8, bldg: 8, indu: 8, presale: 4 }, dotD = d => `${d.slice(0, 4)}.${d.slice(4, 6)}.${d.slice(6)}`;
  for (const k of KN) for (const [fail, from] of [[['2025'], '20260101'], [['2024', '2025'], '20260101'], [['2024', '2026'], '20270101'], [['2024'], '20250101'], [['2025', '2026'], '20270101'], [[], ''], [['2027'], null], [['2025', '2027'], null]]) {
    const end = '20270110', W = world(k, end, { fail }), nm = `${k} ${fail.join('·') || '누락 없음'}`; clear();
    const g = await at('2027-01-11', () => withFetch(W, () => V.tradesFor(k, { code: '11680', months: 36 }, W.E)));
    if (from === null) { check(`${nm}: 끝 해를 못 받으면 답하지 않음`, g === null, g && g[0] && g[0].rows[0]); continue; }
    const t = g && g.find(x => x.months), ls = g && g.find(x => x.sum), K = T.KINDS[k], recs = []; Object.entries(W.files).forEach(([y, L]) => { if (fail.indexOf(y) < 0) L.forEach(r => recs.push({ d: String(K.silv ? r[1] : r[0]), amt: r[PI[k]], sh: ({ land: 7, comm: 9, bldg: 9, indu: 9 })[k] ? r[({ land: 7, comm: 9, bldg: 9, indu: 9 })[k]] & 2 : 0 })); });
    const fx = F.factsOf('area_trades', { ok: true, tradeTables: g || [] });
    for (const mm of [36, 1, 3, 6, 12]) { const f0 = startOf(end, mm), f = from > f0 ? from : f0, L = recs.filter(r => r.d >= f && r.d <= end), row = t && t.rows[t.months.indexOf(mm)];
      check(`${nm} ${mm}개월: 건수`, row && num(row[1]) === L.length, { 답: row && row.slice(0, 2), 정답: L.length });
      check(`${nm} ${mm}개월: 기간 글자가 실제로 센 날짜`, row && row[0].indexOf('\n' + dotD(f) + '~') > 0 && /부터 센 값/.test(row[1]) === (f !== f0), row && row.slice(0, 2));
      const lab = mm % 12 ? `최근 ${mm}개월` : `최근 ${mm / 12}년`, q = fx.filter(x => x.t.indexOf(lab + ' ') === 0), sp = `${dotD(f)}~2027.01.10 계약`; check(`${nm} ${mm}개월: 사실표 기간도 같음`, q.length && q.every(x => x.s.indexOf(sp) === 0), q[0]);
      if (!K.rent) { const M0 = L.filter(r => !r.sh), med = Math.round(mid(M0.map(r => r.amt))), a = q.find(x => /거래가 가운데값/.test(x.t)); check(`${nm} ${mm}개월: 가운데값과 그 건수`, a && F.moneyAt(F.flatMoney(a.v))[0].v === med && num((/· ([\d,]+건)$/.exec(a.s) || [])[1]) === M0.length, { a, med, n: M0.length }); } }
    { const f0 = startOf(end, 36), f = from > f0 ? from : f0, L = recs.filter(r => r.d >= f); check(`${nm}: 최근 계약 표의 요약도 같은 묶음`, ls && ls.sum.n === L.length && ls.note.indexOf(dotD(f) + '~') >= 0, ls && { n: ls.sum.n, 정답: L.length, note: ls.note.slice(0, 120) }); }
    if (fail.join() === '2025') { const f = num(t && t.rows[0][1]); check(`${nm}: ChatGPT 반례 731건 아님·375건`, f === 375, f); }
    check(`${nm}: 못 받은 해를 글로 밝힘`, !from || new RegExp(fail.join('·') + '년 자료를 지금 받지 못해').test(t.note), t && t.note);
    clear(); const raw = await at('2027-01-11', () => withFetch(W, () => V.tradesFor(k, { code: '11680', months: 36, raw: 1 }, W.E))); check(`${nm}: 줄만 받는 계산(36개월)은 모두 받았을 때만`, from ? raw === null : raw && raw.rows.length > 1000, raw && raw.rows.length); }
  /* 전세가율·수익률(빌라): 매매 연도 파일이 빠지면 일부만으로 낸 값을 '최근 1년·3년' 값이라고 하지 않음 */
  for (const [fail, y1, y3] of [[[], 1, 1], [['2025'], 1, 0], [['2026'], 0, 0]]) { const end = '20270110', W = world('villa', end, { fail }), seen = []; clear();
    const rent = [5, 6, 7].map(i => ({ date: '2026120' + i, dong: '가동', name: '다른빌라', area: 50, dep: 9000, mon: 0, renew: '신규' })), TF = async (k, a, E) => { if (k === 'vrent') return { all: rent, rows: rent, gu: '강남구', sd: '서울특별시', dong: '' }; const r = await V.tradesFor(k, Object.assign({}, a, { code: '11680' }), Object.assign({}, W.E)); seen.push([a.months, r ? r.rows.length : 0]); return r; };
    const r = await at('2027-01-11', () => withFetch(W, () => V.leaseStats('villa', { region: '강남구' }, { today: '2027-01-11', tradesFor: TF }))); const got = m => (seen.find(x => x[0] === m) || [0, 0])[1] > 0;
    check(`leaseStats 누락 ${fail.join() || '없음'}: 1년 ${y1}·3년 ${y3}`, got(12) === !!y1 && (y1 ? got(36) === !!y3 && r && !r.empty : r === null), { seen, r: r && r.tbl && r.tbl.cap }); }
  /* 달력 기간(rangeRun): 못 받은 해는 달마다 '자료 못 받음', 사실표도 '모인 자료만의' 값 */
  for (const k of KN.filter(k => !T.KINDS[k].rent)) for (const fail of [['2025'], ['2024', '2026']]) { const W = world(k, '20270110', { fail }); clear();
    const r = await at('2027-01-11', () => withFetch(W, () => V.rangeRun({ k, from: '2024-01', code: '11680', region: '강남구' }, W.E))), v = r.ok && r.value.range, n = W.all.filter(d => d >= '20240101' && fail.indexOf(d.slice(0, 4)) < 0).length, fx = F.factsOf('area_trades', r);
    check(`${k} 달력 기간 ${fail.join('·')} 누락`, v && v.n === n && v.complete === false && fx.filter(x => /거래 수|가운데값/.test(x.t)).every(x => /^모인 자료만의/.test(x.t) && x.s.indexOf(fail.join('·') + '년 자료 못 받음') > 0), { n: v && v.n, 정답: n, fx: fx.slice(0, 2) }); }
  cur = '② 해 넘김';
  /* 최근 3년 짝(전세가율·수익률)은 3년 자료를 받음 */
  { const seen = []; await V.leaseStats('villa', { region: '서울 강서구', mode: 'stat' }, { today: '2027-01-02', tradesFor: async (k, a) => { seen.push(a.months); return { all: [{ date: '20261230' }], rows: [], gu: '강서구', sd: '서울특별시', dong: '' }; } }); check('3년으로 넓힌 계산은 36개월 자료를 요청', seen.indexOf(36) >= 0 && seen.indexOf(12) >= 0, seen); }

  cur = '① 값 옆 건수';
  for (const k of KN.filter(k => !T.KINDS[k].rent)) for (const end of ['20261227', '20270110']) for (let c = 0; c < 6; c++) { const W = world(k, end), code = CODES[(c * 41 + 7) % CODES.length]; clear();
    const g = await at(W.E.today, () => withFetch(W, () => V.tradesFor(k, { code, months: 3 }, W.E))), fs1 = F.factsOf('area_trades', { ok: true, tradeTables: g || [] }), K = T.KINDS[k];
    for (const mm of [1, 3, 6, 12]) { const f = startOf(end, mm), L = []; Object.values(W.files).forEach(A0 => A0.forEach(r => { const d = String(K.silv ? r[1] : r[0]); if (d >= f && d <= end) L.push(K.silv ? { d, area: r[2], share: 0 } : Object.assign({ share: 0 }, T.txRow(K.tx, r))); }));
      const SU = { land: { area: 1 }, bldg: { land: 1 }, indu: { land: 1 } }[k] || {}, n = { 거래가: L.filter(r => !r.share).length, area: L.filter(r => r.area > 0 && (!r.share || SU.area)).length, land: L.filter(r => r.land > 0 && (!r.share || SU.land)).length };
      const lab = mm === 12 ? '최근 1년' : `최근 ${mm}개월`, of = re => fs1.find(x => x.t.indexOf(lab + ' ') === 0 && re.test(x.t)), cnt = x => x && num((/· ([\d,]+건)$/.exec(x.s) || [])[1]);
      check(`${k} ${code} ${lab} 거래가 건수`, cnt(of(/거래가 가운데값/)) === n.거래가, { 답: of(/거래가/), 정답: n.거래가 });
      check(`${k} ${code} ${lab} ${K.basis} 단가 건수`, cnt(of(new RegExp(K.basis + '.*3\\.3㎡당'))) === n.area, { 답: of(new RegExp(K.basis + '.*3\\.3㎡당')), 정답: n.area });
      if (K.land) check(`${k} ${code} ${lab} ${K.land} 단가 건수`, cnt(of(new RegExp(K.land + '.*3\\.3㎡당'))) === n.land, { 답: of(new RegExp(K.land + '.*3\\.3㎡당')), 정답: n.land }); } }
  /* 아파트 표 — 원본으로 확인한 지역별 실제 건수(전체 · 평형 확인) */
  for (const [nm, all, sup, v] of [['강원 춘천시', 549, 134, '1,351만 원'], ['광주 광산구 20평대', 249, 77, '731만 원'], ['대구 수성구 만촌동', 78, 31, '3,150만 원'], ['서울 마포구 아현동', 29, 18, '5,229만 원'], ['인천 연수구 송도동', 634, 574, '2,199만 원'], ['대전 유성구 전민동', 57, 6, '989만 원'], ['대전 서구', 139, 78, '1,004만 원']]) {
    const tb = { cap: `${nm} 아파트 기간별 거래 수·중간값`, months: [3], head: ['기간(계약일)', '거래 수', '거래가 중간값', '평형(공급) 기준 3.3㎡당 중간값', '전용 기준 3.3㎡당 중간값'], rows: [['최근 3개월\n2026.10.01~12.31', `${all}건`, `2억 원\n${all}건 기준`, `${v}\n평형 확인 ${sup}건`, '1,000만 원']] };
    const u = F.factsOf('area_trades', { ok: true, tradeTables: [tb] }).find(x => /공급/.test(x.t)); check(`${nm} 공급 단가 ${sup}건`, u && new RegExp(`· ${sup}건$`).test(u.s), u);
    const tbA = Object.assign({}, tb, { rows: [[tb.rows[0][0], `${all}건`, `2억 원\n${all - 3}건 기준`, v, '1,000만 원']] }), q = F.factsOf('area_trades', { ok: true, tradeTables: [tbA] }).find(x => /공급/.test(x.t)); check(`${nm} 평형이 모두 확인되면 거래가를 낸 건수`, q && new RegExp(`· ${all - 3}건$`).test(q.s), q); }
  { const tb = { cap: '토지 기간별', months: [3], head: ['기간(계약일)', '거래 수', '거래가 중간값', '토지면적 3.3㎡당 중간값'], rows: [['최근 3개월\n2026.10.01~12.30', '410건', '4,497만 원\n317건 기준', '21만 원']] }; const u = F.factsOf('area_trades', { ok: true, tradeTables: [tb] }).find(x => /3\.3㎡당/.test(x.t)); check('건수를 알 수 없는 단가에는 건수를 붙이지 않음', u && !/건/.test(u.s), u); }

  cur = '③ 순위는 실제 거래';
  const E0 = '20261231', bp = (amt, a) => Math.round(amt * 400 / 121 / a), c36 = L => { const c = Array(36).fill(0); L.forEach(t => { const i = 35 - ((2026 - +String(t[0]).slice(0, 4)) * 12 + 12 - +String(t[0]).slice(4, 6)); if (i >= 0) c[i]++; }); return c.map(x => String.fromCharCode(48 + x)).join(''); };
  const MS = []; for (let i = 35; i >= 0; i--) { const t = 2026 * 12 + 11 - i; MS.push(String(Math.floor(t / 12)) + String(t % 12 + 1).padStart(2, '0')); }
  const unit = (g, dong, apt, band, area, L) => { const s = MS.map(ym => { const x = L.filter(t => String(t[0]).slice(0, 6) === ym).map(t => bp(t[3], t[1])); return x.length ? Math.round(mid(x)) : bp(mid(L.map(t => t[3])), area); }); return [g, dong, apt, band, area, L.length, s, c36(L), '1', 0, null, L.slice().sort((a, b) => b[0] - a[0])]; };
  let seed = 7; const rnd = n => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
  for (let i = 0; i < CODES.length; i++) { const g = CODES[i], U = [], all = [];
    for (let a = 0; a < 7; a++) { const area = [59.9, 84.8, 114.2, 49.5][a % 4], base = 10000 + rnd(90000), L = []; const n = a === 6 ? 1 : 4 + rnd(4); for (let t = 0; t < n; t++) L.push([+add(E0, -rnd(85)), area, 1 + rnd(20), Math.round(base * (0.9 + rnd(25) / 100)), rnd(5) ? 0 : 1, 0]); if (a === 0) L.push([+add(E0, -300), area, 3, base * 3, 0, 0]); all.push(...L.map(t => ({ t, a, apt: `단지${a}` }))); U.push(unit(g, '가동', `단지${a}`, '84㎡대', area, L)); }
    const f = startOf(E0, 3), W = all.filter(x => String(x.t[0]) >= f), ok = W.filter(x => x.a !== 6);
    for (const m of ['hi', 'lo', 'pp']) { const r = R.rank(U, MS, M, { metric: m, n: 5, codes: [g] }), key = t => m === 'pp' ? t[3] / t[1] : t[3], best = ok.slice().sort((x, y) => m === 'lo' ? key(x.t) - key(y.t) : key(y.t) - key(x.t))[0], top = r.rows[0];
      check(`${g} ${IX.sgg[g].name} ${m}: 줄마다 실제 계약 한 건`, r.rows.length && r.rows.every(d => W.some(x => x.apt === d.apt && x.t[3] === d.price && String(x.t[0]) === d.date)), r.rows[0]);
      check(`${g} ${m}: 1위가 실제 최고(최저)`, top && top.apt === best.apt && top.price === best.t[3], { top, best });
      check(`${g} ${m}: 전체 거래 수`, r.deals === W.length, { deals: r.deals, 정답: W.length });
      const C = R.card(r, { name: IX.sgg[g].name }, m, () => ''), fx = F.factsOf('region_rank', { ok: true, value: { head: C.head, rows: C.ex2.map(x => x.join(' — ')), total: r.total }, basis: [C.ex] });
      check(`${g} ${m}: 사실표 — 거래가 이름·전체 거래 수·단지 수 구분`, fx.some(x => /^1위 .*거래가\(실제 계약 한 건\)$/.test(x.t) && /계약/.test(x.s) && F.moneyAt(F.flatMoney(x.v))[0].v === top.price) && fx.some(x => /전체 신고 거래 수/.test(x.t) && num(x.v) === W.length) && !fx.some(x => /전체 거래 수$/.test(x.t) && num(x.v) === r.total), fx.slice(-3)); } }
  /* 원본: 대구 두산위브더제니스(2026.10) — 가운데 값 26억 8,600만 원이라는 거래는 없음 */
  { const L = [[20261018, 170.86, 32, 264000, 0, 0], [20261015, 171.47, 47, 267000, 0, 1], [20261012, 204.07, 5, 249000, 0, 0], [20260912, 204.07, 30, 288000, 0, 0]], r = R.rank([unit('27260', '범어동', '두산위브더제니스', '150㎡ 이상', 204.1, L), unit('27260', '만촌동', '다른단지', '84㎡대', 84.9, [[20261231, 84.9, 3, 50000, 0, 0], [20261201, 84.9, 3, 50000, 0, 0]])], MS, M, { metric: 'hi' }), d = r.rows[0], C = R.card(r, { name: '대구' }, 'hi', () => '수성구');
    check('대구 1위: 실제 계약(최근 3개월 26억 7,000만 원, 2026.10.15 47층)', d && d.price === 267000 && d.date === '20261015' && d.area === 171.47, d); check('카드에 계약일·어림(약) 표시 없음', /26억 7,000만 원/.test(C.ex2[0][1]) && /2026\.10\.15 계약/.test(C.ex2[0][1]) && !/^약 /.test(C.ex2[0][1]), C.ex2[0]); }
  /* 원본: 강남 — 거래 1건이라 순위 규칙에서 빠진 청담동 PH129 195억 원을 숨기지 않음 */
  { const U = [unit('11680', '압구정동', '현대2차', '150㎡ 이상', 198.4, [[20261111, 198.41, 12, 1000000, 0, 0], [20261109, 196.84, 14, 970000, 0, 0]]), unit('11680', '청담동', 'PH129', '150㎡ 이상', 273.9, [[20261228, 273.96, 14, 1950000, 0, 1]])], r = R.rank(U, MS, M, { metric: 'hi' }), C = R.card(r, { name: '강남구' }, 'hi', () => '강남구');
    check('1건뿐이라 뺀 더 비싼 실제 거래를 밝힘', r.rows[0].price === 1000000 && /PH129 전용 273\.96㎡ 195억 원\(2026\.12\.28 계약 14층\)/.test(C.ex), C.ex); }
  { const fx = F.factsOf('region_rank', { ok: true, value: { rows: ['1. 수성구 범어동 가단지 · 전용 84.9㎡ — 약 9억 원 · 전용 3.3㎡당 3,500만 원 (2026년 10월, 최근 6개월 3건)'], total: 9 }, basis: [] }); check('계산값(점수 자료)은 거래가라고 부르지 않음', fx.length && !fx.some(x => /거래가$/.test(x.t)) && /어림 시세/.test(fx[0].t), fx[0]); }
  for (const [t, n] of [['전주 덕진구 상가', 107], ['춘천 토지', 12], ['세종 빌라', 1]]) { const fx = F.factsOf('nonres_rank', { ok: true, value: { head: t, rows: ['1. 가동 — 상가 — 3억 원 — 2026.11.02 계약'], total: n } }); check(`${t}: 순위 줄 수를 '전체 거래 수'라고 하지 않음`, fx.length && !fx.some(x => /^이 기간·범위 전체 거래 수$/.test(x.t)), fx.slice(-1)); }
  /* 큰 금액은 억 단위 글자 · 중간값 건수 */
  for (const k of ['land', 'bldg', 'comm', 'house', 'villa', 'indu']) { const W = world(k, '20261224'); const ia = { house: 7, villa: 7, land: 6 }[k] || 8; W.files['2026'][10][ia] = 67159357; clear();
    const r = await at('2027-01-01', () => withFetch(W, () => V.rangeRun({ k, from: '2026-01-01', code: '11680', region: '강남구', order: 'high' }, Object.assign(W.E, { today: '2027-01-01' })))), v = r.ok && r.value.range, fx = F.factsOf('area_trades', r);
    check(`${k}: 가장 비싼 거래를 읽는 글자로`, v && v.top[0].amt === 67159357 && v.top[0].amt_t === '6,715억 9,357만 원' && fx.some(x => x.v === '6,715억 9,357만 원'), v && v.top[0]);
    const sh = W.files['2026'].filter(x => !(k !== 'house' && k !== 'villa' && (x[k === 'land' ? 7 : 9] & 2))).length; check(`${k}: 중간값 건수는 지분을 뺀 수`, v && v.med_n === sh && /_t/.test(v.use) && /최근 1년/.test(v.use) && !/사용자가 말한 기간\(/.test(v.use), v && { n: v.n, med_n: v.med_n, sh, use: v.use }); }
  /* 수익률 순위와 전세가율 순위는 다른 표 */
  for (const kind of ['apt', 'villa', 'offi']) { const mk = (dong, name, amt, dep, wd, mon) => ({ s: [1, 2, 3].map(i => ({ date: '2026120' + i, dong, name, area: 50, amt })), r: [1, 2, 3].map(i => ({ date: '2026110' + i, dong, name, area: 50, dep, mon: 0, renew: '신규' })).concat([4, 5, 6].map(i => ({ date: '2026110' + i, dong, name, area: 50, dep: wd, mon, renew: '신규' }))) }), X = [mk('가동', '높은전세', 30000, 29000, 1000, 50), mk('나동', '높은월세', 30000, 15000, 1000, 160)];
    const TF = async k => { const rows = [].concat(...X.map(x => /rent/.test(k) ? x.r : x.s)); return { all: [{ date: '20261230' }], rows, gu: '강남구', sd: '서울특별시', dong: '' }; }, E = { today: '2027-01-01', tradesFor: TF };
    const a = await V.leaseStats(kind, { region: '강남구', mode: 'rank' }, E), b = await V.leaseStats(kind, { region: '강남구', mode: 'yield' }, E);
    check(`${kind}: 전세가율 표에 '임대수익률 순위 아님'`, a && /임대수익률 순위 아님/.test(a.tbl.cap) && /높은전세|가동/.test(a.tbl.rows[0][0]), a && a.tbl.cap); check(`${kind}: 수익률 순위는 수익률 순`, b && b.by === 'yield' && /높은월세|나동/.test(b.tbl.rows[0][0]) && /6\.6%|%/.test(b.tbl.rows[0][3]), b && b.tbl);
    const fx = F.factsOf('region_lease', { ok: true, tbl: a && a.tbl }); check(`${kind}: 사실표에 지표 이름(전세가율)이 붙음`, fx.some(x => /전세가율$/.test(x.t) && /%$/.test(x.v)) && !fx.some(x => /%$/.test(x.v) && !/전세가율/.test(x.t)), fx.slice(0, 4)); }

  cur = '④ 금액 역할·제도';
  const sgg = Object.entries(IX.sgg).map(([code, g]) => ({ code, name: g.name, sido: g.sido, short: (IX.sido.find(s => s.name === g.sido) || {}).short })), cx = { sgg, sido: IX.sido, today: '2027-01-01' };
  const D = Object.assign({}, JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/guide/scenarios.json'), 'utf8')), { lex: JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/guide/lexicon.json'), 'utf8')) });
  const AMT = [['1억', 10000], ['3억', 30000], ['2억 5천', 25000], ['8천만원', 8000]], KND = ['아파트', '빌라', '오피스텔', '상가', '주택'];
  for (let i = 0; i < CODES.length; i++) { const g = IX.sgg[CODES[i]], rg = `${(IX.sido.find(s => s.name === g.sido) || {}).short} ${g.name}`, kd = KND[i % 5]; const [w, v] = AMT[i % 4];
    for (const q of [`${rg} ${kd} 대출 ${w} 받아서 30년 갚을 때 월 얼마?`, `${rg} ${kd} 사는데 주담대 ${w} 금리 4%면 이자는?`, `${rg}에서 ${w} 대출받으면 한 달에 얼마 내요?`, `${rg} ${kd} 사려고 ${w} 빌리면 매달 얼마?`]) { const e = G.extract(q, cx), st = G.chatStart(q, D, cx, { m: {}, from: {} }); check(`빌리는 돈: ${q}`, e.money.nloan === v && e.money.price == null && !(st.a && +st.a.price === v), e.money); }
    const q2 = `${rg} 집값 9억인데 대출 ${w} 받으면 월 얼마?`, e2 = G.extract(q2, cx); check(`집값과 대출을 따로: ${q2}`, e2.money.price === 90000 && e2.money.nloan === v, e2.money);
    const q3 = `${rg} 6억 ${kd === '상가' ? '아파트' : kd} 대출 한도 얼마예요?`, e3 = G.extract(q3, cx); check(`한도를 묻는 말의 6억은 집값 그대로: ${q3}`, e3.money.price === 60000 && e3.money.nloan == null, e3.money); }
  [['대출금 3억 집값 5억', { nloan: 30000, price: 50000 }], ['5억 집에 3억 대출', { nloan: 30000, price: 50000 }], ['대출 받아서 3억 집 사면', { price: 30000 }], ['현금 2억 있고 대출 3억 받으면', { cash: 20000, nloan: 30000 }], ['대출 2억 남았어', { dbal: 20000 }], ['대출이 2억 있어요', { dbal: 20000 }], ['기존 대출 3천만원 있어', { dbal: 3000 }], ['전세 3억 대출 얼마나 돼', { dep: 30000 }], ['대출 이자 50만원', { nloan: undefined }]]
    .forEach(([q, w]) => { const m = G.extract(q, cx).money; check(`역할: ${q}`, Object.keys(w).every(k => m[k] === w[k]), m); });
  { const st = G.chatStart('집값 6억인데 대출 3억 받으면 월 얼마', D, cx, { m: {}, from: {} }); check("새로 빌릴 돈만 말했는데 '기존 대출이 있다'고 하지 않음", st.a.price === 60000 && !st.a.debtUnk, st.a); const s2 = G.chatStart('집값 6억인데 기존 대출이 있어요. 대출 한도는?', D, cx, { m: {}, from: {} }); check('기존 대출이 있다고 한 말은 그대로', s2.a.debtUnk === 1, s2.a); }
  for (const q of ['대출 5천은 제외하고 봐줘', '대출 5천은 빼고 계산해줘', '주담대 5천만원은 빼줘', '대출 원금 5천은 포함하지 말고 알려줘']) { const m = G.extract(q, cx).money; check(`빼 달라는 금액: ${q}`, m.excl === 5000 && m.nloan == null, m); }
  for (const w of ['빚이 있어요', '빚이 좀 있는데', '기존 대출이 있어요', '신용대출도 있고요', '다른 대출이 있어요', '마이너스통장이 있어요']) for (const n of ['주담대 3억 받으면', '대출 3억 받으면', '3억 대출받으면', '']) { const q = `집값 6억 연봉 8천이고 ${w}. ${n} 대출 한도는?`, a = G.chatStart(q, D, cx, { m: {}, from: {} }).a; check(`기존 빚이 있다는 말은 남김: ${q}`, a.debtUnk === 1, a); }
  for (const n of ['주담대 3억 받으면', '대출 3억 받으면', '3억 대출받으면', '주택담보대출 2억 5천 받으면', '융자 1억 받으면']) { const q = `집값 6억 연봉 8천인데 ${n} 월 얼마?`, a = G.chatStart(q, D, cx, { m: {}, from: {} }).a; check(`새로 빌릴 돈만: ${q}`, !a.debtUnk, a); }
  for (const t of ['주담대 2억을 받은 상태예요', '주담대 2억 받았는데', '대출 2억을 이미 받았어요', '2억 대출받은 상태예요', '2억 대출이 있어요', '대출 2억 갚고 있어요', '대출 2억 쓰고 있는데', '작년에 2억 빌렸어요', '융자 2억 받아 뒀어요', '대출 2억 실행됐고', '대출이 2억 남아 있어요']) { const q = `집값 6억 연봉 8천이고 ${t}. 대출 한도는?`, e = G.extract(q, cx).money, a = G.chatStart(q, D, cx, { m: {}, from: {} }).a; check(`이미 받은 대출: ${q}`, e.dbal === 20000 && e.nloan == null && e.price === 60000 && a.debtUnk === 1, { e, debtUnk: a.debtUnk }); }
  for (const t of ['대출 2억 받았을 때', '대출 2억 받았다면', '대출 2억 받은 다음 30년 갚으면', '대출 2억 끼고 사면', '2억 대출받았다고 치면', '대출 2억을 받을 예정인데']) { const q = `집값 6억 연봉 8천인데 ${t} 월 얼마?`, e = G.extract(q, cx).money, a = G.chatStart(q, D, cx, { m: {}, from: {} }).a; check(`새로 빌릴 돈(가정): ${q}`, e.nloan === 20000 && e.dbal == null && !a.debtUnk, { e, debtUnk: a.debtUnk }); }
  for (const q of ['임대차 3법이 뭐였죠?', '전월세신고제가 뭐예요', '전월세신고제 언제부터 시행됐어요?', '임대차 신고제 시행일', '전월세상한제가 뭐야']) { const r = G.infoAnswer(q, { tool: true }), s = JSON.stringify(r || ''); check(`시행일: ${q}`, r && /전월세신고제는 2021년 6월 1일/.test(s) && /2020년 7월 31일/.test(s) && !/7~8월/.test(s), r && r.ex); }
  for (const q of ['청약 가점은 어떻게 매겨져요?', '청약 가점 계산법 알려줘', '청약 가점 점수표', '가점제가 뭐예요?']) { const r = G.infoAnswer(q, { tool: true }), s = JSON.stringify(r || ''); check(`가점표: ${q}`, r && /32점/.test(s) && /35점/.test(s) && /17점/.test(s) && /84점/.test(s), r); }

  let ok = 0, bad = 0; for (const k of Object.keys(sec).sort()) { console.log(`${k}: ${sec[k].ok} 통과 · ${sec[k].bad} 실패`); ok += sec[k].ok; bad += sec[k].bad; }
  console.log(`asst-numbers: ${ok} 통과 · ${bad} 실패(시·군·구 ${CODES.length}곳)`); if (bad) process.exitCode = 1;
})().catch(e => { console.log('시험 중단', e); process.exitCode = 1; });
