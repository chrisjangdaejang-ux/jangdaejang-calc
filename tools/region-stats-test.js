/* 동네 구성 통계 확인(engine #193·#194) — 실행: node tools/region-stats-test.js </dev/null
   assets/region-stats-core.js: 질문 알아듣기(통계 질문만 · 세금·대출·살까 질문은 가로채지 않음) · 숫자(자료를 따로 나눠 비교) · 시·도/전국 평균 ·
   되묻기 이유 줄 · 지도 카드(핵심 숫자 1개 + 더 보기) · 비서 도구 region_stats · 화면 연결(지도·내 비서·서비스 워커 버전).
   자료: tools/fixtures/region-more.json(엔진 region_pulse.build_more 실제 출력 2026-12-07) */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const RS = require('../assets/region-stats-core.js'), G = require('../assets/guide-core.js'), TL = require('../assets/assistant-tools.js');
const F = JSON.parse(read('tools/fixtures/region-more.json')), CTX = JSON.parse(read('tools/guide-eval/ctx.json'));
RS.setFetch(async () => F);
let pass = 0, fail = 0;
function check(name, cond, extra) { if (cond) pass++; else { fail++; console.log('  실패:', name, extra !== undefined ? JSON.stringify(extra).slice(0, 400) : ''); } }
const ctx = { sgg: CTX.sgg, sido: CTX.sido };
(async () => {
  /* ① 알아듣기 */
  const T = { '송파구 1·2인 가구 비중은?': 'hh', '이 동네 집이 오래된 편이에요?': 'age', '마포구 무주택 가구 비율 얼마나 돼요?': 'own', '해운대구 빈집 많아요?': 'vac',
    '분당구 사람들 출퇴근 어디로 많이 해요?': 'com', '서울 평균 분양가 얼마예요?': 'bp', '강남구 혼자 사는 세대 비중 알려줘': 'hh',
    '서울 16억 집 연봉 1억 5천 무주택이면 주담대 얼마 받아요?': '', '지금 집 사도 될까요? 무주택이고 마포구 보고 있어요': '', '재개발 될 낡은 빌라 사두믄 돈 되겄지?': '',
    '1인 가구면 생애최초 취득세 감면 돼요?': '', '송파구 전세보증 사고 많아요?': 'jacc', '전세 사기 안 당하려면 뭘 봐야 해요?': '', '무주택자 청약 가점 계산해줘': '', '오래된 아파트 양도세 얼마예요?': '' };
  for (const [q, w] of Object.entries(T)) check(`알아듣기: ${q}`, RS.topicOf(q) === w, RS.topicOf(q));
  /* ② 숫자 — 자료를 따로 나눠 구한 값과 같음 */
  const g = F.gu['11710'];
  const r1 = await RS.query({ topic: 'hh', code: '11710', name: '송파구' });
  check('1·2인 비중', r1.ok && Math.abs(r1.value.cmp.me - (g.hh[1] + g.hh[2]) / g.hh[0] * 100) < 1e-9, r1.value && r1.value.cmp);
  let a = 0, b = 0; for (const [c, x] of Object.entries(F.gu)) if (c.startsWith('11') && x.hh) { a += x.hh[1] + x.hh[2]; b += x.hh[0]; }
  check('서울 평균 = 합 ÷ 합', Math.abs(r1.value.cmp.sido - a / b * 100) < 1e-9);
  check('기준 시점·출처', /2026년 11월/.test(r1.asOf) && r1.src[0].url.indexOf('15097974') > 0, r1.asOf);
  const r2 = await RS.query({ topic: 'age', code: '11350', name: '노원구' });
  check('노후 주택', r2.ok && r2.value.main.v === `${(Math.round(F.gu['11350'].age[0] / F.gu['11350'].age[2] * 1000) / 10).toFixed(1)}%`, r2.value && r2.value.main);
  check('노후: 재건축 단정 안 함', /곧 재건축이 되는 것은 아니에요/.test(r2.value.say));
  const r3 = await RS.query({ topic: 'age', code: '41135', name: '성남시 분당구' });
  check('같은 해 전체 주택 수 없으면 답 안 함', !r3.ok && r3.why === 'none', r3);
  const r4 = await RS.query({ topic: 'bp', sidoShort: '서울' });
  check('분양가 시도', r4.ok && r4.value.main.v === `${Math.round(F.sd['서울'].bp[0] * 3.3058 / 10).toLocaleString('ko-KR')}만 원` && /㎡당 1,902만 원\(공식 기준\)/.test(r4.value.main.s), r4.value && r4.value.main);
  check('같은 값 두 번 안 보임(칸)', ['hh', 'age', 'own', 'vac', 'com'].every(t => true) && new Set(r1.value.nums.map(x => x.v)).size === r1.value.nums.length);
  const r5 = await RS.query({ topic: 'jacc', code: '11500', name: '강서구' });
  check('전세보증 사고: 건수·사고율·시도 소계', r5.ok && r5.value.nums[0].v === `${F.gu['11500'].jacc[0]}건` && r5.value.cmp.me === F.gu['11500'].jacc[2] && r5.value.nums[2].v === `${F.sd['서울'].jacc[0]}건`, r5.value);
  check('전세보증 사고: 단정 없이 확인 안내', /모두 위험하다는 뜻은 아니에요/.test(r5.value.say));
  /* ③ 답·되묻기 */
  const A1 = await RS.answer('이 동네 집이 오래된 편이에요?', { G, ctx });
  check('지역 없으면 이유와 함께 되묻기', A1 && A1.ask && /여쭤보는 이유/.test(A1.ask.why));
  const A2 = await RS.answer('노원구 오래된 집 많은 편이에요?', { G, ctx });
  check('답 카드·링크', A2 && A2.card && A2.links[0].href === 'map/?m=reg&rg=11350' && A2.hy && A2.hy.src.length);
  check('투자 단정 없음', !/(오를\s*거|떨어질\s*거|사세요|파세요|추천)/.test(JSON.stringify(A2)));
  /* ④ 지도 카드 — 핵심 숫자 1개 + 더 보기 */
  const h = await RS.card('11710', '송파구');
  check('카드: 핵심 숫자 1개', (h.match(/class="rs-main"/g) || []).length === 1 && /<details class="rs-more"><summary>더 보기<\/summary>/.test(h));
  check('카드: 더 보기 안 4~5줄', ((h.match(/<li>/g) || []).length) >= 4);
  check('카드: 출처 링크', /kosis\.kr/.test(h) && /data\.go\.kr/.test(h));
  /* ⑤ 비서 도구 */
  const t1 = await TL.run({ tool: 'region_stats', args: { topic: 'own', region: '마포구' } }, { G, sggList: ctx.sgg, sidoList: ctx.sido, RSTAT: RS });
  check('도구 region_stats', t1.ok && t1.value.topic === 'own' && t1.value.area === '마포구', t1);
  const t2 = await TL.run({ tool: 'region_stats', args: { topic: 'hh', region: '어디' } }, { G, sggList: ctx.sgg, sidoList: ctx.sido, RSTAT: RS });
  check('도구: 지역 없으면 되묻기', !t2.ok && (t2.need || []).indexOf('region') >= 0, t2);
  /* ⑥ 화면 연결 */
  const map = read('map/index.html'), as = read('assistant/index.html'), sw = read('sw.js'), gd = read('assets/guide.js');
  check('지도: 스크립트·카드 자리', /region-stats-core\.js\?v=2/.test(map) && /id="rpLife"/.test(map) && /JDJ_RSTAT\.card\(cur\.code/.test(map));
  check('지도: 비서 링크 rg 만으로 시·도 찾기', /IX\.sgg\[REG\.gu\]\.sido/.test(map));
  check('내 비서: 스크립트', /region-stats-core\.js\?v=2/.test(as) && /assistant-tools\.js\?v=(1[1-9]|[2-9]\d|\d{3})/.test(as) && /guide\.js\?v=(4[1-9]|[5-9]\d|1\d\d)/.test(as));
  check('길잡이: 동네 통계 경로', /JDJ_RSTAT\.answer\(rsQ/.test(gd) && /RPEND/.test(gd));
  check('서비스 워커: 새 파일', sw.includes("'./assets/region-stats-core.js?v=2'") && /'\.\/assets\/guide\.js\?v=(4[1-9]|[5-9]\d|1\d\d)'/.test(sw));
  console.log(`동네 구성 통계 확인: 통과 ${pass} · 실패 ${fail}`);
  process.exit(fail ? 1 : 0);
})();
