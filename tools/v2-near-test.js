/* 랜드마크 근처 순위(대표 12/26 16:56 '시립대 근처 가장 비싼 아파트' — 서울 전체 순위 표가 붙고 글은 '확인할 수 없어요'):
   region_rank dongs(근처 동 여러 개) · near(역 이름 → 좌표 반경) · 기간은 실제 날짜 · 총액 기준 먼저 답하기 안내 */
const AT = require('../assets/assistant-tools.js'), M = require('../assets/mine-core.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
const months = ['202606', '202607', '202608', '202609', '202610', '202611'];
const U = (dong, apt, j, p, d) => { const t = [[d, 84, 5, p, 0], [20260901, 84, 3, p, 0], [20260815, 84, 3, p, 0], [20260715, 84, 3, p, 0]]; return ['11230', dong, apt, '84㎡대', 84, t.length, months.map(() => p), months.map(m => t.filter(x => String(x[0]).slice(0, 6) === m).length).join(''), j, 0, 0, t]; };      // 거래 수·월별 글자·목록이 실제 공개 파일처럼 서로 맞게
const units = [U('전농동', '가단지', '1', 200000, 20261120), U('답십리동', '나단지', '2', 190000, 20261128), U('청담동', '다단지', '3', 900000, 20261127), U('용두동', '라단지', '4', 180000, 20261010)];
const ix = { months, sgg: { '11230': { name: '동대문구', sido: '서울특별시', s: [1] } }, sido: [{ id: 's00', name: '서울특별시', short: '서울' }] };
const P = { 'price/11230': { units }, 'poi/s00': { st: [['청량리', 127.0470, 37.5800, '1호선']] }, 's00_xy': { xy: { '11230|전농동|1': [127.0500, 37.5790], '11230|답십리동|2': [127.0520, 37.5760], '11230|용두동|4': [127.0300, 37.5740] } } };
const E = { ix, M, loadAux: async p => P[p] || null, loadSido: async () => null };
(async () => {
  let o = await AT.TOOLS.region_rank.run({ region: '동대문구', dongs: '전농동,답십리동,청량리동', near: '서울시립대', metric: 'hi' }, E);
  t(o.ok && o.value.rows.length === 2 && /서울시립대 근처로 전농동·답십리동 단지만/.test(o.value.head) && !o.value.rows.some(r => /청담동/.test(r)), '근처 동만(있는 동만 — 청량리동은 자료에 없어 뺌)', o.value);
  t(/최근 3개월\(2026\.08\.29~2026\.11\.28 계약\)/.test(o.value.head) && !/6월~/.test(o.tbl.cap), '기간 하나 규칙: 마지막 계약일(11.28)부터 최근 3개월, 실제 날짜', [o.value.head, o.tbl.cap]);
  t(/총액 기준\(평형 무관\) — 먼저 이 기준으로 답하고 84㎡ 기준/.test(o.value.basis_note || ''), '되묻기 전에 총액 기준으로 먼저 답하기 안내', o.value.basis_note);
  o = await AT.TOOLS.region_rank.run({ region: '동대문구', near: '청량리역', radius: 1000, metric: 'hi' }, E);
  t(o.ok && o.value.rows.length === 2 && /청량리역에서 직선 1,000m 안/.test(o.value.head) && !o.value.rows.some(r => /용두동/.test(r)), '역 반경 1km 안 단지만(용두동 라단지는 1.5km 밖)', o.value);
  o = await AT.TOOLS.region_rank.run({ region: '동대문구', near: '서울시립대', metric: 'hi' }, E);
  t(!o.ok && /dongs 에 넣어/.test(o.value.head), '역이 아닌 곳(대학)을 near 로만 부르면 근처 동 이름으로 다시 부르라고', o.value);
  /* 공개 장소 목록(data/places/near.json — engine #548): 대학·종합병원 실제 좌표 반경 */
  P['places/near'] = { v: 1, at: { u: '2026-12-26' }, src: { u: '교육부 대학알리미', h: '건강보험심사평가원', s: '공공 역 표' }, rows: [['u', '서울시립대학교', 127.0560, 37.5835, '대학교 · 서울'], ['h', '가나병원', 127.0300, 37.5740, '종합병원'], ['u', '한빛대학교', 127.0500, 37.5790, '대학교 · 서울'], ['u', '한빛대학교(제2캠퍼스)', 129.0, 35.1, '대학교 · 부산']] };
  o = await AT.TOOLS.region_rank.run({ region: '동대문구', near: '서울시립대', radius: 1000, metric: 'hi' }, E);
  t(o.ok && o.value.rows.length >= 1 && /서울시립대학교에서 직선 1,000m 안/.test(o.value.head) && /대학 좌표 — 교육부 대학알리미/.test(o.value.head) && !o.value.rows.some(r => /용두동/.test(r)), '대학 근처: 장소 목록 좌표 반경(시립대 → 서울시립대학교)', o.value);
  o = await AT.TOOLS.region_rank.run({ region: '동대문구', near: '가나병원', radius: 500, metric: 'hi' }, E);
  t(o.ok && o.value.rows.length === 1 && /용두동/.test(o.value.rows[0]), '종합병원 반경 500m', o.value);
  o = await AT.TOOLS.region_rank.run({ region: '동대문구', near: '한빛대학교', radius: 1000, metric: 'hi' }, E);
  t(o.ok && /한빛대학교에서/.test(o.value.head), '같은 이름 분교가 다른 지역이면 질문 지역 쪽 좌표로', o.value);
  /* 반경 + 동 목록(#612 ChatGPT P0 #785): 좌표가 있으면 반경 우선(답십리동 나단지 — 시립대에서 1km 밖 — 는 빠짐) */
  o = await AT.TOOLS.region_rank.run({ region: '동대문구', near: '서울시립대', radius: 800, dongs: '전농동,답십리동', metric: 'hi' }, E);
  t(o.ok && /직선 800m 안/.test(o.value.head) && o.value.rows.every(r => !/답십리동|용두동/.test(r)), '반경과 동 목록을 함께 주면 반경 우선', o.value);
  o = await AT.TOOLS.region_rank.run({ region: '동대문구', near: '없는대학교', radius: 1000, dongs: '전농동,답십리동', metric: 'hi' }, E);
  t(o.ok && /좌표를 집예보 자료에서 찾지 못해 동 목록으로 근사했어요\(실제 거리는 재지 않음\)/.test(o.value.head), '좌표가 없으면 동 목록 근사(밝힘)', o.value);
  /* 지도 담당 12/26: ① 장소 이름 + dongs(반경 말 없음)도 좌표 먼저 ② '서울대병원' = '서울대학교병원' ③ 정확히 같은 이름 먼저 */
  o = await AT.TOOLS.region_rank.run({ region: '동대문구', near: '서울시립대', dongs: '전농동,답십리동', metric: 'hi' }, E);
  t(o.ok && /직선 1,000m 안/.test(o.value.head) && /좌표 직선거리/.test(o.value.scope_use || ''), '반경을 말하지 않아도 장소 좌표가 있으면 반경 먼저 · 범위 안내', o.value);
  P['places/near'].rows.push(['h', '서울대학교병원', 127.0560, 37.5835, '상급종합'], ['u', '전북대학교', 127.0500, 37.5790, '대학교'], ['h', '전북대학교병원', 127.0300, 37.5740, '상급종합']);
  o = await AT.TOOLS.region_rank.run({ region: '동대문구', near: '서울대병원', radius: 1000, metric: 'hi' }, E);
  t(o.ok && /서울대학교병원에서 직선/.test(o.value.head), "'서울대병원' → 서울대학교병원 좌표", o.value && o.value.head);
  o = await AT.TOOLS.region_rank.run({ region: '동대문구', near: '전북대', radius: 300, metric: 'hi' }, E);
  t(o.ok && /전북대학교에서 직선/.test(o.value.head) && !/전북대학교병원/.test(o.value.head), "'전북대' → 이름이 같은 전북대학교 먼저(병원 아님)", o.value && o.value.head);
  o = await AT.TOOLS.region_rank.run({ region: '동대문구', dongs: '전농동,답십리동', metric: 'hi' }, E);
  t(o.ok && /km 안.*쓰지 마세요/.test(o.value.scope_use || ''), "동 목록만이면 'km 안'이라고 쓰지 말라는 안내", o.value && o.value.scope_use);
  /* 운영 12/26 '서울대병원 근처': AI 가 region 을 시·도('서울특별시')로 부르면 시·도 id 를 못 찾아 좌표를 건너뛰던 것 */
  o = await AT.TOOLS.region_rank.run({ region: '서울특별시', near: '서울시립대', radius: 1000, metric: 'hi' }, E);
  t(o.ok && /서울시립대학교에서 직선 1,000m 안/.test(o.value.head), '시·도 지역으로 불러도 장소 좌표 반경', o.value && o.value.head);
  /* 좌표는 있는데 반경 안 단지 0곳(독립 검증 17:36Z): '찾지 못해'가 아니라 0건 · 동 목록으로 몰래 넓히지 않음 */
  o = await AT.TOOLS.region_rank.run({ region: '동대문구', near: '서울시립대', radius: 300, dongs: '전농동,답십리동', metric: 'hi' }, E);
  t(!o.ok && o.value.place_found === 1 && /위치\(좌표\)는 확인했지만, 직선 300m 안에는/.test(o.value.head) && /넓히지 마세요/.test(o.value.next), '좌표 확인 + 0건 → 사실대로, 넓히기는 제안만', o.value);
  delete P['places/near'];
  console.log(`v2-near: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
})();
