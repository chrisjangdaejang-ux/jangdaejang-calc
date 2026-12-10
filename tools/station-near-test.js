/* 가까운 지하철역(assets/station-near.js) — 실행: node tools/station-near-test.js </dev/null
   자료: tools/fixtures/station-near.json(엔진 content_kit.py poi 가 만든 부산·대구·대전 역 + 공개 단지 좌표 3곳)
   ① 거리·걷는 시간 계산(따로 계산한 값과 같음) ② 1.5km 안에 없을 때 지어내지 않음 ③ 비서 질문 고르기(계획·시세 질문은 가로채지 않음)·장소 뽑기
   ④ 비서 답(단지 → 가장 가까운 역·노선·직선·걸어서, 되묻기 이유) ⑤ 화면 연결(지도 카드·내 집 시세·길잡이 대화·sw 캐시) */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const S = require('../assets/station-near.js');
const FX = JSON.parse(read('tools/fixtures/station-near.json'));
let pass = 0, fail = 0;
function check(name, cond, extra) { if (cond) pass++; else { fail++; console.log('  실패:', name, extra !== undefined ? JSON.stringify(extra).slice(0, 400) : ''); } }
const D = n => FX.danji.find(d => d.apt === n);

/* ① 계산 */
{ const L = S.nearest(FX.poi.s01, D('해운대두산위브더제니스').xy);
  check('부산 해운대두산위브더제니스 → 동백역(부산 2호선) 599m · 걸어서 12분', L[0] && L[0].n === '동백역' && L[0].ln === '부산 2호선' && L[0].m === 599 && L[0].w === 12, L[0]);
  check('가까운 순 3곳까지, 1.5km 안만', L.length === 2 && L.every((x, i) => !i || L[i - 1].m <= x.m) && L.every(x => x.m <= 1500), L); }
{ const L = S.nearest(FX.poi.s02, D('범어에스케이뷰').xy);
  check('대구 범어에스케이뷰 → 수성구청역(대구 2호선) 293m · 6분', L[0].n === '수성구청역' && L[0].ln === '대구 2호선' && L[0].m === 293 && L[0].w === 6, L[0]); }
{ const L = S.nearest(FX.poi.s05, D('크로바').xy);
  check('대전 둔산 크로바 → 시청역(대전 1호선) 544m · 11분', L[0].n === '시청역' && L[0].ln === '대전 1호선' && L[0].m === 544 && L[0].w === 11, L[0]); }
check('걷는 시간 = 직선×1.3÷67(최소 1분)', S.walkMin(0) === 1 && S.walkMin(670) === 13 && S.walkMin(1000) === 19);
check('거리 글: 10m 단위·1km 넘으면 km', S.mTxt(599) === '600m' && S.mTxt(1449) === '1.4km');
check('노선 이름 없는 예전 poi(3칸)도 됨', S.nearest({ st: [['잠실', 127.1001, 37.5133]] }, [127.1, 37.513])[0].ln === '');

/* ② 멀면 지어내지 않음 */
{ const r = S.summary(FX.poi.s05, [127.30, 36.33]);
  check('1.5km 안에 없으면 far + 가장 가까운 곳(5km 안)', r.far && /1\.5km 안에 지하철역이 없어요/.test(r.t), r);
  const r2 = S.summary(FX.poi.s05, [127.36, 36.30]);
  check('5km 안에도 없으면 버스·자차 안내(역 이름 없음)', r2.far && !r2.list.length && /5km 안에 지하철역이 없어요/.test(r2.t), r2);
  check('자료 없으면 null', S.summary(null, [127, 36]) === null && S.nearest({}, [127, 36]).length === 0); }

/* ③ 질문 고르기 */
const yes = ['해운대 두산위브더제니스 근처 지하철역 어디예요?', '범어 SK뷰 역까지 몇 분?', '둔산 크로바 가까운 역은?', '반포자이 근처 지하철역?', '크로바 역세권인가요?', '대전 둔산동 한마루아파트 지하철역 가까워요?'];
const no = ['GTX-B 역 언제 개통해요?', '대구 엑스코선 착공했나요', '은마 시세 얼마예요', '역세권 아파트 추천해 주세요', '부산 사상하단선 언제 개통해요', '지하철 신설 계획 있어요?'];
check('가까운 역 질문은 고름', yes.every(S.detect), yes.filter(q => !S.detect(q)));
check('계획·개통·시세·추천 질문은 가로채지 않음', no.every(q => !S.detect(q)), no.filter(S.detect));
check('장소만 뽑기(단지 이름 끝 글자 보존: 자이)', S.place('반포자이 근처 지하철역?') === '반포자이' && S.place('범어 SK뷰 역까지 몇 분?') === '범어 SK뷰' && S.place('대전 둔산동 한마루아파트 지하철역 가까워요?') === '대전 둔산동 한마루아파트', [S.place('반포자이 근처 지하철역?'), S.place('범어 SK뷰 역까지 몇 분?')]);

/* ④ 비서 답 */
(async () => {
  const fl = s => String(s || '').replace(/\s/g, '').toLowerCase();
  const E = { findDanji: async n => FX.danji.find(d => [d.apt].concat(d.alias).some(a => fl(n).indexOf(fl(a)) >= 0)) || null, xyOf: async d => d.xy, poi: async sd => FX.poi[sd] || null,
    mineUrl: d => 'mine/?sd=' + d.sd, mapUrl: d => 'map/?sd=' + d.sd + '&f=1&po=1' };
  const A = await S.answer('해운대 두산위브더제니스 근처 지하철역 어디예요?', E);
  check('답: 머리글·말 — 동백역', /가장 가까운 역은 동백역/.test(A.card.head) && /동백역\(부산 2호선\).*직선 600m, 걸어서 약 12분/.test(A.say), A.say);
  check('답: 숫자 칸 3곳 이하·노선·기준일', A.card.nums.length >= 1 && A.card.nums.length <= 3 && A.card.nums[0].k === '동백역 · 부산 2호선 · 직선 600m' && A.card.nums[0].v === '걸어서 약 12분' && /지방 도시철도 2026-06-30 기준/.test(A.card.asOf), A.card);
  check('답: 직선·어림이라고 밝힘', /직선 거리/.test(A.card.ex) && /어림/.test(A.card.ex));
  check('답: 지도(역 레이어 켜짐)·시세 링크', A.links.some(l => /map\/.*po=1/.test(l.href)) && A.links.some(l => /^mine\//.test(l.href)), A.links);
  const Q = await S.answer('근처 지하철역 어디예요?', E);
  check('단지 없으면 되묻기 + 이유 한 줄', Q.ask && /어느 단지/.test(Q.ask.t) && /^이걸 여쭤보는 이유:/.test(Q.ask.why), Q);
  const N = await S.answer('없는단지아파트 근처 지하철역', E);
  check('못 찾으면 이름을 다시 묻기(지어내지 않음)', N.ask && /찾지 못했어요/.test(N.ask.t), N);
  const X = await S.answer('크로바 근처 지하철역', Object.assign({}, E, { xyOf: async () => null }));
  check('좌표 없으면 계산 못 했다고 밝힘', X.card && /좌표가 아직 없어/.test(X.card.ex) && !X.card.nums.length, X.card);

  /* ⑤ 화면 연결 */
  const map = read('map/index.html'), mine = read('mine/index.html'), guide = read('assets/guide.js'), sw = read('sw.js');
  check('지도 카드: 가까운 역 줄(학군·생활 위) + 스크립트', /<dt class="stn" hidden>가까운 역<\/dt>[\s\S]{0,400}id="lfrK"/.test(map) && /assets\/station-near\.js\?v=2/.test(map) && /JDJ_STN\.summary\(P, \[d\.lng, d\.lat\]\)/.test(map));
  check('내 집 시세: 가까운 지하철역 칸(학군·생활 앞) + 스크립트', /id="stnSec"[\s\S]{0,80}id="lifeSec"/.test(mine) && /assets\/station-near\.js\?v=2/.test(mine) && /function fillStn\(d\)/.test(mine) && /fillStn\(d\);\s*\n\s*fillLife\(d\);/.test(mine));
  check('길잡이 대화: 동네 통계 다음·혼합 경로 앞에서 가까운 역 답 + 되묻기 이어받기(SPEND)', /JDJ_STN\.detect\(snQ\)[\s\S]*?if \(o\.hybrid && t && qv === undefined\)/.test(guide) && /SPEND = '1'/.test(guide) && guide.indexOf('JDJ_RSTAT.topicOf(rsQ)') < guide.indexOf('JDJ_STN.detect(snQ)'));
  check('sw.js 미리 받기 목록에 station-near.js', /'\.\/assets\/station-near\.js\?v=2'/.test(sw));
  console.log(`가까운 역: ${pass}/${pass + fail} 통과`);
  process.exit(fail ? 1 : 0);
})();
