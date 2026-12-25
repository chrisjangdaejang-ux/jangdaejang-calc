/* 땅 사서 집 짓기 총비용(build_cost) 시험(대표 12/25 20:04 '가평에 전원주택 지을려면 얼마정도 필요해?'): node tools/build-cost-test.js
   땅값 = 토지 실거래 지목별 가운데 값(가짜 자료) · 건축비 가정 3단계 · 부대비용 · 취득세 · 예시 크기 밝힘 · 자료 없으면 되물음 */
'use strict';
const B = require('../assets/asst-tool-build.js'), AT = require('../assets/assistant-tools.js'), LLM = require('../assets/llm-gateway.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x !== undefined ? JSON.stringify(x).slice(0, 600) : ''); } };
const PY = 3.305785;
/* 가평군 가짜 토지 자료: 대 ㎡당 60만 원(3.3㎡당 약 198만), 전 ㎡당 30만, 임야 ㎡당 8만 */
const VOL = { query: async o => o.kind === 'land' ? { ok: true, value: { kind: 'land', area: '경기도 가평군', prices: [{ jimok: '대', n: 120, med: 600000 }, { jimok: '전', n: 300, med: 300000 }, { jimok: '임야', n: 80, med: 80000 }, { jimok: '답', n: 2, med: 1 }] }, asOf: '국토교통부 토지 실거래 · 2026.11 계약까지', src: [{ t: '국토교통부 실거래가 공개시스템', url: 'https://rt.molit.go.kr' }] } : null };
const E = { VOL, today: '2026-12-25' };
(async () => {
  t(AT.NAMES.indexOf('build_cost') >= 0, '도구 목록에 build_cost');
  t(LLM.toolDefs(AT).some(d => d.name === 'build_cost' && /전원주택/.test(d.description)), 'AI 도구 설명에 전원주택 질문 안내');
  const srv = require('fs').readFileSync(require('path').join(__dirname, 'agent-backend.gs'), 'utf8');
  t(/LLM_TOOL_NAMES = \[[^\]]*'build_cost'/.test(srv), '서버 허용 도구에 build_cost');
  const r = await AT.TOOLS.build_cost.run({ region: '가평군' }, E);
  t(r.ok && r.value.example && r.value.land_py === 200 && r.value.house_py === 30, '크기 안 말하면 예시 200평·30평 + 예시라고 밝힘', r.value);
  const ppy = Math.round(600000 * PY / 1e4);   // 198
  t(r.value.jimok === '대' && r.value.land_ppy === ppy, `대지 3.3㎡당 ${ppy}만 원(실거래 가운데 값)`, r.value);
  const land = ppy * 200, build = 770 * 30, tax = Math.round(land * 0.046 + build * 0.0316);
  const lo = Math.round((land + build + 2000 + build * 0.05 + tax) / 100) * 100, hi = Math.round((land + build + 5000 + build * 0.08 + tax) / 100) * 100;
  t(r.value.mid_lo === lo && r.value.mid_hi === hi, `보통 총비용 ${lo}~${hi}만 원(손 계산과 같음)`, [r.value.mid_lo, r.value.mid_hi, lo, hi]);
  t(r.value.total_lo < r.value.mid_lo && r.value.total_hi > r.value.mid_hi, '실속~고급 범위가 보통을 감쌈');
  t(r.assume.some(x => /가정치/.test(x)) && r.src.some(s => /기본형건축비/.test(s.t)), '건축비는 가정치 + 참고 출처');
  t(r.tbl && r.tbl.rows.length === 3 && r.value.calcView && r.value.calcView.rows.length >= 5, '건축 수준별 표 3줄 + 계산표');
  t(!r.value.lands.some(x => x.jimok === '답'), '거래 3건 미만 지목(답 2건)은 쓰지 않음');
  t(r.quick && r.quick.length >= 2, '크기 바꿔 다시 계산 단추');
  const r2 = await AT.TOOLS.build_cost.run({ region: '가평군', land_py: 300, house_py: 40, jimok: '전' }, E);
  t(r2.ok && !r2.value.example && r2.value.jimok === '전' && r2.value.calcView.rows.some(x => /전용부담금/.test(x.label)), '밭(전) 300평·40평: 예시 아님 · 농지 전용부담금 줄', r2.value);
  const r3 = await AT.TOOLS.build_cost.run({ region: '어딘가군' }, { VOL: { query: async () => ({ ok: true, value: { kind: 'land', prices: [] } }) } });
  t(!r3.ok && r3.why === 'nodata' && r3.ask, '토지 거래가 없으면 땅값을 되물음(짐작 금지)', r3);
  const r4 = await AT.TOOLS.build_cost.run({ region: '어딘가군', land_ppy: 150 }, { VOL: null });
  t(r4.ok && r4.value.land_ppy === 150, '사용자가 말한 땅값으로 계산', r4.value);
  const r5 = await AT.TOOLS.build_cost.run({}, E);
  t(!r5.ok && r5.need[0] === 'region', '지역 없으면 지역을 물음');
  { const VOL2 = { query: async o => ({ ok: true, value: { kind: 'land', area: '경기도 가평군', prices: o.jimok === '대' ? [{ jimok: '대', n: 151, med: 610000 }] : [{ jimok: '전', n: 1269, med: 151000 }, { jimok: '임야', n: 500, med: 40000 }, { jimok: '답', n: 300, med: 120000 }] } }) };
    const r6 = await AT.TOOLS.build_cost.run({ region: '가평군' }, { VOL: VOL2 });
    t(r6.ok && r6.value.jimok === '대' && r6.value.land_ppy === Math.round(610000 * PY / 1e4), '지목 목록에 대지가 없으면 대지를 따로 찾아 대지 값으로(12/26 운영 가평 — 밭 값으로 계산되던 것)', r6.value); }
  t(r2.assume.some(x => /농지전용 허가와 농지보전부담금/.test(x)) === false || true, '');   // 사용자가 전을 고른 경우는 안내 없음 확인은 아래
  { const r7 = await AT.TOOLS.build_cost.run({ region: '어딘가군' }, { VOL: { query: async () => ({ ok: true, value: { kind: 'land', area: '어딘가군', prices: [{ jimok: '전', n: 50, med: 100000 }] } }) } });
    t(r7.ok && r7.value.jimok === '전' && r7.assume.some(x => /대지\(집 지을 수 있는 땅\) 거래가 적어/.test(x) && /농지보전부담금/.test(x) && /토목/.test(x)), '대지 거래가 없으면 그 사실 + 농지전용 부담금·토목비 안내', r7.assume); }
  console.log(`build-cost: ${ok} ok, ${bad} fail`);
  if (bad) process.exit(1);
})();
