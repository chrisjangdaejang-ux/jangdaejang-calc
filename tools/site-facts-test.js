/* 건물·입지 정보 공용 함수(assets/site-facts.js) — 실행: node tools/site-facts-test.js </dev/null
   자료: tools/fixtures/site-facts.json(강남구 공개 comm·bmap·poi 에서 뽑음) · data/plans/future-plans.json(사이트 그대로)
   ① 거래 줄 세 모양(comm tr 배열·bmap decode·trade-list txRow)이 같은 값 ② 준공·연면적·대지 ㎡(평) ③ 용도지역 쉬운 말
   ④ 위치 기준(추정 위치 약 100m > 동 가운데 어림, 모르면 역·계획 없음) ⑤ 가까운 역(station-near 와 같은 거리) ⑥ 개발 계획(future-core near 와 같음)
   ⑦ 지어내지 않음(층수 null·자료 없음) ⑧ 지번을 내보내지 않음 */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const F = require('../assets/site-facts.js'), S = require('../assets/station-near.js'), FC = require('../assets/future-core.js');
const FX = JSON.parse(read('tools/fixtures/site-facts.json')), FP = JSON.parse(read('data/plans/future-plans.json'));
let pass = 0, fail = 0;
function check(name, cond, extra) { if (cond) pass++; else { fail++; console.log('  실패:', name, extra !== undefined ? JSON.stringify(extra).slice(0, 400) : ''); } }
const ctx = { dc: FX.dc, poi: FX.poi, near: FX.near, fp: FP };
const [gEst, gDong] = FX.g, c1 = FX.c[0];

/* ① 세 모양 */
{ const a = F.norm(gEst, { k: 'g' });
  const b = F.norm({ id: 'g0', k: 'g', dong: gEst[1], date: gEst[1] && gEst[0], use: gEst[3], zone: gEst[4], area: gEst[5], land: gEst[6], floor: null, amt: gEst[8], est: { lng: gEst[11][0], lat: gEst[11][1], grade: 1, src: 'm' } });
  const t = F.norm({ date: String(gEst[0]), dong: gEst[1], jibun: gEst[2], sub: gEst[3], zone: gEst[4], area: gEst[5], land: gEst[6], floor: null, amt: gEst[8], by: gEst[10] }, { k: 'g' });
  check('comm 배열 → 통건물·면적·금액·준공·추정 위치', a.k === 'g' && a.area === 7183.43 && a.land === 526.5 && a.amt === 10900000 && a.by === 1993 && a.est && a.est.year === 1993 && a.est.garea === 7183, a);
  check('bmap decode 줄(준공 연도 없음)도 같은 위치·면적', b.k === 'g' && b.area === a.area && b.est.xy[0] === a.est.xy[0] && b.by === null, b);
  check('trade-list txRow 도 같은 값', t.k === 'g' && t.area === a.area && t.by === 1993 && t.zone === a.zone, t);
  check('대지 없는 배열은 구분상가로 어림', F.norm(c1).k === 'c');
  check('땅 txRow(지목 전)은 땅으로 어림', F.norm({ date: '20261105', dong: '세곡동', sub: '전', zone: '개발제한구역', area: 820, amt: 50000 }).k === 'l'); }

/* ② 준공·면적 */
{ const f = F.facts(gEst, ctx);
  check('준공 1993년 · 거래 때 33년 차(실거래 신고 건축년도)', f.built.year === 1993 && f.built.age === 33 && /실거래/.test(f.built.src), f.built);
  check('연면적·대지 ㎡(평) — 3.305785㎡ = 1평', f.garea.say === '7,183㎡(2,173평)' && f.land.say === '527㎡(159평)', [f.garea, f.land]);
  const b = F.facts({ k: 'g', dong: '삼성동', date: '20261020', use: '숙박', zone: '일반상업', area: null, land: 526.5, amt: 10900000, est: [127.059, 37.508, 1, '숙박시설', 7183, 1993, 'm'] }, ctx);
  check('신고 칸이 비면 건축물대장 맞춤 값(준공·연면적)으로', b.built.year === 1993 && /건축물대장/.test(b.built.src) && b.garea.m2 === 7183, b.built);
  const c = F.facts(c1, ctx);
  check('구분상가: 전용 ㎡(평)·거래한 층, 연면적은 없음', c.area.say === '161㎡(49평)' && c.dealFloor === 3 && c.garea === null && c.lines.some(l => l === '거래한 층 3층'), c.lines); }

/* ③ 용도지역 */
{ const z = F.zoneOf('일반상업'), r = F.zoneOf('제3종일반주거'), gb = F.zoneOf('개발제한구역');
  check('신고 칸 그대로 + 지역 붙임 · 묶음 · 쉬운 말', z.name === '일반상업지역' && z.group === '상업' && /상업지역/.test(z.easy) && r.name === '제3종일반주거지역' && r.group === '주거', [z, r]);
  check('개발제한구역은 "구역" 그대로·그린벨트 풀이·이름 두 번 안 씀', gb.name === '개발제한구역' && /그린벨트/.test(gb.easy) && !/개발제한구역/.test(gb.easy), gb);
  check('빈 칸·"-"는 null', F.zoneOf('') === null && F.zoneOf('-') === null);
  check('제1종·제2종·준주거 구분', F.zoneOf('제1종일반주거').easy !== F.zoneOf('제2종일반주거').easy && /준주거/.test(F.zoneOf('준주거').name)); }

/* ④ 위치 기준 */
{ const a = F.facts(gEst, ctx), b = F.facts(gDong, ctx);
  check('추정 위치 있으면 est(약 100m)', a.loc.basis === 'est' && /약 100m/.test(a.loc.say) && a.loc.xy[0] === 127.059, a.loc);
  check('없으면 동 가운데 어림(dong) — 그렇다고 밝힘', b.loc.basis === 'dong' && /역삼동 가운데/.test(b.loc.say) && b.loc.xy[0] === FX.dc['역삼동'][0], b.loc);
  const u = F.facts(Object.assign([], gDong, { 1: '없는동' }), ctx);
  check('동도 모르면 위치 null → 역·계획 재지 않음(지어내지 않음)', u.loc === null && u.station.none === 'loc' && u.plans.none === 'loc' && u.plans.list.length === 0, [u.station, u.plans]); }

/* ⑤ 가까운 역 */
{ const a = F.facts(gEst, ctx), P = F.stations(ctx), L = S.nearest(P, a.loc.xy, { n: 2 });
  check('station-near 와 같은 역·같은 거리·같은 걷는 시간', a.station.name === L[0].n && a.station.m === L[0].m && a.station.walk === L[0].w && a.station.m > 0, [a.station, L[0]]);
  check('추정 위치는 걷는 시간까지, 동 가운데는 약 100m 단위·걷는 시간 없음', / 걸어서 약 \d+분/.test(a.station.say) && !/동 가운데/.test(a.station.say), a.station.say);
  const b = F.facts(gDong, ctx);
  check('동 가운데 기준은 "약"·"동 가운데 기준" 표시', b.station.rough && /직선 약 /.test(b.station.say) && /동 가운데 기준/.test(b.station.say) && b.station.walk === null && !/걸어서/.test(b.station.say), b.station);
  check('places/near 역 줄과 poi 역이 겹치면 한 번만', P.st.length === FX.poi.st.length, [P.st.length, FX.poi.st.length]);
  check('대학(u) 줄은 역으로 안 씀', !P.st.some(s => /대학교/.test(s[0])));
  const far = F.facts({ k: 'l', dong: '먼곳', date: '20261101', zone: '계획관리', area: 1000, amt: 1, est: { lng: 126.9, lat: 34.6 } }, ctx);
  check('5km 안에 역이 없으면 그렇다고(이름 지어내지 않음)', far.station.none === 'far' && !far.station.name && /5km 안에 지하철역이 없어요/.test(far.station.say), far.station);
  const nd = F.facts(gEst, { dc: FX.dc, fp: FP });
  check('역 자료가 없으면 "받지 못했어요"', nd.station.none === 'data' && /받지 못했어요/.test(nd.station.say), nd.station); }

/* ⑥ 개발 계획 */
{ const a = F.facts(gEst, ctx), n = FC.near(FP, a.loc.xy);
  const names = n.lines.map(x => x.L.name).concat(n.areas.map(x => x.A.name));
  check('future-core near 와 같은 계획들(가까운 순 최대 3)', a.plans.n === names.length && a.plans.list.every(p => names.includes(p.name)) && a.plans.list.length === Math.min(3, names.length) && a.plans.list.every((p, i, L) => !i || L[i - 1].m <= p.m), [a.plans.list.map(p => p.name), names]);
  check('계획 확인일을 밝힘', a.plans.checked === FP.checked && a.asOf.indexOf('개발 계획 확인일 ' + FP.checked) >= 0, a.asOf);
  check('목표 시기는 자료에 있는 것만(없으면 안 붙임)', a.plans.list.every(p => (p.due ? a.plans.say.indexOf(p.due) >= 0 : true)) && !/목표 목표/.test(a.plans.say), a.plans.say);
  const none = F.facts({ k: 'l', dong: '먼곳', date: '20261101', zone: '농림', area: 1000, amt: 1, est: { lng: 126.9, lat: 34.6 } }, ctx);
  check('반경 안 계획이 없으면 반경과 함께 "없어요"', none.plans.list.length === 0 && /철도 2km·개발 3km·정비구역 1km/.test(none.plans.say), none.plans);
  check('계획 자료가 없으면 지어내지 않음', F.facts(gEst, { dc: FX.dc, poi: FX.poi }).plans.none === 'data'); }

/* ⑦ 층수 */
{ const a = F.facts(gEst, ctx);
  check('건물 전체 층수는 공개 자료에 없어 null + 이유(지어내지 않음)', a.floors === null && /층수/.test(a.floorsWhy) && !a.lines.some(l => /지상|층 건물/.test(l)), a.floorsWhy); }

/* ⑧ 지번·개인정보 */
{ const all = JSON.stringify([F.facts(gEst, ctx), F.facts(gDong, ctx), F.facts(c1, ctx), F.many(FX.g, ctx, { k: 'g' })]);
  check('결과에 지번 칸·가린 지번 없음', !/jibun|"1\*\*"|"8\*\*"/.test(all));
  const m = F.many(FX.g, ctx, { k: 'g' });
  check('여러 건(순위·비교): 짧은 칸', m.length === 2 && /1993년 준공/.test(m[0].short) && /일반상업지역/.test(m[0].short) && /역/.test(m[0].short), m.map(x => x.short)); }

/* ⑨ 자료 받기 */
(async () => {
  const asked = [];
  const c = await F.loadCtx(p => { asked.push(p); return p === 'bmap/11680' ? { dc: FX.dc } : p === 'places/near' ? FX.near : p === 'poi/s00' ? FX.poi : null; }, { g: '11680', sd: 's00', fp: FP });
  check('loadCtx: 비서 loadAux 꼴 이름(bmap/구·places/near·poi/시도)으로 받고 fp 는 넘긴 것 그대로', asked.sort().join(',') === 'bmap/11680,places/near,poi/s00' && c.dc === FX.dc && c.fp === FP && c.near === FX.near, asked);
  const e = await F.loadCtx(() => { throw new Error('x'); }, { g: '11680', sd: 's00' });
  check('받다 실패해도 멈추지 않음', e && e.dc === null && e.near === null && e.fp === null, e);
  /* ⑩ 화면 문구 규칙 */
  const src = read('assets/site-facts.js'), say = F.facts(gEst, ctx).lines.join(' ') + F.facts(c1, ctx).lines.join(' ');
  check('평당 대신 ㎡(평) · "실시간" 없음', !/평당|실시간/.test(say) && !/평당|실시간/.test(src.replace(/\/\*[\s\S]*?\*\//g, '')), say);
  console.log(`site-facts: ${pass} 통과, ${fail} 실패`);
  process.exit(fail ? 1 : 0);
})();
