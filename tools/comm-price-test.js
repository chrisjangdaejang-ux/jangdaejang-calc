/* 상가·건물 시세(comm_price) 시험(12/26 운영 재시험 '역삼동 상가 시세' → 높은 거래 5건): node tools/comm-price-test.js
   지도 말풍선(map-bld unitMed)과 같은 값 · 기간·건수 · 최근 거래 한 건씩(지번 없음) · 3건 미만이면 값 없음 */
'use strict';
global.fetch = async () => ({ ok: false, status: 404, json: async () => null, arrayBuffer: async () => null });   // 인터넷의 실제 거래가 만든 자료에 섞이지 않게
const AT = require('../assets/assistant-tools.js'), MB = require('../assets/map-bld.js'), BC = require('../assets/bldmap-core.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x !== undefined ? JSON.stringify(x).slice(0, 500) : ''); } };
const doc = { g: '11680', to: '202611', from: '202112', d: ['역삼동', '논현동'], u: ['제2종근린생활', '업무'], z: ['일반상업'], e: [],
  c: [[0, 20261117, 1, 0, 571.2, 3, 1401147, 1], [0, 20260826, 1, 0, 685.2, 18, 1100000, 0], [0, 20260501, 0, 0, 50, 1, 150000, 0], [0, 20260301, 0, 0, 40, 2, 120000, 0], [0, 20250101, 0, 0, 30, 1, 80000, 2], [1, 20260301, 0, 0, 60, 1, 100000, 0]],
  b: [[0, 20260501, 0, 0, 500, 200, 2000000, 0]] };
const E = { loadNR: async (f, c) => f === 'bmap' && c === '11680' ? doc : null, G: { extract: () => ({ region: { code: '11680', name: '강남구' } }) } };
(async () => {
  t(AT.NAMES.indexOf('comm_price') >= 0, '도구 목록에 comm_price');
  const srv = require('fs').readFileSync(require('path').join(__dirname, 'agent-backend.gs'), 'utf8');
  t(/LLM_TOOL_NAMES = \[[^\]]*'comm_price'/.test(srv), '서버 허용 도구에 comm_price');
  const r = await AT.TOOLS.comm_price.run({ region: '강남구', dong: '역삼동' }, E);
  /* 지도 말풍선 값: 역삼동 묶음의 unitMed */
  const items = MB.bldItems(doc, '11680', null, null, { lat: 37.5, lng: 127.0 }), it = items.find(x => x.dong === '역삼동');
  t(r.ok && it && it.um && r.value.unit_med_3y === Math.round(it.um.v) && r.value.periods.y3.unit_med === Math.round(it.um.v) && r.value.unit_basis === it.um.t, `최근 3년 값(periods.y3) = 지도 말풍선 3.3㎡당 가운데값(${it && it.um && Math.round(it.um.v)}만 원 · ${it && it.um && it.um.t})`, [r.value, it && it.um]);
  /* 기간 하나 규칙(12/26 평가 1회차 SSOT): 대표값 = 시·군·구 마지막 계약일(11.17)부터 3개월 — 3건 미만이면 1년 값부터(밝힘), 1년·3년은 이름 붙여 따로 */
  t(r.value.periods.m3.from === '20260818' && r.value.periods.m3.n === 2 && r.value.lead_months === 12 && /최근 1년\(2025\.11\.18~2026\.11\.17 계약\)/.test(r.value.head) && /최근 3개월은 거래 2건뿐이라 최근 1년 값이에요/.test(r.value.head) && !/최근 3년/.test(r.value.head) && r.value.periods.y3.n === 4 && r.value.n_all === it.n, '대표값 기간(3개월 기본 · 5건 미만이면 1년) · 3년은 시세로 부르지 않고 periods.y3 에만 · 지도 말풍선 건수', r.value.head);
  t(r.value.rows.length === 4 && r.value.rows.every(x => !/\d+\*|＊/.test(x)) && /2026\.11\.17 계약 · 직거래/.test(r.value.rows[0]), '근거: 최근 거래 한 건씩(지번 없음)', r.value.rows);
  t(r.tbl && r.tbl.rows.length === 4, '근거 표');
  const r2 = await AT.TOOLS.comm_price.run({ region: '강남구', dong: '논현동' }, E);
  t(r2.ok && r2.value.unit_med == null && /가운데값을 내지 않았어요/.test(r2.value.head), '3건 미만이면 값 없음(짐작 금지)', r2.value);
  const r3 = await AT.TOOLS.comm_price.run({ region: '강남구', dong: '삼성동' }, E);
  t(!r3.ok && r3.why === 'nomatch', '거래 없는 동은 구 전체로 볼지 물음');
  /* 통건물: 대지 3.3㎡당에는 지분 거래(산 몫의 대지면적)도 넣음 — 지도(map-bld unitMed)와 같은 함수(unitRows), 총액 가운데값은 지분 뺌 */
  const docG = { g: '11680', to: '202605', from: '202112', d: ['역삼동'], u: ['업무'], z: ['일반상업'], e: [], c: [],
    b: [[0, 20260501, 0, 0, 500, 200, 2000000, 0], [0, 20260401, 0, 0, 400, 150, 1500000, 0], [0, 20260301, 0, 0, 300, 100, 900000, 0], [0, 20260201, 0, 0, 200, 40, 300000, 2], [0, 20260101, 0, 0, 300, 50, 450000, 2], [0, 20251201, 0, 0, 600, 300, 2700000, 0]] };
  const EG = { loadNR: async (f, c) => f === 'bmap' && c === '11680' ? docG : null, G: E.G };
  const rg = await AT.TOOLS.comm_price.run({ region: '강남구', dong: '역삼동', type: 'building' }, EG);
  const ig = MB.bldItems(docG, '11680', null, null, { lat: 37.5, lng: 127.0 }).find(x => x.dong === '역삼동');
  t(rg.ok && rg.value.unit_n_3y === 6 && rg.value.unit_share_n === 2 && rg.value.periods.m3.n === 3 && rg.value.lead_months === 12 && /최근 3개월은 거래 3건뿐이라 최근 1년 값이에요/.test(rg.value.head) && !/참고용/.test(rg.value.head), '통건물 대지 3.3㎡당: 3개월 3건(5건 미만) → 최근 1년 대표 · 3년 6건(지분 2건 포함)은 따로', rg.value.head);
  t(ig && ig.um && Math.round(ig.um.v) === rg.value.unit_med_3y && ig.um.n === 6, '통건물 3.3㎡당: 지도 말풍선과 같은 값·건수', [ig && ig.um, rg.value.unit_med]);
  t(rg.value.total_med_3y === Math.round(BC.median([2000000, 1500000, 900000, 2700000])), '총액 가운데값은 지분 거래 뺌', rg.value.total_med_3y);
  t(rg.value.total_med === undefined && rg.value.n === undefined && rg.value.periods.m3.total_n != null && rg.value.periods.y1.total_n != null && /같은 묶음/.test(rg.value.bundle), '숫자 결합(3회차 m16·l041): 거래가 가운데값·건수는 기간 묶음 안에만, 3년 값은 _3y 이름', rg.value.periods);
  /* 지도와 같은 값(지도 담당 #763·#767 공용 함수 bldmap-core recent/lastDay): 장흥읍처럼 3개월 거래가 3~4건인 곳 — AI 대표값 = 지도 카드 값(최근 1년) */
  { const docJ = { g: '46800', to: '202611', toDay: '20261215', d: ['장흥읍'], u: ['제1종근린생활'], z: ['일반상업'], e: [], b: [],
      c: [[0, 20261201, 0, 0, 40, 1, 12000, 0], [0, 20261110, 0, 0, 50, 2, 14000, 0], [0, 20261020, 0, 0, 45, 1, 11000, 0], [0, 20261001, 0, 0, 60, 1, 18000, 0], [0, 20260701, 0, 0, 55, 1, 15000, 0], [0, 20260301, 0, 0, 42, 1, 9000, 0], [0, 20260101, 0, 0, 38, 1, 8000, 0], [0, 20250101, 0, 0, 30, 1, 5000, 0]] };
    const EJ = { loadNR: async (f, c) => f === 'bmap' && c === '46800' ? docJ : null, G: { extract: () => ({ region: { code: '46800', name: '장흥군' } }) } };
    const rj = await AT.TOOLS.comm_price.run({ region: '장흥군', dong: '장흥읍' }, EJ), Lj = BC.decode(docJ).filter(d => d.k === 'c' && d.dong === '장흥읍'), Rm = BC.recent(Lj, BC.lastDay(docJ), 'p', 'l');
    t(rj.ok && Rm.lead && Rm.lead.months === 12 && rj.value.lead_months === 12 && rj.value.unit_med === Math.round(Rm.lead.v) && rj.value.periods.m3.n === 4 && rj.value.end_day === '20261215', '장흥읍(3개월 4건): AI 대표값 = 지도 공용 함수 recent 값(최근 1년)·끝 날 = 시·군·구 마지막 계약일', [rj.value.unit_med, Rm.lead && Rm.lead.v, rj.value.end_day, rj.value.periods.m3]); }
  { const docN = { g: '46800', to: '202611', toDay: '20261215', d: ['유치면'], u: ['제1종근린생활'], z: ['일반상업'], e: [], b: [], c: [[0, 20250101, 0, 0, 30, 1, 5000, 0], [0, 20240601, 0, 0, 40, 1, 6000, 0], [0, 20240301, 0, 0, 35, 1, 5500, 0]] };
    const rn = await AT.TOOLS.comm_price.run({ region: '장흥군', dong: '유치면' }, { loadNR: async () => docN, G: { extract: () => ({ region: { code: '46800', name: '장흥군' } }) } });
    t(rn.ok && rn.value.unit_med == null && /시세\(가운데값\)를 내지 않았어요/.test(rn.value.head), '1년에도 값이 없으면 3년 값을 대표로 내지 않음', rn.value); }
  console.log(`comm-price: ${ok} ok, ${bad} fail`);
  if (bad) process.exit(1);
})();
