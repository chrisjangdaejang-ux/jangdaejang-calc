/* 대표 12/26 남은 점 시험: node tools/gap-sido-house-test.js
   ① '전세 끼고 사면 얼마 필요해?' — 앞 답의 매매·전세 대표값으로 closing_costs: 집 수를 말하지 않아도 되묻지 않고 무주택 가정으로 갭·취득세·합계 · 토지거래허가구역 아파트는 갭투자 불가 안내
   ② '울산 다가구 월세 시세' — 시·도만 말하면 구·군별 가운데값 표를 먼저(되묻기로 끝내지 않음) · 구·군이 많은 시·도는 그대로 물음
   ③ 서버 규칙 59 */
'use strict';
const fs = require('fs'), path = require('path');
const AT = require('../assets/assistant-tools.js'), HYB = require('../assets/assistant-hybrid.js'), G = require('../assets/guide-core.js');
const J = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'assets', 'bjd.json'), 'utf8'));
const sidoL = Object.keys(J.sd).map(p => ({ p, name: J.sd[p][0], short: J.sd[p][1] }));
const sgg = Object.keys(J.g).map(c => { const s = sidoL.find(x => x.p === c.slice(0, 2)) || {}; return { code: c, name: J.g[c], sido: s.name, short: s.short }; });
const sido = sidoL.map(s => ({ name: s.name, short: s.short }));
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x !== undefined ? JSON.stringify(x).slice(0, 600) : ''); } };
(async () => {
  /* ① */
  const bot = ['앞서 본 산새마을 전용 58.1㎡ 기준으로 최근 매매 중간값은 1억 2,200만 원, 전세 중간값은 9,750만 원이에요.'];
  const g = HYB.groundArgs('closing_costs', { price: 12200, jeonse: 9750 }, ['전세 끼고 사면 얼마 필요해?'], [], { G, ex: { sgg, sido }, today: '2026-12-26', bot });
  t(g.args.price === 12200 && g.args.jeonse === 9750 && !(g.miss || []).length, '앞 답의 매매·전세 대표값은 지어낸 값이 아님', g);
  const g2 = HYB.groundArgs('closing_costs', { price: 13000, jeonse: 9750 }, ['전세 끼고 사면 얼마 필요해?'], [], { G, ex: { sgg, sido }, today: '2026-12-26', bot });
  t((g2.miss || []).indexOf('price') >= 0, '앞 답에 없는 매매가는 지어낸 값', g2);
  const r = await AT.run({ tool: 'closing_costs', args: { price: 12200, jeonse: 9750 } }, {});
  t(r.ok && r.value.cash.gap === 2450 && r.value.cash.cash_with_acq === 2450 + r.value.acq_total && /무주택으로 보고/.test(r.assume[0]) && r.value.own_assumed, '집 수 없이도 갭·취득세·합계', r.value);
  const rn = await AT.run({ tool: 'closing_costs', args: { price: 60000 } }, {});
  t(!rn.ok && rn.need[0] === 'own', '전세 없이 부대비용만이면 그대로 집 수를 물음');
  const rp = await AT.run({ tool: 'closing_costs', args: { price: 150000, jeonse: 80000, code: '11680', apt: '은마', own: 'one' } }, { today: '2026-12-26' });
  t(rp.ok && /갭투자\)는 막혀/.test(rp.value.cash.permit_note || ''), '토지거래허가구역 아파트 갭투자 불가 안내', rp.value.cash);
  /* ② */
  const E = { G, sggList: sgg, sidoList: sido, loadNR: async () => null };
  const at0 = AT.TOOLS.area_trades.run;
  AT.TOOLS.area_trades.run = async a => { const nm = String(a.region).split(' ').pop(); return { ok: true, value: {}, tradeTables: [{ sum: { n: 100, wn: 90, wdep: 500, wmon: nm === '남구' ? 45 : 40, jmed: 7000, jn: 10, from: '20251225', to: '20261224' } }] }; };
  try {
    const u = await AT.run({ tool: 'region_lease', args: { kind: 'house', region: '울산' } }, E);
    t(u.ok && /울산광역시 단독·다가구 월세 — 구·군별 최근 1년\(2025\.12\.25~2026\.12\.24 계약\)/.test(u.value.head) && u.value.rows.length === 5 && /남구 — 월세 보증금 500만 원 · 월 45만 원/.test(u.value.rows.join('\n')) && /어느 구·군/.test(u.value.next_ask), '울산 → 구·군 5곳 가운데값 먼저 + 마지막에 묻기', u.value);
    const cj = await AT.run({ tool: 'region_lease', args: { kind: 'house', region: '청주' } }, E);
    t(cj.ok && /^청주시 단독·다가구 월세 — 구·군별/.test(cj.value.head) && cj.value.rows.length === 4, '구가 여럿인 시(청주) → 구별 가운데값 먼저', cj.value || cj);
    /* 8회차 qb05-3: 기간 공통 규칙(최근 3개월, 5건 미만이면 1년) 값인데 제목이 '최근 1년'으로 고정이던 것 → 실제 기간 이름 · 신규 계약 기준 · 구·군마다 기간이 섞이면 줄마다 */
    AT.TOOLS.area_trades.run = async a => ({ ok: true, value: {}, tradeTables: [{ months: [3, 1, 6, 12], rows: [['최근 3개월\n2026.09.20~12.24', '90건']], sum: { n: 100, wn: 90, wdep: 300, wmon: 40, jmed: 7000, jn: 10, from: '20260920', to: '20261224' } }] });
    const g3 = await AT.run({ tool: 'region_lease', args: { kind: 'house', region: '울산' } }, E);
    t(g3.ok && /구·군별 최근 3개월\(2026\.09\.20~2026\.12\.24 계약\) 신규 계약 가운데값/.test(g3.value.head) && !/최근 1년/.test(g3.value.head + g3.basis.join(' ')) && /신규 계약/.test(g3.basis.join(' ')), "제목·근거 = 실제 기간 이름(최근 3개월)·신규 계약 기준", g3.value && [g3.value.head, g3.basis]);
    AT.TOOLS.area_trades.run = async a => { const nm = String(a.region).split(' ').pop(), y = nm === '동구'; return { ok: true, value: {}, tradeTables: [{ months: y ? [12] : [3], rows: [[y ? '최근 1년\n2025.12.25~2026.12.24' : '최근 3개월\n2026.09.25~12.24', '9건']], sum: { n: 9, wn: 9, wdep: 300, wmon: 40, jmed: 7000, jn: 3, from: y ? '20251225' : '20260925', to: '20261224' } }] }; };
    const gm = await AT.run({ tool: 'region_lease', args: { kind: 'house', region: '울산' } }, E);
    t(gm.ok && /구·군별 최근 3개월\(거래가 적은 곳은 최근 1년\)\(구·군마다 기간은 줄에\)/.test(gm.value.head) && gm.value.rows.some(r => /^동구\(최근 1년 2025\.12\.25~2026\.12\.24\)/.test(r)) && gm.value.rows.some(r => /^남구\(최근 3개월 2026\.09\.25~2026\.12\.24\)/.test(r)), '구·군마다 기간이 섞이면 제목 + 줄마다 기간', gm.value && [gm.value.head, gm.value.rows]);
    const k = await AT.run({ tool: 'region_lease', args: { kind: 'house', region: '경기' } }, E);
    t(!k.ok && k.why === 'need', '구·군이 많은 경기는 그대로 물음', k);
  } finally { AT.TOOLS.area_trades.run = at0; }
  /* ③ */
  const srv = fs.readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8');
  t(/'59\. 생활권 이름·전세 끼고 사기·시·도 다가구 월세/.test(srv) && /closing_costs\(price, jeonse/.test(srv) && /next_ask/.test(srv) && /국토교통부에 신고된 실거래/.test(srv) && /찾은 추정 위치예요/.test(srv) && /덧붙임은 쓰지 않음/.test(srv), '서버 규칙 59(금액·위치 구분 포함)');
  console.log(`gap-sido-house: ${ok} ok, ${bad} fail`);
  if (bad) process.exit(1);
})();
