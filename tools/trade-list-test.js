/* calc #411 최근 거래 공용 목록 시험: node tools/trade-list-test.js
   종류마다 공개 파일과 같은 모양의 작은 자료 → 최근 5건·3.3㎡당·평·중간값·기간별 거래 수·전체 목록 주소를 원자료에서 다시 계산해 맞춰 봄.
   반대 시험: 순서 뒤집힘·평/㎡ 섞임·직거래가 중간값에 섞임·전세/월세 섞임·청약 답에 거래 표·토지 자동 표 없음·잘못된 주소. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path'), fs = require('node:fs'), vm = require('node:vm');
const L = require('../assets/trade-list.js');
const HY = require('../assets/assistant-hybrid.js');
const AT = require('../assets/assistant-tools.js');
const AD = require('../assets/asst-data-tools.js');
let n = 0; const fails = [];
async function check(name, fn) { try { await fn(); n++; console.log('통과: ' + name); } catch (e) { fails.push(name); console.log('실패: ' + name + ' — ' + (e && e.message)); } }
const PY = 3.305785, U = (amt, a) => Math.round(amt * PY / a), P = a => Math.round(a / PY * 10) / 10;

/* ---------- 공개 파일 모양 그대로의 작은 자료(2026-12-19 공개본 강남구 표본 모양) ---------- */
const apt = { units: [['11680', '역삼동', '테스트아파트', '84㎡대', 84.9, 50, [], '', '700', 0, 0,
  [[20251001, 84.97, 3, 200000, 0, 0], [20261120, 84.97, 12, 250000, 0, 1], [20261105, 84.5, 7, 240000, 1, 0], [20261020, 84.97, 9, 245000, 0, 0], [20260901, 84.97, 2, 230000, 2, 0], [20260815, 84.97, 5, 235000, 0, 0], [20260701, 84.97, 15, 228000, 0, 0]]],
  ['11680', '대치동', '다른아파트', '59㎡대', 59.9, 10, [], '', '1', 0, 0, [[20261125, 59.9, 3, 180000, 0, 0]]]] };
const offi = { units: [{ d: '역삼동', j: '719-24', n: '테스트오피스텔', a: 17.6, t: [[20261025, 17.57, 6, 19000, 0, 0], [20261008, 17.57, 18, 20000, 0, 0], [20260727, 17.57, 11, 20600, 0, 1], [20260704, 17.57, 14, 21200, 1, 0]] }] };
const villaH = { hm: '201001', to: '202612', ta: { '역삼동|1|가빌라': [[20261130, 28.79, 2, 46000, 0], [20261101, 28.79, 3, 45000, 1], [20250101, 30, 1, 30000, 0]], '역삼동|2|나빌라': [[20261115, 50, 4, 60000, 0]] } };
const villaB = { b: [{ d: '역삼동', j: '1', n: '가빌라', tr: [['20261130', 46000, 28.79, 16.5, '2'], ['20261101', 45000, 28.79, 16.5, '3'], ['20261101', 45000, 28.79, 17, '3']] }, { d: '역삼동', j: '2', n: '나빌라', tr: [['20261115', 60000, 50, 25, '4']] }] };
const house = { nm: '강남구', rt: [['20261111', '역삼동', '다가구', '7**', 475.8, 194.4, '1997', 470000, '중개거래'], ['20261106', '논현동', '다가구', '1**', 623.3, 276.9, '2001', 500000, '중개거래'], ['20261001', '역삼동', '단독', '6**', 120, 100, '1980', 200000, '직거래']],
  rr: [['20261130', '대치동', '다가구', 25.0, 300, 90, '신규'], ['20261130', '삼성동', '다가구', 50.0, 30000, 0, '갱신']] };
const comm = { tr: { c: [[20261130, '신사동', '514-8', '제2종근린생활', '제3종일반주거', 160.72, null, 3, 330000, 0, 1986], [20261127, '수서동', '724', '업무', '일반상업', 39.55, null, 17, 25150, 1, 2000], [20261119, '신사동', '579-3', '제1종근린생활', '제3종일반주거', 7.76, null, 2, 16680, 3, 2005]],
  g: [[20261124, '논현동', '1**', '제2종근린생활', '제2종일반주거', 650.52, 306.5, null, 750000, 0, 1995], [20261119, '신사동', '6**', '제1종근린생활', '제3종일반주거', 920.87, 364.6, null, 1853546, 1, 1989]] } };
const presale = { rt: [['20261027', '개포동', '테스트퍼스티어', '660-1', 172.0, '13', 590000, '입', '중개거래'], ['20261020', '개포동', '테스트퍼스티어', '660-1', 60.0, '24', 287000, '분', '직거래']] };
const rent = { units: [['역삼동', '테스트아파트', '84㎡대', '700', 84.9, 10, 10, [], [], [], [[20261009, 84.97, 13, 20000, 165, 1, '26.10~28.10', 20000, 220], [20261003, 84.97, 1, 60000, 0, 1, '26.11~28.11', 80000, null], [20260922, 84.97, 9, 40000, 0, 0, '26.09~28.09', null, null]], {}]] };
const vrent = { units: [['일원동', '청솔빌리지', '59㎡대', '739', 59.8, 132, 71, [], [], [], [[20261130, 59.75, 2, 60900, 0, 1, '27.01~29.01', 58000, null], [20261128, 59.75, 3, 1000, 70, 0, '', null, null]]]] };

(async () => {
  await check('아파트: 최근 계약일 먼저(뒤섞인 원자료) · 전용㎡(평) · 3.3㎡당 = 금액×3.305785÷전용㎡', () => {
    const r = L.rowsOf('apt', apt);
    assert.deepEqual(r.map(x => x.date).slice(0, 3), ['20261125', '20261120', '20261105']);
    for (let i = 1; i < r.length; i++) assert(r[i - 1].date >= r[i].date, '순서');
    const t = r.find(x => x.date === '20261120'), c = L.cells('apt', t);
    assert.equal(c[2], `전용 84.97㎡(${P(84.97)}평)`); assert.equal(c[2], '전용 84.97㎡(25.7평)');   // 확인 못 한 평형은 전용면적만(12/25 전체 점검)   // 평형 파일 없으면 짐작하지 않음
    assert.equal(c[3], '25억 원'); assert.equal(c[4], '-'); assert.equal(c[5], L.won(U(250000, 84.97))); assert.equal(U(250000, 84.97), 9726);
    /* 반대: 평으로 나누면 안 됨(25.7평 → 3.3㎡당 9,727만이 아니라 3억대가 나오는 실수) */
    assert.notEqual(L.unit(250000, 25.7), U(250000, 84.97));
    assert.equal(L.cells('apt', r.find(x => x.date === '20261105'))[6], '직거래');
    assert.equal(L.cells('apt', r.find(x => x.date === '20260901'))[6], '미확인');   // 구분 2(빈칸)는 모름
  });
  await check('아파트 평형(대표 12/20 13:12): 평형 먼저 · 평당가 평형(공급) 기준·전용 기준 둘 다 — 원자료에서 다시 계산', () => {
    /* 엔진 supply/{구}.json 모양: [거래 전용, 공급, 대장 전용, 호 수] */
    L.setSupply('11680', { u: { '역삼동|700|테스트아파트': [[84.97, 112.4, 84.97, 100]], '대치동|1|다른아파트': [[59.9, 84.75, 59.9, 30]] } });
    try {
      const r = L.rowsOf('apt', apt), t = r.find(x => x.date === '20261120'), c = L.cells('apt', t);
      assert.deepEqual(L.head('apt').slice(2, 6), ['평형 · 전용㎡(평)', '거래가', '평형(공급) 기준 3.3㎡당', '전용 기준 3.3㎡당']);
      assert.equal(t.sup, 112.4);
      assert.equal(c[2], `${Math.round(112.4 / PY)}평형 · 공급 112.4㎡ · 전용 84.97㎡(${P(84.97)}평)`); assert.equal(c[2], '34평형 · 공급 112.4㎡ · 전용 84.97㎡(25.7평)');
      assert.equal(L.pyeong(109.47), '33평형'); assert.equal(L.pyeong(111.52), '34평형'); assert.equal(L.supTxt(109.47), '공급 109.5㎡');   // 정수 반올림(33.11→33, 33.73→34)
      assert.equal(c[4], L.won(U(250000, 112.4))); assert.equal(U(250000, 112.4), 7353);      // 평형(공급) 기준 = 금액 × 3.305785 ÷ 공급㎡
      assert.equal(c[5], L.won(U(250000, 84.97))); assert.equal(U(250000, 84.97), 9726);      // 전용 기준
      /* 반대 시험: 두 기준이 바뀌면 안 됨(공급이 더 크니 평형 기준이 더 낮음) · 평형에 전용평(25.7)을 쓰면 안 됨 · 평으로 나누면 안 됨 */
      assert(U(250000, 112.4) < U(250000, 84.97)); assert.notEqual(c[4], c[5]);
      assert(!c[2].includes('25.7평형') && !c[2].includes('26평형')); assert(!c[2].startsWith('전용'));
      assert.notEqual(L.unit(250000, 33 * PY), U(250000, 109.47));   // 평형 글자(33평형 = 109.47㎡ 반올림)로 나누지 않고 공급㎡ 그대로
      assert.notEqual(L.unit(250000, 34), U(250000, 112.4));
      /* 면적이 다른 타입(84.5)은 평형 확인 중 — 가까운 타입으로 잇지 않음 */
      const c2 = L.cells('apt', r.find(x => x.date === '20261105'));
      assert.equal(c2[2], '전용 84.5㎡(25.6평)'); assert.equal(c2[4], '-');
      /* 기간별 표: 평형 기준 중간값은 공급면적 확인된 거래로(직거래 포함 — 대표 지시 12/21) */
      const rr = L.filter(r, { name: '테스트' }), st = L.statsTable('apt', rr, { g: '11680' });
      assert.deepEqual(st.head, ['기간(계약일)', '거래 수', '거래가 중간값', '평형(공급) 기준 3.3㎡당 중간값', '전용 기준 3.3㎡당 중간값']);
      const y1 = rr.filter(x => x.date >= L.periodFrom('20261120', 12) && x.amt);
      const sw = y1.filter(x => x.sup).map(x => U(x.amt, x.sup)), ew = y1.map(x => U(x.amt, x.area));
      assert.equal(st.rows[3][3], L.won(L.med(sw)) + (sw.length < y1.length ? `\n평형 확인 ${sw.length}건` : ''));   // 1년 줄(맨 아래 — 1개월이 맨 위)
      assert.equal(st.rows[3][4], L.won(L.med(ew)));
      assert(st.note.startsWith(L.PYEONG_SAY));
      const tb = L.table('apt', rr, { g: '11680' });
      assert(tb.note.startsWith(L.PYEONG_SAY) && tb.note.includes('평형(공급) 기준 3.3㎡당 중간값') && tb.note.includes('건축물대장'));
      assert.equal(tb.note.split(L.PYEONG_SAY).length - 1, 1);   // 표마다 한 번만
      /* 다른 단지 이름·지번이면 잇지 않음 */
      assert.equal(L.supOf('11680', '역삼동', '701', '테스트아파트', 84.97), null); assert.equal(L.supOf('11650', '역삼동', '700', '테스트아파트', 84.97), null);
    } finally { L.setSupply('11680', null); }
  });
  await check('시세 창(price-sheet) 거래 표도 평형 먼저 · 평형 기준 평당·전용 기준 3.3㎡당 · 확인 못 하면 전용면적만', () => {
    const PS = require('../assets/price-sheet.js'), u = apt.units[0];
    PS.SUPX['11680'] = { u: { '역삼동|700|테스트아파트': [[84.97, 112.4, 84.97, 100]] } };
    try {
      const h = PS.tradesHtml(u, ['202611'], { show: 10 }).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
      assert(h.includes('34평형 공급 112.4㎡ · 전용 84.97㎡(25.7평)')); assert(h.includes('평형은 건축물대장 공급면적 기준이라 분양 때 부르던 평형과 1평 안팎 다를 수 있어요.')); const MK = v => { const e = Math.floor(v / 10000), r = v % 10000; return e ? `${e}억${r ? ' ' + r.toLocaleString() + '만' : ''}` : `${r.toLocaleString()}만`; }; assert(h.includes(`평형 기준 3.3㎡당 ${MK(U(250000, 112.4))}`)); assert(h.includes(`전용 기준 3.3㎡당 ${MK(U(250000, 84.97))}`));
      assert(h.includes('전용 84.5㎡') && !h.includes('평형 확인 중'));          // 다른 면적은 짐작하지 않음
      assert(h.includes('3.3㎡당 가격은 보통 평형(공급면적)으로 말해요.'));
      assert.equal(PS.supAt(u, 84.97), 112.4); assert.equal(PS.supAt(u, 84.9), null);
    } finally { delete PS.SUPX['11680']; }
  });
  await check('아파트: 중간값은 직거래 포함(대표 지시 12/21 모든 거래 그대로) · 건수·기간(가장 최근 계약일부터 센 창 — 기간표와 같은 날짜, 공통 규칙 14-1-2) · 최근 5건', () => {
    const r = L.filter(L.rowsOf('apt', apt), { name: '테스트' }), t = L.table('apt', r, { g: '11680', gu: '강남구', dong: '역삼동', name: '테스트아파트' });
    /* 기본 기간 = 가장 최근 계약(2026.11.20)부터 1년 → 2025.10.01 거래는 빠짐 */
    const inYr = r.filter(x => x.date >= L.periodFrom('20261120', 12));
    assert.equal(L.periodFrom('20261120', 12), '20251121');
    assert.equal(t.rows.length, 5); assert.equal(t.rows[0][0], '2026.11.20');
    const ok = inYr.map(x => x.amt).sort((a, b) => a - b);
    assert.equal(t.sum.med, ok.length % 2 ? ok[(ok.length - 1) / 2] : Math.round((ok[ok.length / 2 - 1] + ok[ok.length / 2]) / 2));
    assert.equal(t.sum.mn, 6); assert.equal(t.sum.nd, 1); assert.equal(t.sum.n, 6);
    assert(t.note.includes('2025.11.21~2026.11.20 계약')); assert(!t.note.includes('2026.07.01~')); assert(t.note.includes('6건, 직거래 1건 포함')); assert(!t.note.includes('직거래 1건 제외')); assert(!/실시간/.test(t.note));
    assert(t.note.includes('전용면적(집 안 실제 사용 면적)'));
    assert(t.href.startsWith('trades/?k=apt&g=11680&gu=')); assert(L.HREF_RE.test(t.href)); assert(t.href.includes('&from=20251121'));
    assert.equal(t.label, '최근 거래 더 보기 (6건)');
  });
  await check('기간별 거래 수: 1개월·3개월·6개월·1년 순(대표 12/24 22:17 — 짧은 기간부터, 1개월만 펼침) · 기준일 포함, 달력 N개월 전 다음 날부터', () => {
    const r = L.filter(L.rowsOf('apt', apt), { name: '테스트' }), s = L.statsTable('apt', r, {});
    assert.deepEqual(s.rows.map(x => x[0]), ['최근 1개월\n2026.10.21~11.20', '최근 3개월\n2026.08.21~11.20', '최근 6개월\n2026.05.21~11.20', '최근 1년\n2025.11.21~2026.11.20']);
    assert.deepEqual(s.rows.map(x => x[1]), ['2건\n직거래 1건 포함', '4건\n직거래 1건 포함', '6건\n직거래 1건 포함', '6건\n직거래 1건 포함']);
    assert.equal(s.fold, 1); assert.equal(s.foldLabel, '다른 기간 보기(3개월·6개월·1년)'); assert.equal(s.pick, null);   // 지역 이름이 없으면 기간 고르기 단추 없음
    assert(s.note.includes('2026년 11월 20일'));
    assert.equal(L.periodFrom('20260331', 1), '20260301');   // 월말 보정(2월 28일 다음 날)
  });
  await check('오피스텔: 신고가(t[4])와 직거래(t[5]) 칸을 바꿔 읽지 않음', () => {
    const r = L.rowsOf('offi', offi);
    assert.equal(r.find(x => x.date === '20260727').direct, 1); assert.equal(r.find(x => x.date === '20260704').direct, 0); assert.equal(r.find(x => x.date === '20260704').hi, 1);
    const c = L.cells('offi', r[0]); assert.equal(c[1], '테스트오피스텔 · 역삼동 · 6층'); assert.equal(c[4], L.won(U(19000, 17.57)));
  });
  await check('빌라: 전용·대지권 3.3㎡당 따로 · 대지권은 계약이 정확히 맞을 때만(충돌하면 미확인)', () => {
    const r = L.rowsOf('villa', villaH, villaB);
    const a = r.find(x => x.date === '20261130'); assert.equal(a.land, 16.5);
    const c = L.cells('villa', a); assert.equal(c[4], L.won(U(46000, 28.79))); assert.equal(c[5], L.won(U(46000, 16.5)));
    assert.equal(r.find(x => x.date === '20261101').land, null);   // 같은 계약에 대지권 두 값 → 추정 안 함
    assert.equal(L.cells('villa', r.find(x => x.date === '20261101'))[5], '미확인');
    assert.equal(L.head('villa')[5], '대지권 3.3㎡당');
  });
  await check('단독·다가구: 연면적·대지면적 기준 단가 따로, 구 전체 최근 30건 한계 안내', () => {
    const r = L.rowsOf('house', house), c = L.cells('house', r[0]);
    assert.equal(c[2], `194.4㎡(${P(194.4)}평)`); assert.equal(c[3], `475.8㎡(${P(475.8)}평)`);
    assert.equal(c[5], L.won(U(470000, 194.4))); assert.equal(c[6], L.won(U(470000, 475.8)));   // 대지 기준이 먼저(대표 12/20 10:34), 연면적은 참고
    assert.equal(L.cells('house', r.find(x => x.date === '20261001'))[7], '직거래');
    const big = { rt: Array.from({ length: 30 }, () => house.rt[0]) }, t = L.table('house', L.rowsOf('house', big), { g: '11680' });
    assert(t.note.includes('최근 30건 안에서'));
    const big2 = { rt: Array.from({ length: 30 }, (_, i) => ['202611' + String(30 - i).padStart(2, '0'), '역삼동', '다가구', '1', 100, 50, '2000', 100000, '중개거래']) }, st = L.statsTable('house', L.rowsOf('house', big2), {});
    assert.equal(st.rows[3][1], '30건 이상\n공개 목록 한도'); assert.equal(st.rows[3][2], '-'); assert(st.note.includes('다 세지 못해요'));   // 반대: 한도에 걸린 기간을 실제 건수처럼 쓰지 않음
    assert.equal(L.head('house')[5], '대지 3.3㎡당'); assert.equal(L.head('house')[6], '연면적 3.3㎡당(참고)');
  });
  await check('상가(구분)·건물(통건물): 표시 비트(1 직거래·2 지분·4 신고가) · 중간값에서 지분만 뺌(직거래 포함 — 대표 지시 12/21)', () => {
    const c = L.rowsOf('comm', comm), g = L.rowsOf('bldg', comm);
    assert.equal(c.length, 3); assert.equal(g.length, 2);
    const x = c.find(r => r.date === '20261119'); assert.equal(x.direct, 1); assert.equal(x.share, 1);
    assert.equal(L.cells('comm', x)[5], '직거래 · 지분');
    const s = L.summary('comm', c); assert.equal(s.mn, 2); assert.equal(s.nd, 2); assert.equal(s.med, Math.round((330000 + 25150) / 2));
    assert.equal(L.cells('bldg', g[0])[5], L.won(U(750000, 306.5))); assert.equal(L.cells('bldg', g[0])[6], L.won(U(750000, 650.52)));
    assert.equal(L.statsTable('bldg', g, {}).head[3], '대지면적 3.3㎡당 중간값');
    assert.equal(L.KINDS.bldg.basis, '연면적'); assert.equal(L.KINDS.comm.basis, '전용면적');
  });
  await check('분양권·입주권: 구분 표시 · 전용 3.3㎡당', () => {
    const r = L.rowsOf('presale', presale); assert.equal(L.cells('presale', r[0])[5], '중개거래 · 입주권'); assert.equal(L.cells('presale', r[1])[5], '직거래 · 분양권');
    assert.equal(L.cells('presale', r[0])[4], L.won(U(590000, 172)));
  });
  await check('전월세: 보증금·월세 따로, 신규/갱신 표시, 전세·월세 중간값 섞지 않음', () => {
    const r = L.rowsOf('rent', rent), c = L.cells('rent', r[0]);
    assert.deepEqual(c.slice(3), ['2억 원', '165만 원', '갱신']);
    assert.equal(L.cells('rent', r.find(x => x.date === '20261003'))[4], '없음(전세)');
    const s = L.summary('rent', r); assert.equal(s.jn, 1); assert.equal(s.jmed, 40000); assert.equal(s.jmedA, 50000); assert.equal(s.wn, 0); assert.equal(s.wnA, 1); assert.equal(s.wmonA, 165);   // 대표값 = 신규 계약(이 월세 1건은 갱신 → 참고 칸만, 메인 12/27 rep-core rentRep 규칙)
    assert.equal(s.basis, '신규 계약'); assert.equal(s.jnA, 2);
    assert.equal(L.filter(r, { deal: 'j' }).length, 2); assert.equal(L.filter(r, { deal: 'w' }).length, 1);
    const v = L.rowsOf('vrent', vrent); assert.equal(v.length, 2); assert.equal(L.cells('vrent', v[1])[5], '신규');
    const h = L.rowsOf('hrent', house); assert.equal(L.cells('hrent', h.find(x => x.dong === '삼성동'))[5], '갱신');
    assert(!L.head('rent').includes('거래가'));
  });
  await check('거르기: 동·이름·면적·직거래 빼기', () => {
    const r = L.rowsOf('apt', apt);
    assert.equal(L.filter(r, { dong: '대치동' }).length, 1); assert.equal(L.filter(r, { amin: 80, amax: 90 }).length, 7); assert.equal(L.filter(r, { amax: 60 }).length, 1);
    assert.equal(L.filter(r, { direct: 'x' }).length, 7);
  });
  await check('전체 목록 주소: 허용 모양만(이상한 값·스크립트 주입 없음)', () => {
    assert.equal(L.href('apt', { g: '1168' }), ''); assert.equal(L.href('nope', { g: '11680' }), ''); assert.equal(L.href('land', { g: '11680' }), 'trades/?k=land&g=11680');   // 토지 개별 목록 공개(calc #454)
    const h = L.href('rent', { g: '11680', gu: '강남구', dong: '역삼동', amin: 84.5, amax: 84.97, from: '20251121' });
    assert.equal(h, 'trades/?k=rent&g=11680&gu=' + encodeURIComponent('강남구') + '&d=' + encodeURIComponent('역삼동') + '&a=84.5-84.97&from=20251121'); assert(L.HREF_RE.test(h));   // 면적 소수 그대로(12/28 #934 — 올림하면 화면 건수가 비서와 달라짐)
    { const EP = 1e-6, q1 = L.areaQ(55, 65 - EP); assert.equal(q1, 'a=55-65&ae=u'); const b = L.areaIn('55-65', 'u'); assert(b.amin === 55 && b.amax < 65 && b.amax > 64.9999); assert.equal(L.areaQ(60 + EP, 0), 'a=60-&ae=l'); assert.equal(L.areaIn('55-65', null).amax, 65); assert.equal(L.areaIn('301-', '').amin, 301); assert.equal(L.areaIn('x-1', ''), null);
      assert(L.HREF_RE.test(L.href('apt', { g: '11680', amin: 60 + EP, amax: 85 }))); assert(!L.HREF_RE.test('trades/?k=apt&g=11680&a=55-65&ae=x')); }
    assert(!L.HREF_RE.test('trades/?k=apt&g=11680&d="><script>'));
    assert(AD.AUX_RE.test('price/11680') && AD.AUX_RE.test('rent/o/11680') && AD.AUX_RE.test('presale/11680') && !AD.AUX_RE.test('rent/q/11680') && !AD.AUX_RE.test('price/../x'));
  });
  await check('답 화면: 표 두 개(기간별·최근 5건)와 [최근 거래 더 보기] 링크', () => {
    const r = L.rowsOf('offi', offi), G = L.groups('offi', r, { g: '11680', gu: '강남구', dong: '역삼동' });
    const esc = x => String(x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const G2 = G.map(x => Object.assign({}, x)); G2[1].href = L.href('offi', { g: '11680', dong: '역삼동' }); G2[1].label = '최근 거래 더 보기 (4건)';
    const html = HY.html({ kind: 'ai', t: '오피스텔 시세 답', tradeTables: G2 }, { esc, href: u => '../' + u });
    assert(html.includes('기간별 거래 수')); assert(html.includes('전용 3.3㎡당')); assert(html.includes('../trades/?k=offi&amp;g=11680'));
    assert(html.includes('최근 거래 더 보기 (4건)')); assert(html.includes('asst_trade_all'));
    const bad = HY.html({ kind: 'ai', t: 'x', tradeTables: [Object.assign({}, G2[1], { href: 'https://evil.example/' })] }, { esc, href: u => '../' + u });
    assert(!bad.includes('evil.example'));
  });
  /* 자동 덧붙임: 종류·지역이 정해진 도구 결과 → 공개 파일로 표(AI 호출 없음) */
  const ix = { sido: [{ id: 's00', name: '서울특별시', short: '서울' }], sgg: { '11680': { name: '강남구', sido: '서울특별시' }, '11650': { name: '서초구', sido: '서울특별시' } } };
  const files = { 'offi/11680': offi, 'house/11680': house, 'comm/11680': comm, 'presale/11680': presale, 'price/11680': apt, 'villa/h/11680': villaH, 'villa/11680': villaB };
  const loaded = []; const E = { ix, loadAux: async p => { loaded.push(p); return files[p] || null; } };
  await check('자동 덧붙임: 거래량(오피스텔 강남구) → 오피스텔 표 · 청약 답이면 안 붙임 · 토지면 안 붙임', async () => {
    const tt = await HY._autoTrades([{ tool: 'trade_volume', args: { kind: 'off', region: '강남구' }, r: { ok: true } }], E);
    assert(tt && tt.length === 2); assert(tt[1].cap.includes('오피스텔')); assert.equal(tt[1].rows.length, 4); assert(loaded.includes('offi/11680'));
    assert.equal(await HY._autoTrades([{ tool: 'trade_volume', args: { kind: 'off', region: '강남구' }, r: { ok: true } }, { tool: 'cy_scores', args: {}, r: { ok: true } }], E), null);
    assert.equal(await HY._autoTrades([{ tool: 'trade_volume', args: { kind: 'land', region: '강남구' }, r: { ok: true } }], E), null);
    assert.equal(await HY._autoTrades([{ tool: 'trade_volume', args: { kind: 'off', region: '서울' }, r: { ok: true } }], E), null);   // 시·도 전체는 안 붙임
    const b = await HY._autoTrades([{ tool: 'nonres_rank', args: { kind: 'building', region: '강남구' }, r: { ok: true } }], E); assert.equal(b[1].head[5], '대지 3.3㎡당');
    const h = await HY._autoTrades([{ tool: 'nonres_rank', args: { kind: 'house', region: '강남구', dong: '역삼동' }, r: { ok: true } }], E); assert(h[1].rows.every(x => x[1].includes('역삼동')));
  });
  await check('단지 시세(recent_trades): 같은 평형 최근 5건·기간별 표·전체 목록 주소(같은 단지·평형 면적)', async () => {
    const M = require('../assets/mine-core.js'), A = require('../assets/ask-core.js');
    const months = []; for (let y = 2023, m = 12; months.length < 36; m++) { if (m > 12) { m = 1; y++; } months.push(String(y) + String(m).padStart(2, '0')); }
    const u = apt.units[0].slice(); u[6] = Array(36).fill(9000); u[7] = '';
    const r = await AT.TOOLS.recent_trades.run({ danji: { code: '11680', dong: '역삼동', apt: '테스트아파트', jibun: '700' } }, { loadUnits: async () => [u], M, A, months, dataAt: '2026-12-19' }).catch(e => ({ err: e.message }));
    assert(r && r.ok, JSON.stringify(r).slice(0, 200)); assert(Array.isArray(r.tradeTables) && r.tradeTables.length === 2);
    assert.equal(r.tradeTables[1].rows.length, 5); assert(r.tradeTables[1].cap.includes('84㎡대 아파트'));
    assert(/^trades\/\?k=apt&g=11680&d=.+&n=.+&a=84\.5-84\.97&from=\d{8}(&to=\d{8})?$/.test(r.tradeTables[1].href), r.tradeTables[1].href);
  });
  await check('공용 전체 목록 화면: 같은 모듈·거르기 칸·50건씩·휴대폰 카드형·비서 주소 직접 링크 없음', () => {
    const f = fs.readFileSync(path.join(__dirname, '../trades/index.html'), 'utf8');
    for (const k of ['T.rowsOf(k, D[0], D[1])', 'T.statsTable(', "id=\"fDong\"", "id=\"fArea\"", "id=\"fPer\"", "id=\"fDeal\"", "id=\"fDir\"", 'more(50)', '@media(max-width:640px)', 'data-l', 'T.periodFrom(latest']) assert(f.includes(k), k);
    assert(!/assistant\//.test(f)); assert(!/실시간/.test(f));
  });
  await check('공용 전체 목록 화면 실제 코드 실행(모의 DOM): 동 고정·기간 주소 그대로·더 보기·전세만 거르기', async () => {
    const f = fs.readFileSync(path.join(__dirname, '../trades/index.html'), 'utf8'), script = f.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
    const els = {};
    function node(tag) { return { tag, children: [], hidden: false, textContent: '', innerHTML: '', value: '', checked: false, className: '', options: [{}, {}, {}, { hidden: false }], firstChild: null, attrs: {},
      appendChild(x) { if (x.tag === 'fragment') this.children.push(...x.children); else this.children.push(x); return x; }, insertBefore(x) { this.children.unshift(x); return x; }, setAttribute(k, v) { this.attrs[k] = v; }, addEventListener(k, fn) { this['on' + k] = fn; } }; }
    const big = { units: [['역삼동', '큰단지', '84㎡대', '1', 84, 0, 0, [], [], [], Array.from({ length: 130 }, (_, i) => [20261130 - (i % 28), 84.9, 3, 50000 + i, i % 3 ? 0 : 100, 0, '', null, null]), {}]] };
    const doc = { getElementById: id => els[id] || (els[id] = node(id)), createElement: t => node(t), createDocumentFragment: () => node('fragment') };
    els.fDong = node('select'); els.fDong.children = [];
    const ctx = { window: { JDJ_TLIST: L }, document: doc, location: { search: '?k=rent&g=11680&gu=강남구&d=역삼동&from=20251201', pathname: '/jangdaejang-calc/trades/' }, URLSearchParams, history: { length: 1 },
      fetch: async u => ({ ok: true, json: async () => (u.endsWith('rent/11680.json') ? big : null) }), setTimeout, clearTimeout, console };
    ctx.window.JDJ_TLIST = L; await vm.runInNewContext(script, ctx); await new Promise(r => setTimeout(r, 20));
    assert.equal(els.ttl.textContent, '강남구 역삼동 아파트 전월세 최근 실거래');
    assert.equal(els.fPer.value, 'q'); assert(els.lDeal.hidden === false);
    assert.equal(els.rows.children.length, 50); assert.equal(els.count.textContent, '50 / 130건 표시');
    els.more.onclick(); assert.equal(els.rows.children.length, 100);
    els.fDeal.value = 'j'; els.fDeal.onchange(); const jn = 130 - Math.ceil(130 / 3); assert.equal(els.count.textContent, `50 / ${jn}건 표시`);
    assert(els.sum.innerHTML.includes('전세 보증금 중간값'));
  });
  /* 12/28 #934 — 내 비서가 준 면적 주소를 실제 화면 코드로 열었을 때 건수가 같음(59㎡대 55 이상 65 미만 7건 · 예전 a=55-65 주소는 끝 포함 8건) */
  await check('공용 전체 목록 화면: 면적 주소(a·ae) — 비서와 같은 경계로 거름', async () => {
    const f = fs.readFileSync(path.join(__dirname, '../trades/index.html'), 'utf8'), script = f.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
    const areas = [9, 10, 16, 45, 54.9, 55, 58, 59, 59.5, 59.99, 60, 64.99, 65, 70, 80, 84, 85, 90, 100, 150, 200, 301];
    const run = async (extra) => { const els = {}, node = tag => ({ tag, children: [], hidden: false, textContent: '', innerHTML: '', value: '', checked: false, className: '', options: [{}, {}, {}, { hidden: false }], firstChild: null, attrs: {},
        appendChild(x) { if (x.tag === 'fragment') this.children.push(...x.children); else this.children.push(x); return x; }, insertBefore(x) { this.children.unshift(x); return x; }, setAttribute(k, v) { this.attrs[k] = v; }, addEventListener(k, fn) { this['on' + k] = fn; } });
      const doc = { getElementById: id => els[id] || (els[id] = node(id)), createElement: t => node(t), createDocumentFragment: () => node('fragment') };
      const data = { units: [['역삼동', '큰단지', '84㎡대', '1', 84, 0, 0, [], [], [], areas.map((a, i) => [20261118, a, 3, 50000 + i, 0, 0, '', null, null]), {}]] };
      await vm.runInNewContext(script, { window: { JDJ_TLIST: L }, document: doc, location: { search: '?k=rent&g=11680&gu=강남구&d=역삼동' + extra + '&from=20251201', pathname: '/jangdaejang-calc/trades/' }, URLSearchParams, history: { length: 1 }, fetch: async u => ({ ok: true, json: async () => (u.endsWith('rent/11680.json') ? data : null) }), setTimeout, clearTimeout, console });
      await new Promise(r => setTimeout(r, 20)); return { n: els.rows.children.length, opt: els.fArea.children[0] && els.fArea.children[0].textContent }; };
    const Q = (lo, hi) => '&' + L.areaQ(lo, hi), E = 1e-6;
    assert.deepEqual(await run(Q(55, 65 - E)), { n: 7, opt: '55㎡ 이상 65㎡ 미만(말씀하신 면적)' });
    assert.equal((await run('&a=55-65')).n, 8); assert.equal((await run(Q(0, 60 - E))).n, 10); assert.equal((await run(Q(60 + E, 0))).n, 11); assert.equal((await run(Q(59, 84))).n, 9); assert.equal((await run(Q(301, 0))).n, 1); assert.equal((await run('')).n, 22);
  });
  await check('길잡이(규칙) 단지 카드: 최근 5건 표·기간별 표·[최근 거래 더 보기] 같은 모양(AI 꺼짐에도)', () => {
    const win = { JDJ_TLIST: L, JDJ_BASE: { SITE: '/jangdaejang-calc/', DATA: '/jangdaejang-data/' } };
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../assets/guide.js'), 'utf8'), { window: win, location: { pathname: '/jangdaejang-calc/assistant/' }, console, setTimeout, clearTimeout });
    const tr = L.rowsOf('apt', apt).filter(x => x.name === '테스트아파트'), G = L.groups('apt', tr, { g: '11680', dong: '역삼동', name: '테스트아파트' });
    const h = win.JDJ_GUIDE._miniCard({ head: '테스트아파트 시세', trades: G }, [], null);
    assert(h.includes('기간별 거래 수')); assert(h.includes('최근 계약 5건')); assert(h.includes('/jangdaejang-calc/trades/?k=apt&amp;g=11680')); assert(h.includes('전용 기준 3.3㎡당'));
    assert(!win.JDJ_GUIDE._miniCard({ head: 'x' }, [], null).includes('hy-trades'));
  });
  await check('지분 거래: 토지 면적·통건물 대지 3.3㎡당에는 넣고, 총액·구분상가 전용에서는 뺌(bldmap-core unitRows 와 같은 규칙)', () => {
    const BC = require('../assets/bldmap-core.js');
    const mk = (amt, area, land, share) => ({ date: '20261101', dong: '역삼동', amt, area, land, share: share ? 1 : 0, direct: 0 });
    const R = [mk(100000, 100, 50), mk(120000, 110, 60), mk(90000, 80, 40), mk(30000, 50, 15, 1), mk(20000, 40, 10, 1)];
    const land = L.summary('land', R), bldg = L.summary('bldg', R), comm = L.summary('comm', R);
    assert.equal(land.mn, 3); assert.equal(land.un, 5); assert.equal(land.ush, 2);
    assert.equal(land.umed, L.med(R.map(r => L.unit(r.amt, r.area))));
    assert.equal(bldg.lun, 5); assert.equal(bldg.lush, 2); assert.equal(bldg.un, 3);
    assert.equal(comm.un, 3); assert.equal(comm.ush, 0);
    assert.equal(land.med, L.med([100000, 120000, 90000]));
    /* 지도 쪽 규칙과 일치: 통건물 대지는 지분 포함, 연면적·구분상가는 제외 */
    assert.equal(BC.shareInUnit('g', 'l'), true); assert.equal(BC.shareInUnit('g', 'b'), false); assert.equal(BC.shareInUnit('c', 'l'), false);
    assert.equal(BC.fewNote(4), '4건 기준이라 참고용이에요'); assert.equal(BC.fewNote(5), '');
  });
  console.log(fails.length ? `trade-list 시험: ${n}개 통과, ${fails.length}개 실패` : `trade-list 시험: ${n}개 모두 통과`);
  if (fails.length) process.exit(1);
})();
