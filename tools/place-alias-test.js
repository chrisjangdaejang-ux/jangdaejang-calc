/* 생활권·신도시 이름 → 법정동(대표 12/26 '광주 상무지구 상가 시세'가 0건으로 끝나던 것) 시험: node tools/place-alias-test.js
   ① 사전(guide-core PLACE_ALIAS)의 시·군·구·동이 모두 법정동 자료(assets/bjd.json)에 있음 · 출처 줄 있음
   ② 글 읽기(extract): '광주 상무지구' → 광주 서구(경기 광주시 아님) · 여러 시·군·구(위례·광교)는 고르게 · '광주 서구'·'광주광역시 북구'(통합특별시 옛 이름)
   ③ 도구 실행(placeFix): 한 동이면 법정동으로 조회 + place_note · 여러 동·여러 시·군·구면 후보를 보여 주고 물음 · 고른 동이면 그대로
   ④ 근거 확인(groundArgs): 사용자가 '상무지구'라고 했을 때 AI 의 '광주 서구'·'치평동'은 지어낸 값이 아님 */
'use strict';
const path = require('path'), fs = require('fs');
const G = require('../assets/guide-core.js'), AT = require('../assets/assistant-tools.js'), HYB = require('../assets/assistant-hybrid.js');
const J = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'assets', 'bjd.json'), 'utf8'));
const sidoL = Object.keys(J.sd).map(p => ({ p, name: J.sd[p][0], short: J.sd[p][1] }));
const sgg = Object.keys(J.g).map(c => { const s = sidoL.find(x => x.p === c.slice(0, 2)) || {}; return { code: c, name: J.g[c], sido: s.name, short: s.short }; });
const sido = sidoL.map(s => ({ name: s.name, short: s.short }));
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x !== undefined ? JSON.stringify(x).slice(0, 600) : ''); } };
const ex = q => G.extract(q, { sgg, sido });
(async () => {
  /* ① 사전 */
  for (const P of G.PLACE_ALIAS) {
    t(/확인 20\d\d-\d\d-\d\d/.test(P.src || ''), `출처·확인일: ${P.w[0]}`);
    for (const o of P.o) { t(!!J.g[o.code], `시·군·구 코드 ${o.code}(${P.w[0]})`); for (const d of o.dongs) t((J.d[o.code] || []).indexOf(d) >= 0, `법정동 ${o.code} ${d}(${P.w[0]})`); }
  }
  /* ② 글 읽기 */
  const R = (q, code) => { const e = ex(q); t(e.region && e.region.code === code, `${q} → ${code}`, e.region || e.cityChoice || null); return e; };
  let e = R('광주 상무지구 상가 시세', '12240'); t(e.place && e.place.opts[0].dongs[0] === '치평동', '상무지구 → 치평동', e.place);
  R('상무지구 아파트', '12240'); R('판교 아파트 시세', '41135'); R('분당구 판교 상가', '41135'); R('청라 오피스텔', '28275'); R('동탄신도시 전세', '41597');
  R('광주 서구 아파트', '12240'); R('광주광역시 북구 아파트', '12300'); R('광주 남구 봉선동', '12270'); R('전남 순천 아파트', '12150');
  R('경기 광주 아파트', '41610'); R('광주시 오포 빌라', '41610'); R('부산 서구 아파트', '26140'); R('송파구 위례 아파트', '11710'); R('수지구 광교 아파트', '41465');
R('원주 기업도시 쪽 아파트', '51130'); R('원주혁신도시 아파트 시세', '51130'); { const e1 = ex('원주혁신도시 아파트 시세'); t(e1.place && e1.place.opts[0].dongs[0] === '반곡동', '원주혁신도시 → 반곡동', e1.place); }
    e = ex('위례 아파트 시세'); t(!e.region && e.cityChoice && e.cityChoice.place && e.cityChoice.lab.length === 3 && /송파구 거여동·장지동/.test(e.cityChoice.lab[0]), '위례 → 세 시·군·구 중 고르기', e.cityChoice);
  e = ex('광교 상가'); t(!e.region && e.cityChoice && e.cityChoice.lab.length === 2, '광교 → 영통구·수지구 중 고르기', e.cityChoice);
  t(!ex('수원 판교 아파트').region && !ex('수원 판교 아파트').place, '다른 시 이름(수원)과 함께면 생활권 아님');
  t(!ex('판교동 아파트').place, '판교동은 법정동 그대로(생활권 아님)'); t(!ex('광교산 등산로').place, '광교산은 생활권 아님');
  /* 옛 구 이름(인천 개편 2026.7.1) */
  R('인천 동구 도원동 아파트', '28125'); R('인천광역시 동구', '28125');
  e = ex('인천 서구 아파트'); t(!e.region && e.cityChoice && e.cityChoice.lab.join('|') === '인천 서해구|인천 검단구', '인천 서구 → 서해구·검단구 고르기', e.cityChoice);
  R('부산 동구 아파트', '26170');
  /* ③ 도구 실행 */
  const E = { G, sggList: sgg, sidoList: sido };
  let f = AT.placeFix('comm_price', { region: '광주', dong: '상무지구' }, E);
  t(f && f.args && f.args.region === '전남광주 서구' && f.args.dong === '치평동' && /생활권 이름/.test(f.note) && /한국학중앙연구원/.test(f.note), '상무지구 → 전남광주 서구 치평동 + 근거', f);
  f = AT.placeFix('comm_price', { region: '광주 상무지구' }, E); t(f && f.args && f.args.dong === '치평동', 'region 에만 생활권 이름', f);
  f = AT.placeFix('comm_price', { region: '위례' }, E); t(f && f.ask && f.ask.need[0] === 'dong' && f.ask.ask.opts.length === 3 && /3개 시·군·구/.test(f.ask.ask.t), '위례 → 후보 3곳 묻기', f);
  f = AT.placeFix('comm_price', { region: '송파구 위례' }, E); t(f && f.ask && f.ask.ask.opts.join('|') === '서울 송파구 거여동|서울 송파구 장지동|서울 송파구 전체', '송파구 위례 → 동 후보 + 구 전체', f);
  f = AT.placeFix('comm_price', { region: '위례', dong: '장지동' }, E); t(f && f.args && f.args.region === '서울 송파구' && f.args.dong === '장지동', '고른 동이면 그대로', f);
  f = AT.placeFix('comm_price', { region: '판교' }, E); t(f && f.ask && f.ask.ask.opts.length === 6, '판교 → 5개 동 + 분당구 전체', f);
  f = AT.placeFix('comm_price', { region: '동탄신도시' }, E); t(f && f.args && f.args.region === '경기 화성시 동탄구' && !f.args.dong, '동탄신도시 → 동탄구 전체', f);
  t(AT.placeFix('comm_price', { region: '강남구', dong: '역삼동' }, E) === null, '생활권 이름 없으면 그대로');
  f = AT.placeFix('area_trades', { region: '인천 동구', dong: '도원동' }, E); t(f && f.args.region === '인천 제물포구' && f.args.dong === '도원동' && /행정구역 개편/.test(f.note), '인천 동구 도원동 → 제물포구 도원동(동 유지)', f);
  f = AT.placeFix('area_trades', { region: '인천 중구', dong: '운서동' }, E); t(f && f.args.region === '인천 영종구', '인천 중구 운서동 → 영종구', f);
  /* 끝까지: comm_price 가 치평동 거래로 계산하고 결과에 근거 */
  const doc = { g: '12240', to: '202611', from: '202112', d: ['치평동', '쌍촌동'], u: ['제2종근린생활'], z: ['일반상업'], e: [],
    c: [[0, 20261017, 0, 0, 50, 2, 30000, 0], [0, 20260826, 0, 0, 60, 1, 33000, 0], [0, 20260501, 0, 0, 40, 3, 21000, 0], [1, 20260301, 0, 0, 70, 1, 25000, 0]], b: [] };
  const E2 = Object.assign({ loadNR: async (k, c) => k === 'bmap' && c === '12240' ? doc : null }, E);
  const r = await AT.run({ tool: 'comm_price', args: { region: '광주', dong: '상무지구' } }, E2);
  t(r.ok && r.value && /치평동/.test(r.value.head || '') && /생활권 이름/.test(r.value.place_note || '') && /생활권 이름/.test((r.basis || [])[0] || ''), '상무지구 상가 시세 = 치평동 거래 + 근거', r);
  const r2 = await AT.run({ tool: 'comm_price', args: { region: '광교' } }, E2);
  t(!r2.ok && r2.why === 'need' && r2.ask && r2.ask.opts.length === 2, '광교 상가 → 후보 묻기', r2);
  /* ④ 근거 확인 */
  const g = HYB.groundArgs('comm_price', { region: '광주 서구', dong: '치평동' }, ['광주 상무지구 상가 시세'], [], { G, ex: { sgg, sido }, today: '2026-12-26' });
  t(g.args.region === '광주 서구' && g.args.dong === '치평동' && !(g.miss || []).length, 'AI 가 바꿔 넣은 서구·치평동 통과', g);
  const g2 = HYB.groundArgs('comm_price', { region: '광주 서구', dong: '쌍촌동' }, ['광주 상무지구 상가 시세'], [], { G, ex: { sgg, sido }, today: '2026-12-26' });
  t(g2.args.dong == null, '생활권 밖 동(쌍촌동)은 지어낸 값 — 넣지 않음', g2);
  /* ⑤ 지도 찾기 칸 생활권 이름(placeMap, 12/27 '서면'이 홍천 서면만 나오던 것) — 글 읽기(placeOf·extract)에는 쓰지 않음(map: 1) */
  const pm = q => { const r = G.placeMap(q); return r ? r.opts.map(o => o.code + ':' + o.dongs.join('·')).join('|') : null; };
  t(pm('서면') === '26230:부전동·전포동' && pm('부산 서면') === '26230:부전동·전포동' && pm('서면역') === '26230:부전동·전포동', '지도: 서면 → 부산진구 부전동·전포동', pm('서면'));
  t(pm('홍천 서면') === null && pm('춘천시 서면') === null, '지도: 다른 시·군 이름이 붙은 서면은 생활권 아님(보통 찾기로)', [pm('홍천 서면'), pm('춘천시 서면')]);
  t(pm('강남역') === '11680:역삼동|11650:서초동' && pm('서울 강남역') === '11680:역삼동|11650:서초동', '지도: 강남역 → 역삼동·서초동 두 곳', pm('강남역'));
  t(pm('홍대') === '11440:서교동·상수동' && pm('성수') === '11200:성수동1가·성수동2가' && pm('건대입구') === '11215:화양동', '지도: 홍대·성수·건대입구', [pm('홍대'), pm('성수'), pm('건대입구')]);
  t(pm('성수동') === null && pm('서면으로') === null && pm('상무지구') === '12240:치평동', '지도: 법정동 이름·다른 말은 그대로 · 기존 생활권도 지도에서', [pm('성수동'), pm('서면으로'), pm('상무지구')]);
  t(!G.placeOf('서면으로 계약해요') && !G.placeOf('서면 동의서 필요해?') && !G.placeOf('홍대 다니는데') && !!G.placeOf('상무지구 아파트'), '글 읽기: 지도 전용 이름은 장소 문맥이 아니면 쓰지 않음(서면 계약·동의서)');
  { const a = G.placeOf('서면 근처 원룸 월세 얼마야'), b = G.placeOf('홍대 근처 오피스텔 전세'), c = G.placeOf('강남역 역세권 오피스텔'), d = G.placeOf('부산 서면 상권 상가 시세');
    t(a && a.opts[0].code === '26230' && b && b.opts[0].code === '11440' && c && c.opts.length === 2 && d && d.opts[0].dongs.indexOf('부전동') >= 0, '글 읽기: 장소 문맥(근처·역세권·상권)이면 지도 생활권 이름도 그 법정동으로(메인 12/27 — AI 도 같은 사전)', [a, b, c, d]);
    t(!G.placeOf('성수동 아파트'), "'성수동'은 법정동 그대로(생활권 '성수'로 바꾸지 않음)"); }
  t(!ex('서면으로 계약하면 되나요').place && !!ex('홍대 원룸 월세').place, 'extract: 다른 뜻(서면 계약)은 건너뛰고 장소 문맥(홍대 원룸)은 생활권으로');
  const mp = fs.readFileSync(path.join(__dirname, '..', 'map', 'index.html'), 'utf8');
  t(/function placeRows\(q\)\{/.test(mp) && /G\.placeMap\(q\)/.test(mp) && /if \(PLACE_HTML\.q === query && PLACE_HTML\.h\) results = PLACE_HTML\.h \+ results;/.test(mp), '지도 화면: 생활권 줄을 검색 결과 맨 위에(다른 후보는 그 아래)');
  console.log(`place-alias: ${ok} ok, ${bad} fail`);
  if (bad) process.exit(1);
})();
