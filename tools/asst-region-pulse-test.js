/* AI 비서가 지도 '지역 분석'의 미분양·외지인 매입을 씀(대표 12/25 08:12 '보유 통계 중 반영 안 된 것 모두 반영') — 실행: node tools/asst-region-pulse-test.js
   예전: region/sNN.json 의 uns(미분양)·und(준공 후 미분양)·out(외지인 매입)은 지도에만 — '수성구 미분양 몇 호?'에 AI 도구가 없었음.
   지금: supply_info(한 지역·여러 지역 순위)·region_stats(topic out)가 지도와 같은 함수(assets/region-core.js stat)·같은 출처 문구로 돌려줌.
   고정 자료: tools/fixtures/region-s02-pulse.json(2026-12-25 공개 region/s02.json 에서 해당 칸만) · tools/fixtures/owner-seq/index.json */
'use strict';
const fs = require('fs'), path = require('path');
const TL = require('../assets/assistant-tools.js'), RC = require('../assets/region-core.js'), ADT = require('../assets/asst-data-tools.js'), M = require('../assets/mine-core.js');
const ix = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'owner-seq', 'index.json'), 'utf8'));
const RG = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'region-s02-pulse.json'), 'utf8'));
let ok = 0, bad = 0;
const check = (n, c, d) => { if (c) ok++; else { bad++; console.log('실패: ' + n, d !== undefined ? JSON.stringify(d).slice(0, 700) : ''); } };
const n0 = v => Math.round(v).toLocaleString('ko-KR');

(async () => {
  const asked = [];
  const G = require('../assets/guide-core.js');
  const sggList = Object.keys(ix.sgg || {}).map(c => { const g = ix.sgg[c], sd = (ix.sido || []).filter(x => x.name === g.sido)[0] || {}; return { code: c, name: g.name, sido: g.sido, short: sd.short || '' }; });   // stats-env.js 와 같은 모양
  const sidoList = (ix.sido || []).map(s => ({ id: s.id, name: s.name, short: s.short }));
  const E = { ix, M, G, sggList, sidoList, today: '2026-12-25', loadSido: async () => [], loadNR: async () => null, loadAux: async p => { asked.push(p); return p === 'region/s02' ? RG : null; } };
  const code = Object.keys(ix.sgg).find(c => ix.sgg[c].name === '수성구' && ix.sgg[c].sido === '대구광역시');
  const g = RG.gu[code], st = RC.stat('uns', g, {}, {});
  check('고정 자료: 수성구 미분양 있음', code && g && st.v > 0, { code, g });

  let r = await TL.run({ tool: 'supply_info', args: { region: '대구 수성구' } }, E);
  check('supply_info 한 지역: 미분양이 지도와 같은 값(region-core stat)', r.ok && r.value.unsold && r.value.unsold.n === st.v && r.value.unsold.ago === g.uns[1] && r.value.unsold.done === g.und[0], r.value && r.value.unsold);
  check('supply_info 한 지역: 근거에 출처·기준 달 그대로(2026년 10월 기준)', (r.basis || []).some(x => x.indexOf(`미분양 ${n0(st.v)}호`) >= 0 && /국토교통부 미분양주택현황/.test(x) && /2026년 10월 기준/.test(x)), r.basis);
  check('supply_info 한 지역: 머리글·지도 바로가기', /미분양 \d/.test(r.value.head) && (r.value.links || []).some(l => /ri=uns/.test(l.href)), r.value);
  check('자료 창구: region/s02 만 받음', asked.indexOf('region/s02') >= 0 && ADT.AUX_RE.test('region/s02') && !ADT.AUX_RE.test('region/onbid'));

  r = await TL.run({ tool: 'supply_info', args: { region: '대구' } }, E);
  const want = Object.keys(RG.gu).filter(c => RG.gu[c].uns && RG.gu[c].uns[0] != null).sort((a, b) => RG.gu[b].uns[0] - RG.gu[a].uns[0]);
  const top = want[0], topNm = ix.sgg[top].name, tot = want.reduce((t, c) => t + RG.gu[c].uns[0], 0);
  check('supply_info 대구 전체: 미분양 많은 곳 1위·합계가 원자료와 같음', r.ok && r.value.unsold && r.value.unsold.rank[0].indexOf(`${topNm} ${n0(RG.gu[top].uns[0])}호`) === 0 && r.value.unsold.total === tot, { u: r.value && r.value.unsold, topNm, tot });

  r = await TL.run({ tool: 'region_stats', args: { topic: 'out', region: '대구 수성구' } }, E);
  const so = RC.stat('out', g, {}, {});
  check('region_stats out: 지도와 같은 값·기간(2026년 10월까지 6개월)', r.ok && r.value.nums[0].v === so.main && /2026년 10월까지 6개월/.test(r.asOf) && /한국부동산원/.test(r.basis[0]), r);
  r = await TL.run({ tool: 'region_stats', args: { topic: 'out', region: '대구 군위군' } }, E);
  check('region_stats out: 자료 없는 곳은 숫자 없이 없다고', !r.ok && r.why === 'nodata', r);

  /* 한국부동산원 매매·전세가격지수 1년 변화(rix) — 지도 가격 층 change 함수 그대로 */
  const ixc = Object.keys(RG.gu).find(c => RG.gu[c].ix && RG.gu[c].ix.mj);
  if (ixc) {
    const rr = await TL.run({ tool: 'region_stats', args: { topic: 'rix', code: ixc } }, E), cm = RC.change(RG.gu[ixc].ix.ms, 12), cj = RC.change(RG.gu[ixc].ix.mj, 12);
    const f = c => `${Math.round(c.pct * 10) / 10 > 0 ? '+' : ''}${(Math.round(c.pct * 10) / 10).toFixed(1)}%`;
    check('rix: 매매·전세 지수 1년 변화 = region-core change', rr.ok && rr.value.nums.length === 2 && rr.value.nums[0].v === f(cm) && rr.value.nums[1].v === f(cj) && /매매가격지수/.test(rr.value.nums[0].k) && /전세가격지수/.test(rr.value.nums[1].k), rr.value);
    check('rix: 기준 달 = 자료 마지막 달·표본 조사라고 밝힘', rr.asOf === `${cm.to.slice(0, 4)}년 ${+cm.to.slice(4)}월 기준` && /표본 조사/.test(rr.basis[0]), [rr.asOf, rr.basis]);
  } else check('고정 자료: 부동산원 지수 있는 구', false);

  /* 지역 읽기: '대구'가 해운대구로 잡히던 것(예전 split 꼬리 이름), 시 안의 구 꼬리 이름은 그대로 */
  const R1 = ADT.regionOf({ region: '대구' }, {}, ix), R2 = ADT.regionOf({ region: '서구' }, {}, ix);
  check("regionOf: '대구'는 대구광역시(해운대구 아님)", R1 && !R1.code && R1.name === '대구광역시', R1);
  const cityGu = Object.keys(ix.sgg).find(c => /^[가-힣]+시 [가-힣]+구$/.test(ix.sgg[c].name));
  if (cityGu) { const tail = ix.sgg[cityGu].name.split(' ')[1], same = Object.keys(ix.sgg).filter(c => ix.sgg[c].name.split(' ').pop() === tail).length; const R3 = ADT.regionOf({ region: tail }, {}, ix); if (same === 1) check('regionOf: 시 안의 구 꼬리 이름(' + tail + ')', R3 && R3.code === cityGu, R3); }
  void R2;

  /* 설명·화면 연결 */
  const LG = require('../assets/llm-gateway.js'), defs = LG.toolDefs(TL);
  check('도구 설명 600자 안·out 주제·미분양', ['region_stats', 'supply_info'].every(n => defs.find(d => d.name === n).description.length <= 600) && /out 외지인/.test(defs.find(d => d.name === 'region_stats').description) && /미분양/.test(defs.find(d => d.name === 'supply_info').description));
  const AH = fs.readFileSync(path.join(__dirname, '..', 'assistant', 'index.html'), 'utf8'), SH = fs.readFileSync(path.join(__dirname, '..', 'assets', 'stats-hub.js'), 'utf8');
  check('비서 화면·통계 모음이 region-core.js 를 실음', /assets\/region-core\.js\?v=\d+/.test(AH) && /'region-core\.js\?v=\d+'/.test(SH));

  console.log(`asst-region-pulse(지도 지역 통계 → AI): ${ok} 통과 · ${bad} 실패`);
  if (bad) process.exitCode = 1;
})();
