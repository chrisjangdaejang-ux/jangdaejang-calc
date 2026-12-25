/* 시·군·구 사실값(index.json sgg.r.pp·mk)을 AI 비서·통계 모음에(대표 12/25 08:12 '보유 통계 중 반영 안 된 것 모두 반영') — 실행: node tools/region-facts-test.js
   pp(인구)는 유료 단지 리포트에만, mk(매수자·근로소득)는 어디에도 안 쓰이던 것 → region_stats topic pop·buyer·inc.
   ① 값 = 원자료 그대로 ② 인구 줄 = 단지 리포트(danji-report-core) 문구와 같음 ③ 자료 없는 구는 숫자 없이 ④ 통계 모음 바로 보기 연결.
   고정 자료: tools/fixtures/region-facts-ix.json(2026-12-25 공개 index.json 에서 서울·대구 몇 구의 sgg.r.pp·mk 만) */
'use strict';
const fs = require('fs'), path = require('path');
const RF = require('../assets/region-facts.js'), TL = require('../assets/assistant-tools.js'), SC = require('../assets/stats-catalog.js'), DR = require('../assets/danji-report-core.js');
const IX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'region-facts-ix.json'), 'utf8'));
let ok = 0, bad = 0;
const check = (n, c, d) => { if (c) ok++; else { bad++; console.log('실패: ' + n, d !== undefined ? JSON.stringify(d).slice(0, 700) : ''); } };

(async () => {
  const codes = Object.keys(IX.sgg), withMk = codes.filter(c => IX.sgg[c].r && IX.sgg[c].r.mk && IX.sgg[c].r.mk.ob), withPp = codes.filter(c => IX.sgg[c].r && IX.sgg[c].r.pp);
  check('고정 자료: 매수자·인구 자료 있는 구', withMk.length >= 2 && withPp.length >= 2, { withMk, withPp });
  const run = (topic, code) => TL.run({ tool: 'region_stats', args: { topic, code } }, { ix: IX });
  for (const c of withMk) {
    const mk = IX.sgg[c].r.mk, r = await run('buyer', c);
    check(`buyer ${c}: 외지인·타 시·도·20~30대 비중 = 원자료`, r.ok && r.value.nums.some(x => x.v === `${mk.ob.v}%` && /다른 시·군·구/.test(x.k)) && (!mk.os || r.value.nums.some(x => x.v === `${mk.os.v}%` && /다른 시·도/.test(x.k))) && (!mk.y30 || r.value.nums.some(x => x.v === `${mk.y30.v}%` && /20~30대/.test(x.k))), r.value);
    check(`buyer ${c}: 기간 = 자료의 y0~ym(6개월)`, new RegExp(`${mk.ob.y0.slice(0, 4)}년 ${+mk.ob.y0.slice(4)}월~${mk.ob.ym.slice(0, 4)}년 ${+mk.ob.ym.slice(4)}월`).test(r.value.nums[0].k) && /까지 6개월/.test(r.asOf), [r.value.nums[0].k, r.asOf]);
    if (mk.inc) { const i = await run('inc', c); check(`inc ${c}: 근로자 1인당 평균 급여 = 원자료·귀속연도`, i.ok && i.value.nums[0].v === `${Math.round(mk.inc.v).toLocaleString('ko-KR')}만 원` && new RegExp(`${mk.inc.yr}년 귀속`).test(i.value.nums[0].k) && /한 사람 기준/.test(i.basis[0]), i.value); }
  }
  /* 인구 줄 = 단지 리포트 문구 */
  for (const c of withPp) {
    const r = await run('pop', c), L = RF.popLines(IX.sgg[c].r.pp);
    check(`pop ${c}: 줄 = popLines`, r.ok && JSON.stringify(r.value.rows) === JSON.stringify(L), r.value);
    const pp = IX.sgg[c].r.pp; check(`pop ${c}: 기준 = 자료 달 그대로(인구·순이동 따로)`, (!pp.a3049 || r.asOf.indexOf(`인구 ${pp.a3049.ym.slice(0, 4)}년 ${+pp.a3049.ym.slice(4)}월`) >= 0) && (!pp.nm || r.asOf.indexOf(`순이동 ${pp.nm.ym.slice(0, 4)}년 ${+pp.nm.ym.slice(4)}월까지`) >= 0), r.asOf);
    const D = fs.readFileSync(path.join(__dirname, '..', 'assets', 'danji-report-core.js'), 'utf8');
    if (c === withPp[0]) check('단지 리포트와 같은 문구 틀(30~40대 인구·65세 이상 비중·최근 1년 순이동(전입-전출)·그중 30~40대)', ['30~40대 인구', '65세 이상 비중', '최근 1년 순이동(전입-전출)', '그중 30~40대'].every(k => D.indexOf(`['${k}'`) >= 0) && L.every(x => D.indexOf(`['${x[0]}'`) >= 0));
  }
  void DR;
  const none = codes.find(c => !(IX.sgg[c].r && IX.sgg[c].r.mk));
  if (none) { const r = await run('buyer', none); check('자료 없는 구: 숫자 없이 없다고', !r.ok && r.why === 'nodata', r); }
  const r0 = await TL.run({ tool: 'region_stats', args: { topic: 'pop' } }, { ix: IX });
  check('지역 없으면 되묻기', !r0.ok && r0.why === 'need', r0);

  /* 통계 모음 */
  ['pop', 'buyer', 'inc'].forEach(id => { const it = SC.ITEMS.find(i => i.id === id), cl = SC.callOf(id, { code: withMk[0] }); check(`통계 모음 ${id}: 바로 보기 → region_stats`, it && it.v === id && cl && cl.tool === 'region_stats' && cl.args.topic === id && SC.usable(it, TL.TOOLS)); });
  const LG = require('../assets/llm-gateway.js'), d = LG.toolDefs(TL).find(x => x.name === 'region_stats');
  check('region_stats 설명 600자 안·새 주제', d.description.length <= 600 && /pop 30~40대/.test(d.description) && /buyer/.test(d.description) && /inc 근로자/.test(d.description), d.description.length);
  const AH = fs.readFileSync(path.join(__dirname, '..', 'assistant', 'index.html'), 'utf8'), SH = fs.readFileSync(path.join(__dirname, '..', 'assets', 'stats-hub.js'), 'utf8');
  check('비서 화면·통계 모음이 region-facts.js 를 실음', /assets\/region-facts\.js\?v=\d+/.test(AH) && /'region-facts\.js\?v=\d+'/.test(SH));
  console.log(`region-facts(인구·매수자·근로소득): ${ok} 통과 · ${bad} 실패`);
  if (bad) process.exitCode = 1;
})();
