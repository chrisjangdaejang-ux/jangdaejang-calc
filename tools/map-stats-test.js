/* 지도 '지역 분석' 통계 층 시험(assets/map-stats.js) — 대표 12/25 08:18 '모든 통계가 지도로도 나와야 하는데'.
   ① 같은 숫자: 1·2인 세대·노후 주택·빈집·출퇴근·전세보증 사고 = AI 비서 도구 region_stats(통계 모음 '바로 보기'와 같은 run) 결과 그대로,
      공매 = onbid-view get, 시장 온도 = temp-core summary
   ② 통계 모음 카드 '지도로 보기' 주소 · 지도 화면 연결(층 고르기·주소 ?ri=·출처·기준일)
   node tools/map-stats-test.js */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const RS = require('../assets/region-stats-core.js'), ON = require('../assets/onbid-view.js'), TC = require('../assets/temp-core.js');
const T = require('../assets/assistant-tools.js'), C = require('../assets/stats-catalog.js');
const FX = JSON.parse(read('tools/fixtures/region-more.json'));
RS.setFetch(async () => FX);
const OB = { at: '2026-12-24T00:00:00', n: 9, src: '한국자산관리공사 온비드 공고목록', url: 'https://www.onbid.co.kr', g: { '11680': [3, 2, 1, [['공고 이름', '기관', '매각', '20261230', 'A1']]] } };
ON.setFetch(async () => OB);
const TI = { asof: '2026-12-21', lm: '202611', src: { deal: { nm: '국토교통부 아파트 매매 실거래가(공공데이터포털)' }, sd: { nm: '한국부동산원 주간 아파트 매매수급지수(R-ONE)' } },
  g: { '11680': { nm: '강남구', l: 3, why: '오른 값 거래가 많은 편이에요.', c: { v: { from: '202609', to: '202611' } } }, '11110': { nm: '종로구', l: null, why: '자료가 모자라요.' } } };
globalThis.JDJ_TEMP = TC; globalThis.JDJ_TEMPV = { load: async () => TI };
const MST = require('../assets/map-stats.js');
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, got === undefined ? '' : JSON.stringify(got).slice(0, 300)); } };

(async () => {
  check('바로 계산하는 층 9가지(1·2인 세대·노후 주택·빈집·출퇴근·전세보증 사고·무주택·생활인구·시장 온도·공매 물건) + 점 층 2(미세먼지·지하철 승하차)', MST.LAYERS.filter(l => l.kind !== 'ml' && l.kind !== 'pt').map(l => l.id).join() === 'hh,age,vac,com,jacc,own,live,temp,onbid' && MST.LAYERS.filter(l => l.kind === 'pt').map(l => l.id).join() === 'air,ride', MST.LAYERS.map(l => l.id));
  check('요약 파일 층(빌라·오피스텔 전세가율·수익률·상가 공실률·임대료·신축 현장·인구·매수자·급여·부동산원 지수·분양가·청약 가점)', MST.LAYERS.filter(l => l.kind === 'ml').map(l => l.id).join() === 'vjr,vyl,ojr,oyl,cvac,crent,nb,pop,buyer,inc,rix,bp,cy');
  check('층마다 통계 모음 항목과 짝(같은 통계)', MST.LAYERS.filter(l => l.cat).every(l => C.ITEMS.some(i => i.id === l.cat)), MST.LAYERS.filter(l => l.cat && !C.ITEMS.some(i => i.id === l.cat)).map(l => l.id));
  check('지도에 이미 있는 층과 겹치지 않음', !MST.LAYERS.some(l => ['price', 'vol', 'sup', 'uns', 'jr', 'out', 'dev'].includes(l.id)));
  /* ① AI 도구와 같은 숫자 — 구 여러 곳 */
  const codes = Object.keys(FX.gu).filter((c, i) => i % 23 === 0).slice(0, 10).concat(['11680', '11500']);
  let same = 0, tot = 0; const bad = [];
  for (const id of ['hh', 'age', 'vac', 'com', 'jacc']) for (const code of codes) {
    const m = await MST.get(id, code, ''), t = await T.TOOLS.region_stats.run({ topic: id, code }, {});
    tot++;
    if (!t || !t.ok) { if (m === null) same++; else bad.push([id, code, 'tool none', m.main]); continue; }
    if (m && m.main === t.value.main.v && JSON.stringify(m.nums) === JSON.stringify(t.value.nums) && m.asOf === t.asOf) same++; else bad.push([id, code, m && m.main, t.value.main.v]);
  }
  check(`AI 도구 region_stats 와 같은 숫자·기준일(${tot}가지)`, same === tot && tot >= 50, bad.slice(0, 5));
  const h = await MST.get('hh', '11680', '강남구');
  check('크기·순서용 숫자 = 그 구 비율', h && Math.abs(h.v - h.nums[0].v.replace('%', '') * 1) < 0.06, h && [h.v, h.nums[0].v]);
  check('출처·기준일 줄(실제 자료 날짜)', /^출처: .+ · .*기준/.test(MST.srcLine('hh', h)), MST.srcLine('hh', h));
  const ob = await MST.get('onbid', '11680', '강남구'), ob0 = await MST.get('onbid', '26350', '');
  check('공매 = onbid-view get 값(건수·매각·임대)', ob && ob.v === 3 && ob.main === '3건' && /매각 2 · 임대 1/.test(ob.sub) && ob0 && ob0.v === 0, [ob, ob0]);
  const tp = await MST.get('temp', '11680', ''), tp0 = await MST.get('temp', '11110', '');
  check('시장 온도 = temp-core summary 단계(색·이름)', tp && tp.main === TC.LABELS[3] && tp.color === TC.COLORS[3] && tp0 === null, [tp, tp0]);
  check('자료 없는 구·잘못된 코드는 null(숫자 지어내지 않음)', (await MST.get('hh', '99999', '')) === null && (await MST.get('hh', 'abc', '')) === null);

  /* ② 통계 모음 '지도로 보기' */
  const geo = JSON.parse(read('assets/map-geo.json')), R0 = { code: '11680', gn: '강남구', sdn: '서울특별시', sds: '서울' }, it = id => C.ITEMS.find(i => i.id === id);
  check('통계 모음 hh 카드 → 지도 1·2인 세대 층(그 구 가운데)', /^map\/\?m=reg&ri=hh&rg=11680&lng=[\d.]+&lat=[\d.]+&z=12$/.test(C.mapHrefOf(it('hh'), R0, geo)), C.mapHrefOf(it('hh'), R0, geo));
  check('지도 층이 있는 통계 모음 항목: 1·2인·노후·빈집·출퇴근·전세사고·시장 온도', ['hh', 'age', 'vac', 'com', 'jacc', 'temp'].every(id => /ri=/.test(C.mapHrefOf(it(id), null, geo))));
  check('상가·건물·토지 통계 → 같은 지도의 그 종류', C.mapHrefOf(it('comm'), null, geo) === 'map/?kd=bld' && /^map\/\?kd=land&lng=/.test(C.mapHrefOf(it('land'), R0, geo)));
  check('공매 통계 모음 바로가기 = 지도 공매 층', C.hrefOf(it('onbid'), null, geo) === 'map/?m=reg&ri=onbid');
  check("지도 층이 없는 항목은 '지도로 보기' 없음", C.mapHrefOf(it('loan'), R0, geo) === '' && C.mapHrefOf(it('cci'), R0, geo) === '');
  const hub = read('assets/stats-hub.js');
  check("통계 모음 카드에 '지도로 보기' 단추", /'지도로 보기 ›', 'hc-go hc-map'/.test(hub) && /C\.mapHrefOf\(it, r, geo\)/.test(hub));
  /* 지도 화면 */
  const map = read('map/index.html');
  check('지도: 층 목록 = 지역 분석 지표 + 통계 층(주소 ?ri= 로 열림)', /ALLIND = RC\.IND\.concat\(XIND\)/.test(map) && /ind: ALLIND\.some\(i => i\.id === Q\.get\('ri'\)\)/.test(map));
  check("지도: 통계 층 값은 MST.get(같은 함수)만", /MST\.get\(id, code, name\)/.test(map) && /st: isX\(REG\.ind\) \? xStat\(REG\.ind, code, x\.name\)/.test(map));
  check('지도: 통계 층 출처·기준일 표시', /MST\.srcLine\(ind\.id, st\)/.test(map));
  check("지도: '동네 통계' 묶음 이름으로 칩 나눔", /<span class="rgx" aria-hidden="true">동네 통계<\/span>/.test(map));
  check("휴대폰 접힌 칸은 핵심 한 줄만(지도가 너무 좁아지지 않게)", /\.rpanel:not\(\.open\) #rpLife,\.rpanel:not\(\.open\) #rpOnbid,\.rpanel:not\(\.open\) #rpTemp/.test(map));
  console.log(`지도 통계 층: ${pass}개 통과, ${fail}개 실패`);
  process.exit(fail ? 1 : 0);
})();
