/* calc #488 — '○○군 아파트 거래량'이 시세 카드로 가던 것 → 거래량 전용 답(기간별 건수·1년 전 같은 때 대비·직거래 포함 표기·실제 날짜).
   자료: tools/sparse-488-fixture.json(영양군·종로구 일부 단지 파일) + 지역 목록 최소 모형. 실행: node tools/asst-volume-route-488-test.js */
const V = require('../assets/volume-core.js');
const MK = require('../assets/asst-market.js');
const B = require('../assets/bjd.json');
const FX = require('./sparse-488-fixture.json');
let ok = 0, bad = 0;
const t = (name, c, why) => { if (c) ok++; else { bad++; console.log('실패:', name, why === undefined ? '' : JSON.stringify(why).slice(0, 400)); } };
const months = []; for (let y = 2023, m = 12; months.length < 36; m++) { if (m > 12) { m = 1; y++; } months.push(`${y}${String(m).padStart(2, '0')}`); }
const IX = { updated: '2026-12-21', months, dataTo: '202611', sgg: {} };
const LI = { sido: [{ n: '서울특별시', g: [{ c: '11110', n: '종로구' }] }, { n: '경상북도', g: [{ c: '47760', n: '영양군' }] }] };
V.setFetch(async u => { const m = /\/data\/(.*)\.json$/.exec(u); if (!m) return null; if (m[1] === 'index') return IX; if (m[1] === 'land/index') return LI; const p = /^price\/(\d{5})$/.exec(m[1]); return p ? FX['price/' + p[1]] || null : null; });
V.setToday('202612');
const E = { bjd: async () => B, sggName: g => B.g[g], loadPrice: async g => FX['price/' + g] || null };
(async () => {
  let A = await MK.answer('영양군 아파트 거래량 알려줘', E);
  const R = FX['price/47760'].units.flatMap(u => u[11] || []).filter(r => String(r[0]) >= '20260801' && String(r[0]) <= '20261031');
  t('영양군 거래량: 시세 카드가 아니라 거래량 답', A && A.kind === 'region_volume' && /거래량/.test(A.card.head) && !/중간값/.test(A.card.head), A && A.card);
  t('영양군 거래량: 실제 날짜(첫날~말일)·달 단위 없음', A && /2026년 8월 1일 ~ 2026년 10월 31일/.test(A.card.ex) && !/2026년 8~10월/.test(JSON.stringify(A.card)), A && A.card.ex);
  t('영양군 거래량: 건수 = 표본(직거래 포함) + 직거래 건수 표기', A && A.card.nums[0].v === `${R.length}건(직거래 ${R.filter(r => r[4] === 1).length}건 포함)`, [A && A.card.nums[0], R.length]);
  t('영양군 거래량: 1년 전 같은 때 비교 칸·날짜', A && A.card.nums.some(n => /1년 전 같은 때/.test(n.k) && /2025년 8월 1일 ~ 2025년 10월 31일/.test(n.s)), A && A.card.nums);
  t('영양군 거래량: 말풍선 글도 실제 날짜·직거래 표기', A && (!A.say || (/2026년 8월 1일 ~ 2026년 10월 31일/.test(A.say) && /직거래 \d+건 포함/.test(A.say))), A && A.say);
  A = await MK.answer('종로구 아파트 거래 많이 줄었어?', E);
  t('종로구 "거래 많이 줄었어?" → 거래량 답', A && A.kind === 'region_volume', A && A.kind);
  A = await MK.answer('종로구 아파트 시세 알려줘', E);
  t('시세 질문은 그대로 시세 카드', A && /^region_sale/.test(A.kind), A && A.kind);
  A = await MK.answer('종로구 아파트 거래량이랑 시세', E);
  t('거래량+시세를 함께 물으면 시세 카드(건수 표 포함)', A && A.kind !== 'region_volume', A && A.kind);
  console.log(`asst-volume-route-488: ${ok}/${ok + bad}`);
  if (bad) process.exit(1);
})();
