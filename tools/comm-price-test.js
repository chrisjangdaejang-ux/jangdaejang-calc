/* 상가·건물 시세(comm_price) 시험(12/26 운영 재시험 '역삼동 상가 시세' → 높은 거래 5건): node tools/comm-price-test.js
   지도 말풍선(map-bld unitMed)과 같은 값 · 기간·건수 · 최근 거래 한 건씩(지번 없음) · 3건 미만이면 값 없음 */
'use strict';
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
  t(r.ok && it && it.um && r.value.unit_med === Math.round(it.um.v) && r.value.unit_basis === it.um.t, `지도 말풍선과 같은 3.3㎡당 가운데값(${it && it.um && Math.round(it.um.v)}만 원 · ${it && it.um && it.um.t})`, [r.value, it && it.um]);
  t(r.value.n === 4 && /일반 거래 4건 기준/.test(r.value.head) && r.value.n_all === it.n && new RegExp('전체 거래 ' + it.n + '건\\(지도 말풍선 건수\\)').test(r.value.head) && /2026\.03\.01~2026\.11\.17 계약/.test(r.value.head), '기간·건수(지분 거래 제외)', r.value.head);
  t(r.value.rows.length === 4 && r.value.rows.every(x => !/\d+\*|＊/.test(x)) && /2026\.11\.17 계약 · 직거래/.test(r.value.rows[0]), '근거: 최근 거래 한 건씩(지번 없음)', r.value.rows);
  t(r.tbl && r.tbl.rows.length === 4, '근거 표');
  const r2 = await AT.TOOLS.comm_price.run({ region: '강남구', dong: '논현동' }, E);
  t(r2.ok && r2.value.unit_med == null && /가운데값을 내지 않았어요/.test(r2.value.head), '3건 미만이면 값 없음(짐작 금지)', r2.value);
  const r3 = await AT.TOOLS.comm_price.run({ region: '강남구', dong: '삼성동' }, E);
  t(!r3.ok && r3.why === 'nomatch', '거래 없는 동은 구 전체로 볼지 물음');
  console.log(`comm-price: ${ok} ok, ${bad} fail`);
  if (bad) process.exit(1);
})();
