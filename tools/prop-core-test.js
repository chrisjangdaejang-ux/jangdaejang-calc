/* 개별 부동산 조회(assets/prop-core.js) 시험 — 가상 지번·가상 자료만(실제 지번 없음). node tools/prop-core-test.js
   ① 입력 알아보기(지번·도로명·지도 좌표) ② 필지 고유번호 → 지번 ③ 동·리 맞추기(도시 '○○동', 읍면 '○○읍 ○○리')
   ④ 이 건물 확정 실거래 = 같은 시·군·구 + 같은 동(리) + 같은 지번만(본번만 같은 이웃 건물·다른 리 같은 지번은 빠짐), 매매·전세·월세 구분
   ⑤ 통건물(지번 가림 종류)은 확정 실거래 없이 '이 동네 같은 종류 거래'로만, 집합 건물에는 통건물 비교·추정을 붙이지 않음
   ⑥ 지도 좌표 조회 경로(landXY) · 지번 없는 자리(nolot) · 못 찾음(notfound)
   ⑦ 서버 landAddr xy 받기·카카오 좌표 → 필지 고유번호 코드 · 새 서버 /vw/bound · 지도 빈 곳 누르기 단추 · 필지 상세가 prop-core 를 씀 */
'use strict';
const fs = require('fs'), path = require('path');
const P = require('../assets/prop-core.js');
let fail = 0, n = 0;
const check = (name, ok, got) => { n++; if (!ok) { fail++; console.log('실패:', name, got === undefined ? '' : JSON.stringify(got).slice(0, 300)); } };

(async () => {
  /* ① */
  check('① 지번', (P.parseQ('가상시 가상구 가상동 12-3') || {}).kind === 'jibun');
  check('① 도로명', (P.parseQ('가상시 가상구 가상로 45') || {}).kind === 'road');
  check('① 좌표 글', JSON.stringify((P.parseQ('@xy:127.123456,37.123456') || {}).xy) === '[127.123456,37.123456]');
  check('① 좌표 객체', (P.parseQ({ xy: [127.1, 37.5] }) || {}).kind === 'xy');
  check('① 나라 밖 좌표는 거절', P.parseQ('@xy:140.1,37.5') === null);
  check('① 주소 아닌 말', P.parseQ('요즘 집값 어때') === null);
  /* 흔한 낱말과 같은 동·리 이름(전국 19곳: 제주시 연동·대구 수성구 파동·안산 이동·서대문구 합동…) — 시·군·구가 앞에 있으면 주소 */
  check('① 제주시 연동 지번', (P.parseQ('제주특별자치도 제주시 연동 12-3') || {}).kind === 'jibun');
  check('① 가상군 가상면 대리 지번', (P.parseQ('가상군 가상면 대리 12') || {}).kind === 'jibun');
  check('① 시·군·구 없는 \'금리 연동 3\'은 주소 아님', P.parseQ('금리 연동 3') === null);
  /* ② */
  const pp = P.pnuParts('9999910100200120003');
  check('② 산 지번', pp && pp.jibun === '산12-3' && pp.sgg === '99999', pp);
  check('② 부번 없음', P.pnuParts('9999910100100450000').jibun === '45');
  check('② 잘못된 번호', P.pnuParts('123') === null);
  /* ③ */
  check('③ 도시 동', P.dongOk('가상동', '가상동', ''));
  check('③ 다른 동', !P.dongOk('나상동', '가상동', ''));
  check('③ 읍면 리', P.dongOk('가상읍 가상리', '가상읍', '가상리'));
  check('③ 다른 리', !P.dongOk('가상읍 나상리', '가상읍', '가상리'));
  check('③ 다른 읍 같은 리 이름', !P.dongOk('나상면 가상리', '가상읍', '가상리'));

  /* ④ 가상 공개 자료 */
  const DOC = {
    villa: { b: [{ n: '가상빌라', d: '가상동', j: '12-3', tr: [['20260105', 30000, 50, 20, '3', 0], ['20250105', 28000, 50, 20, '2', 0]] },
      { n: '이웃빌라', d: '가상동', j: '12-4', tr: [['20260110', 99999, 50, 20, '1', 0]] },
      { n: '먼동빌라', d: '나상동', j: '12-3', tr: [['20260110', 88888, 50, 20, '1', 0]] }] },
    'rent/v': { to: '202612', units: [['가상동', '가상빌라', '50㎡대', '12-3', 50, 0, 0, [], [], [], [[20261201, 50, 2, 20000, 0, 0], [20261101, 50, 3, 1000, 70, 1]]],
      ['가상동', '이웃빌라', '50㎡대', '12-4', 50, 0, 0, [], [], [], [[20261201, 50, 2, 77777, 0, 0]]]] },
    comm: { to: '202611', units: [{ d: '가상동', j: '12-3', u: '근린', t: [[20260301, 30, 1, 40000, 0, 1], [20260201, 30, 1, 41000, 0, 2]] }] }
  };
  const E = { loadNR: async (f, c) => c === '99999' ? (DOC[f] || null) : null };
  const ex = await P.exactTrades(E, '99999', '가상동', '', '12-3');
  check('④ 같은 지번만 모음(이웃 12-4·다른 동 12-3 뺌)', ex && ex.rows.every(r => r.amt !== 99999 && r.amt !== 88888 && r.dep !== 77777), ex && ex.rows);
  check('④ 매매 2 + 전세 1 + 월세 1 + 구분상가 2', ex && ex.rows.filter(r => r.deal === '매매').length === 4 && ex.rows.filter(r => r.deal === '전세').length === 1 && ex.rows.filter(r => r.deal === '월세').length === 1, ex && ex.rows.map(r => r.deal));
  check('④ 최신순', ex && ex.rows[0].date >= ex.rows[ex.rows.length - 1].date);
  check('④ 갱신 표시', ex && ex.rows.find(r => r.deal === '월세').renew === true);
  check('④ 구분상가 직거래·지분 표시', ex && ex.rows.some(r => r.direct) && ex.rows.some(r => r.share));
  check('④ 건물 이름', ex && ex.name === '가상빌라');
  const tr = P.saleTrend(ex.rows);
  check('④ 연도별 그래프(지분 거래 뺌)', tr.length === 2 && tr[1][0] === '2026' && tr[1][1] === 2, tr);
  check('④ 지번 없으면 조회 안 함', (await P.exactTrades(E, '99999', '가상동', '', '')) === null);

  /* ⑤ get 전체 — 서버 응답을 가짜로 */
  const AP = require('../assets/asst-parcel.js');
  const base = { ok: true, label: '가상시 가상구 가상동 12-3', road: '가상시 가상구 가상로 45', pnu: '9999910100100120003', sgg: '99999', emd: '가상동', ri: '', asOf: '2026-12-26' };
  const E2 = Object.assign({}, E, { today: '2026-12-26', landAddrFull: async () => Object.assign({}, base, { bx: { n: 1, main: { use: '공동주택', useEtc: '다세대주택', area: 400, year: 2005, floors: 4, plat: 200, bc: 59.1, vl: 199.5 }, tot: 400, plat: 200 } }), parcelTx: async () => [], vwLand: async () => null });
  const o = await P.get('가상시 가상구 가상동 12-3', E2);
  check('⑤ 빌라: 확정 실거래 붙음', o.ok && o.exact && o.exact.rows.length >= 4, o);
  check('⑤ 빌라: 통건물 비교·추정 없음', o.ok && !o.area && !o.est);
  check('⑤ 지번·도로명', o.jibun === '12-3' && /가상로 45/.test(o.road));
  check('⑤ 건폐율·용적률', o.bld && o.bld.bc === 59.1 && o.bld.vl === 199.5);
  const rows = [{ date: '20260601', amt: 100000, land: 100, area: 300, dong: '가상동', jibun: '1**', sub: '제2종근린생활', zone: '일반상업' }, { date: '20260501', amt: 120000, land: 110, area: 320, dong: '가상동', jibun: '2**', sub: '제2종근린생활', zone: '일반상업' }, { date: '20260401', amt: 90000, land: 90, area: 280, dong: '가상동', jibun: '3**', sub: '제2종근린생활', zone: '일반상업' }];
  const E3 = Object.assign({}, E2, { loadNR: async () => null, landAddrFull: async () => Object.assign({}, base, { pnu: '9999910100100990000', bx: { n: 1, main: { use: '제2종근린생활시설', area: 300, year: 1999, floors: 4, plat: 100 }, tot: 300, plat: 100, zones: [['일반상업지역', '']] } }), parcelTx: async k => k === 'bldg' ? rows : [] });
  const o3 = await P.get('가상시 가상구 가상동 99', E3);
  check('⑤ 통건물: 확정 실거래 없음', o3.ok && !o3.exact, o3.exact);
  check('⑤ 통건물: 이 동네 같은 종류 거래로 따로', o3.area && o3.area.length >= 1 && /통건물/.test(o3.areaKind), o3.area);
  check('⑤ 통건물: 주변 거래 지번은 가린 그대로', o3.area && o3.area[0].rows.every(r => /\*/.test(r[1])), o3.area && o3.area[0].rows);
  const b3 = P.brief(o3);
  check('⑤ AI 근거에 지번 없음', b3 && !/99/.test(b3.지역) && /번지 가림/.test(b3.지역), b3);

  /* ⑥ 좌표 */
  const E4 = Object.assign({}, E2, { landXY: async xy => Object.assign({}, base, { xy, bx: { n: 0 } }) });
  const o4 = await P.get({ xy: [127.1, 37.5] }, E4);
  check('⑥ 좌표 → 필지', o4.ok && o4.label === '가상시 가상구 가상동 12-3' && o4.xy[0] === 127.1, o4);
  check('⑥ 지번 없는 자리', (await P.get('@xy:127.1,37.5', Object.assign({}, E2, { landXY: async () => ({ ok: false, err: 'nolot' }) }))).why === 'nolot');
  check('⑥ 못 찾음', (await P.get('가상시 가상구 가상동 1', Object.assign({}, E2, { landAddrFull: async () => ({ ok: false, err: 'notfound' }) }))).why === 'notfound');

  /* ⑥-2 위치 확인 거래(txloc — 연구 담당 자리)·근처 추정 위치 거래(bmap e) */
  { const PN = '9999910100100990000';
    const asked = []; const E5 = Object.assign({}, E3, { ixP: async () => ({ txloc: ['99999'] }), loadNR: async (f, c) => f === 'txloc' && c === '99999' ? { v: 1, rows: { [PN]: [['매매', '20260801', 150000, 300, 100, null, 'pub']] } }
      : f === 'bmap' && c === '99999' ? { to: '202611', d: ['가상동'], u: ['제2종근린생활'], z: ['일반상업'], e: [[127.1001, 37.5001, 1, 'p'], [127.2, 37.6, 1, 'p']], b: [[0, 20260501, 0, 0, 300, 100, 120000, 0, 0], [0, 20260401, 0, 0, 300, 100, 99999, 0, 1], [0, 20200101, 0, 0, 300, 100, 88888, 0, 0]] } : null,
      landAddrFull: async () => Object.assign({}, base, { pnu: PN, xy: [127.1, 37.5], bx: { n: 1, main: { use: '제2종근린생활시설', area: 300, year: 1999, floors: 4, plat: 100 }, tot: 300, plat: 100 } }) });
    const o5 = await P.get('가상시 가상구 가상동 99', E5);
    const cr = o5.exact && o5.exact.rows.find(r => r.loc === 'confirmed');
    check('⑥-2 공적 자료로 위치 확인된 거래는 이 건물 실거래에 [확인] 표시로', cr && cr.amt === 150000 && o5.exact.confirmed === 1, o5.exact);
    check('⑥-2 근처 추정 위치 거래: 300m 안·최근 3년만', o5.nearEst.length === 1 && o5.nearEst[0].amt === 120000 && o5.nearEst[0].loc === 'est', o5.nearEst);
    check('⑥-2 금액 확정·위치 추정 문구', P.AMT_T === '국토교통부 신고 실거래' && P.LOC_T.est === '추정 위치');
    const E5n = Object.assign({}, E5, { ixP: async () => ({ sgg: {} }), loadNR: async (f, c) => { asked.push(f); return E5.loadNR(f, c); } });
    const o5n = await P.get('가상시 가상구 가상동 99', E5n);
    check('⑥-2 색인(index.json txloc)에 없는 시·군·구는 txloc 파일을 묻지 않음', asked.indexOf('txloc') < 0 && !(o5n.exact && o5n.exact.confirmed), asked);
    const bf = P.brief(o5); check('⑥-2 AI 근거에 추정 거래는 이 필지 거래 아님으로', bf.근처_추정_위치_거래.length === 1 && /^추정 위치/.test(bf.근처_추정_위치_거래[0].위치_구분), bf); }

  /* ⑥-3 내 비서 parcel_info 근거에도 같은 이 건물 실거래(지번 없이) */
  { const Bv = await AP.build('가상시 가상구 가상동 12-3 시세', Object.assign({}, E2, { landAddrFull: async () => Object.assign({}, base, { bx: { n: 1, main: { use: '제2종근린생활시설', area: 400, year: 2005, floors: 4, plat: 200 }, tot: 400, plat: 200 } }) }));
    const v = Bv && Bv.pre && Bv.pre.r.value.이_건물_실거래;
    check('⑥-3 AI 근거에 이 건물 실거래', v && v.건수 >= 4 && v.최근.every(r => r.위치 === 'exact'), Bv && Bv.pre && Bv.pre.r.value);
    check('⑥-3 AI 근거에 지번 없음', !/12-3/.test(JSON.stringify(Bv.pre))); }

  /* ⑥-4 2단계: 동네 토지 묶음 · 생활시설 · 에너지 */
  { const EL = { loadNR: async (f, c) => f === 'land' && c === '99999' ? { to: '202611', pfrom: '202312', e: { '가상동': { pj: { 대: [30, 1000000, 1200000, 1500000, 2000000, 0, null], 임야: [5, 1000, 2000, 3000, 4000, 1, 2000], 전: [0, null, null, null, null, 0, null] }, y: { 대: [[2024, 10, 1100000], [2025, 12, 1200000], [2026, 2, 999]] } } } } : null,
      loadAux: async p => p === 'poi/s01' ? { st: [['가상역', 127.101, 37.5, '가상선'], ['먼역', 128.5, 37.5, '먼선']], sc: [['가상중학교', 127.1, 37.502]], at: {} } : null };
    const la = await P.landArea(EL, '99999', '가상동', '대');
    check('⑥-4 토지 묶음: 지목 그래프(3건 미만 해 뺌)·거래 많은 지목 순·값 없는 지목 뺌', la && la.series.length === 2 && la.rows.map(r => r.jimok).join() === '대,임야', la);
    check('⑥-4 토지 묶음: 없는 동이면 null', (await P.landArea(EL, '99999', '나상동', '대')) === null);
    const lf = await P.nearLife(EL, 's01', [127.1, 37.5]);
    check('⑥-4 생활시설: 3km 안 역·중학교만', lf && lf.st.length === 1 && lf.st[0].n === '가상역' && lf.sc.length === 1, lf);
    check('⑥-4 에너지: 시험 창구', (await P.energy('9999910100100120003', { bldEnergy: async () => ({ ok: true, elec: [['202610', 100]] }) })).elec[0][1] === 100);
    check('⑥-4 서버 bldEnergy 동작', /act === 'bldEnergy'/.test(fs.readFileSync(path.join(__dirname, '..', 'tools/agent-backend.gs'), 'utf8'))); }

  /* ⑫ 한 지번에 종류가 여럿(상가가 있는 아파트·오피스텔): 누르고 들어온 종류를 지키고, 연도별 값은 한 종류 안에서만 */
  { const D12 = { comm: { units: [{ d: '가상동', j: '12-3', u: '판매', t: [['20260301', 30, 1, 90000, 0, 0]] }] }, rent: { units: [['가상동', '가상아파트', '84㎡대', '12-3', 84, 0, 0, 0, 0, 0, [['20260201', 84, 3, 50000, 0, 0]]]] }, offi: { units: [{ d: '가상동', j: '12-3', n: '가상오피스텔', t: [['20260101', 30, 2, 10000, 0, 0]] }] } };
    const g12 = (want, docs) => P.get('가상시 가상구 가상동 12-3', Object.assign({}, E2, { want, loadNR: async (f, c) => c === '99999' ? (docs || D12)[f] || null : null })), v = o => [o.kind, o.units, o.trend.map(t => t[1] + ':' + t[2])];
    const PY = 3.305785, r = x => Math.round(x * PY);
    check('⑫ 구분상가로 들어오면 구분상가', JSON.stringify(v(await g12('store'))) === JSON.stringify(['store', ['apt', 'offi', 'store'], ['1:' + r(3000)]]), v(await g12('store'))); check('⑫ 오피스텔로 들어오면 오피스텔 값만', JSON.stringify(v(await g12('offi'))) === JSON.stringify(['offi', ['apt', 'offi', 'store'], ['1:' + r(10000 / 30)]]), v(await g12('offi')));
    check('⑫ 종류를 모르면 아파트 먼저(상가 값이 아파트 선에 섞이지 않음)', JSON.stringify(v(await g12())) === JSON.stringify(['apt', ['apt', 'offi', 'store'], []]), v(await g12())); { const one = { store: { comm: D12.comm }, offi: { offi: D12.offi }, apt: { rent: D12.rent }, villa: { villa: { b: [{ d: '가상동', j: '12-3', n: '가상빌라', tr: [['20260105', 30000, 50, 20, '3', 0]] }] } } }; let bad = [];
      for (const w of Object.keys(one)) for (const h of Object.keys(one)) { const o = await g12(w, one[h]); if (w === h ? o.kind !== w || o.miss : o.kind !== w || !o.miss || o.units.join() !== h || o.trend.length) bad.push([w, h, o.kind, o.miss, o.units, o.trend]); } check('⑫ 없는 종류로 들어오면 다른 종류로 바꾸지 않고 확인 안 됨(4종류 × 4종류)', !bad.length, bad);
      const e = await g12('store', {}); check('⑫ 아무 거래도 없으면 통건물 비교·추정을 대신 붙이지 않음', e.kind === 'store' && e.miss && !e.units.length && !e.area && !e.est, [e.kind, e.miss, e.area]); }
    { const cf = { v: 1, rows: { '9999910100100120003': [['매매', '20260801', 999999, 5000, 1800, null, 'pub']] } }, W = ['apt', 'offi', 'villa', 'store'], bad = []; for (const w of W) { const o = await P.get('가상시 가상구 가상동 12-3', Object.assign({}, E2, { want: w, ixP: async () => ({ txloc: ['99999'] }), loadNR: async (f, c) => c === '99999' ? (f === 'txloc' ? cf : D12[f] || null) : null })), b = P.brief(o); if (JSON.stringify(b.이_건물_확정_실거래).includes('999999') || o.units.indexOf('etc') < 0 || (b.같은_지번의_다른_종류_거래수 || {})['지번 가림 거래'] !== 1 || o.trend.some(t => t[2] > 1e5)) bad.push([w, o.units, b]); } check('⑫ 종류가 안 적힌 위치 확인 거래는 어느 종류에도 섞지 않음', !bad.length, bad); }
    { const b = P.brief(await g12('store')); check('⑫ 비서에게는 그 종류만, 줄마다 종류를 적고 다른 종류는 건수로', b.이_건물_확정_실거래.length === 1 && b.이_건물_확정_실거래[0].부동산_종류 === '구분상가·사무실' && JSON.stringify(b.같은_지번의_다른_종류_거래수) === JSON.stringify({ 아파트: 1, 오피스텔: 1 }), b); const m = P.brief(await g12('villa')); check('⑫ 확인 못 한 종류는 그렇다고 넘김', !m.이_건물_확정_실거래.length && /확인하지 못함/.test(m.종류_확인), m); }
    check('⑫ 구분상가 거래만 있으면 대장 용도와 상관없이 구분상가', (await g12('', { comm: D12.comm })).kind === 'store'); }
  { const o6 = await P.get('가상군 가상읍 가상1리 12-3', Object.assign({}, E2, { loadNR: async (f, c) => f === 'villa' && c === '99999' ? { b: [{ n: '리빌라', d: '가상읍 가상1리', j: '12-3', tr: [['20260105', 30000, 50, 20, '3', 0]] }] } : null, landAddrFull: async () => Object.assign({}, base, { label: '가상군 가상읍 가상1리 12-3', emd: '가상읍', ri: '' }) }));
    check('⑥-5 숫자가 든 리(가상1리)도 이 건물 실거래', o6.ok && o6.ri === '가상1리' && o6.exact && o6.exact.rows.length === 1, o6.ri); }

  /* ⑦ 코드 연결 */
  const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  const gs = rd('tools/agent-backend.gs');
  check('⑦ 서버 landAddr 가 xy 를 받음', /const byXy = !addr && \(p \|\| \{\}\)\.xy/.test(gs) && /function landPnuOfXY\(xy\)/.test(gs) && /coord2regioncode/.test(gs) && /coord2address/.test(gs));
  check('⑦ 좌표 → 필지는 법정동 코드(B)로', /region_type === 'B'/.test(gs));
  const wk = rd('worker/src/index.js');
  check('⑦ 새 서버 /vw/bound(연속지적도)', /url\.pathname === '\/vw\/bound'/.test(wk) && /LP_PA_CBND_BUBUN/.test(wk));
  const mp = rd('map/index.html'), me = rd('assets/map-engine.js');
  check('⑦ 지도 빈 곳 누르기 → 필지 상세', /function lotTap\(ll\)/.test(mp) && /@xy:/.test(mp) && /MAP\.onTap\(ll =>/.test(mp));
  check('⑦ 지도 엔진이 누른 자리를 넘김', /e\.latlng \? \{ lat: e\.latlng\.lat/.test(me) && /ll\.getLat\(\)/.test(me));
  check('⑦ 구분상가 건물 카드 → 건물 상세(지번 공개 건물만)', /class="cb-detail"/.test(mp) && /const ad = \[sdn, sggName\(b\.code\), b\.dong, b\.jibun\][^;]*; sessionStorage\.setItem\('jdj_parcel_q', ad\); sessionStorage\.setItem\('jdj_parcel_k', 'store\|' \+ ad\)/.test(mp));
  { const est = (mp.match(/function openEstCard[\s\S]*?\n\}/) || [''])[0]; check('⑦ 통건물 추정 카드는 상세로 넘기지 않음', !/jdj_parcel_q/.test(est)); }
  const pg = rd('parcel/index.html');
  check('⑦ 필지 상세가 prop-core 를 씀', /prop-core\.js\?v=\d+/.test(pg) && /PC\.get\(q, E\)/.test(pg));
  check('⑦ 확정·주변 구분 문구', /이 건물 실거래/.test(pg) && /이 필지의 거래로 붙이지 않고/.test(pg) && /<b>거래 금액<\/b> 국토교통부 신고 실거래</.test(pg) && /<b>거래 위치<\/b> 추정 위치</.test(pg) && !/실제 건물과 다를 수/.test(pg));
  check('⑦ 화면에 경쟁 서비스 이름 없음', !/(밸류맵|디스코|부동산플래닛|호갱노노|직방|다방|아실)/.test(pg + rd('assets/prop-core.js').replace(/^\/\*[\s\S]*?\*\//, '')));

  console.log(`prop-core 시험 ${n - fail}/${n} 통과`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('오류', e); process.exit(1); });
