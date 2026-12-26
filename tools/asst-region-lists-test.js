/* 내 비서 실제 AI — 지역 이름만 있는 질문 바로 답하기(12/16 실제 AI 시험 tools/ai-live/sets/coverage-v1.json — 일반 AI 는 바로 답함) 회귀
   실행: node tools/asst-region-lists-test.js — 바깥 호출 없음(고정 자료), 비용 0원
   ① future_plans region: '강남구 주변 개발 호재 뭐 있어요' → 지역 안 철도 새 역·개발사업·정비사업 목록(place 에 구 이름만 넣어도 같은 목록)
   ② supply_info 시·도·구가 여럿인 시: '서울 신축 아파트 짓는 곳 어디 많아?' → 구별 입주 예정·신축 현장 많은 순
   ③ public_stats: bp(평균 분양가)·jacc(전세보증 사고)는 동네 통계로 넘김 · 시·도 전세보증 사고 · 받아 둔 자료에 없는 hai·cofix 는 숫자 없이 공식 원문
   ④ LH 임대 공고: presale_notice 는 nomatch + supply_info 안내 · 도구 설명(600자) · 서버 규칙 51
   자료: tools/fixtures/region-lists/(jangdaejang-data 2026-12-16 공개 자료 일부: 색인·단지 위치·신축 현장·입주 예정) + tools/fixtures/ai-data/(개발사업·공급·LH·요인) + data/plans/future-plans.json + tools/fixtures/region-more.json */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const J = p => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { return null; } };
const FXR = p => J(path.join(__dirname, 'fixtures', 'region-lists', p + '.json')) || J(path.join(__dirname, 'fixtures', 'ai-data', p + '.json'));
const TL = require('../assets/assistant-tools.js'), X = require('../assets/asst-data-tools.js'), LG = require('../assets/llm-gateway.js'), HYB = require('../assets/assistant-hybrid.js');
const RS = require('../assets/region-stats-core.js'), G = require('../assets/guide-core.js'), RUN = require('./assistant-eval/run.js');
let ok = 0, bad = 0;
const check = (n, c, d) => { if (c) ok++; else { bad++; console.log('  실패: ' + n, d !== undefined ? JSON.stringify(d).slice(0, 500) : ''); } };
const PLANS = J(path.join(ROOT, 'data/plans/future-plans.json')), MORE = J(path.join(__dirname, 'fixtures', 'region-more.json')), CTX = J(path.join(__dirname, 'guide-eval', 'ctx.json'));
RS.setFetch(async () => MORE);
const mkE = over => Object.assign({ ix: FXR('index'), today: '2026-12-16',
  loadSido: async () => [],
  loadAux: async p => { if (!X.AUX_RE.test(p)) throw new Error('허용 목록 밖 ' + p); return FXR(p); },
  loadNR: async (f, c) => FXR(f + '/' + c),
  future: { D: PLANS, SP: null, xyOf: async () => null },
  G, sggList: CTX.sgg, sidoList: CTX.sido, RSTAT: RS, wide: async () => ({ v: 1, cci: {}, land: {}, kicox: {}, src: {} }) }, over || {});
const call = (tool, args, E) => TL.run({ id: 't', tool, args }, E || mkE());
const shape = r => r && r.ok === true && r.value && typeof r.value.head === 'string' && r.value.head && Array.isArray(r.basis) && typeof r.asOf === 'string' && Array.isArray(r.src) && Array.isArray(r.links);
const nums = s => (String(s).match(/\d[\d,.]*/g) || []).map(x => x.replace(/,/g, ''));

(async () => {
  /* ① 등록·설명·서버 규칙 */
  const defs = LG.toolDefs(TL), gs = read('tools/agent-backend.gs'), m = /const LLM_TOOL_NAMES = (\[[^\]]+\])/.exec(gs);
  check('등록: future_plans 에 region 인자(선택)', TL.TOOLS.future_plans.args.region && TL.TOOLS.future_plans.args.region.type === 'str' && !TL.TOOLS.future_plans.args.region.req);
  check('등록: public_stats 주제에 bp·jacc', ['bp', 'jacc'].every(k => TL.TOOLS.public_stats.args.topic.opts.indexOf(k) >= 0));
  check('등록: 도구 수(40 — 12/23 cy_notices·cy_nearby +2 · 12/24 도구 층 v2 +23 = 66 · 12/25 지번 찾기 lot_lookup +1 = 67 · 집 짓기 비용 build_cost +1 = 68) · 서버 허용 목록 = 화면 목록', TL.NAMES.length === 70 && m && JSON.stringify(eval(m[1]).sort()) === JSON.stringify(TL.NAMES.slice().sort()), TL.NAMES.length);
  const dOf = n => (defs.find(x => x.name === n) || {}).description || '';
  check('설명 600자 안(future_plans·supply_info·public_stats·presale_notice)', ['future_plans', 'supply_info', 'public_stats', 'presale_notice'].every(n => dOf(n).length > 0 && dOf(n).length <= 600), ['future_plans', 'supply_info', 'public_stats', 'presale_notice'].map(n => dOf(n).length));
  check('설명: future_plans 는 구·시 이름만이면 region', /되묻지 말고 region 에 그 이름/.test(dOf('future_plans')));
  check('설명: supply_info 가 LH 임대(행복주택·국민임대·매입임대) 공고 · 시·도면 구별 많은 순', /LH 임대 공고는 presale_notice 말고 이것/.test(dOf('supply_info')) && /행복주택/.test(dOf('supply_info')) && /구별 많은 순/.test(dOf('supply_info')));
  check('설명: presale_notice 는 LH 임대를 supply_info 로', /LH 임대[^.]*supply_info/.test(dOf('presale_notice')), dOf('presale_notice'));
  check('설명: public_stats 에 bp 평균 분양가·jacc 전세보증 사고', /bp 시·도 평균 분양가/.test(dOf('public_stats')) && /jacc 전세보증 사고/.test(dOf('public_stats')));
  check('서버 규칙 51: future_plans region · supply_info 시·도 · region_stats bp·jacc · LH 는 presale_notice 아님', /'51\. 지역 이름만 있는 질문도[^\n]*future_plans 에 region[^\n]*supply_info 에 region\(시·도\)[^\n]*region_stats\(bp·jacc[^\n]*presale_notice 가 아니라 supply_info/.test(gs));
  check('서버: 규칙 문장 안 작은따옴표 없음(규칙 51)', (() => { const l = gs.split('\n').find(x => /^  '51\./.test(x)) || ''; const body = l.slice(3, l.lastIndexOf("',")); return body && body.indexOf("'") < 0; })());
  const html = read('assistant/index.html'), sw = read('sw.js');
  const vOf = (s, f, q) => +((new RegExp(f.replace(/[.\-]/g, '\\$&') + '\\?v=(\\d+)' + q).exec(s) || [, 0])[1]);   // 뒤 PR 이 올려도 통과(이상)
  check('화면: 바뀐 스크립트 버전(asst-rule-tools 12 · asst-data-tools 5 · assistant-tools 34 이상)', vOf(html, 'asst-rule-tools.js', '"') >= 12 && vOf(html, 'asst-data-tools.js', '"') >= 5 && vOf(html, 'assistant-tools.js', '"') >= 34);
  check('sw.js: 같은 버전 캐시 목록', vOf(sw, './assets/asst-rule-tools.js', "'") === vOf(html, 'asst-rule-tools.js', '"') && vOf(sw, './assets/asst-data-tools.js', "'") === vOf(html, 'asst-data-tools.js', '"') && +/const V = 'jdj-v(\d+)'/.exec(sw)[1] >= 688);
  check('guide.js: 규칙 도구를 같은 버전으로 불러옴', vOf(read('assets/guide.js'), 'asst-rule-tools.js', "'") === vOf(html, 'asst-rule-tools.js', '"'));

  /* ② future_plans region */
  let r = await call('future_plans', { region: '강남구' });
  check('개발 호재(강남구): 결과 모양 {ok, value.head, basis, asOf, src, links}', shape(r), r);
  check('개발 호재(강남구): 철도 새 역 — GTX-A 삼성역 · 위례신사선', r.ok && r.value.rail.some(x => x.name === 'GTX-A' && x.stations.indexOf('삼성역') >= 0) && r.value.rail.some(x => x.name === '위례신사선'), r.value && r.value.rail);
  check('개발 호재(강남구): 개발사업 GBC·영동대로(구 코드 자료) · 계획 자료와 겹치는 사업은 한 번만', r.value.projects.some(p => /GBC/.test(p.name)) && r.value.projects.some(p => /영동대로/.test(p.name)) && !r.value.areas.some(x => /GBC|영동대로/.test(x.name)), [r.value.projects.map(p => p.name), r.value.areas.map(x => x.name)]);
  check('개발 호재(강남구): 다른 구 사업(잠실 MICE — 송파구)은 빠짐', !r.value.projects.some(p => /잠실/.test(p.name)));
  check('개발 호재(강남구): 정비사업은 개수와 앞선 곳만(자세히는 재개발 구역 지도)', r.value.zoneCount >= 1 && r.value.zones.length <= 5 && r.value.links.some(l => l.href === 'villa/zone/'), r.value.zones);
  const gtx = PLANS.lines.find(L => L.name === 'GTX-A'), wr = PLANS.lines.find(L => L.name === '위례신사선');
  check('개발 호재: 목표 시기는 자료 그대로(due 있을 때만) — 지어내지 않음', r.value.rail.find(x => x.name === 'GTX-A').due === gtx.due.say && r.value.rail.find(x => x.name === '위례신사선').due === null && r.value.rail.find(x => x.name === '위례신사선').noDue === wr.dueNote, r.value.rail);
  check('개발 호재: 출처(공식 원문)·확인일·주의(목표일 뿐·경계 근처)', r.src.length >= 2 && r.src.every(s => /^https?:\/\//.test(s.url)) && new RegExp(PLANS.checked).test(r.asOf) && r.assume.some(a => /목표일 뿐/.test(a)) && r.assume.some(a => /경계/.test(a)), [r.src, r.asOf]);
  check('개발 호재: 결과에 오른다·내린다 예측 문구 없음', !/오를 거|오릅니다|상승할 것|떨어질 것/.test(JSON.stringify(r)));
  check('개발 호재: 결과 크기 6,000자 안', JSON.stringify(r).length < 6000, JSON.stringify(r).length);
  const r2 = await call('future_plans', { place: '강남구' });
  check('개발 호재: place 에 구 이름만 넣어도(notfound 대신) 같은 지역 목록', r2.ok && r2.value.region === '강남구' && r2.value.head === r.value.head, r2);
  r = await call('future_plans', { region: '송파구' });
  check('개발 호재(송파구): 위례선·잠실 MICE', r.ok && r.value.rail.some(x => /위례선/.test(x.name)) && r.value.projects.some(p => /잠실/.test(p.name)), r.value && r.value.head);
  r = await call('future_plans', { region: '서울' });
  check('개발 호재(서울 전체): 여러 구 — 역 이름 옆에 구 이름 · 역 이름 겹침(서울역역) 없음', r.ok && r.value.codes === 25 && r.value.rail.length >= 3 && r.value.rail.every(x => x.stations.every(s => /역\([가-힣]+구\)$/.test(s) && !/역역/.test(s))), r.value && r.value.rail);
  r = await call('future_plans', { region: '어디' });
  check('개발 호재: 모르는 지역은 지어내지 않고 되물음(need region)', !r.ok && r.why === 'need' && r.need[0] === 'region', r);
  r = await call('future_plans', { place: '삼성역' });
  check('기존 경로 그대로: 역 이름(삼성역) → 반경 안 계획', r.ok && r.value.target === '삼성역' && r.value.plans.length >= 1, r);
  r = await call('future_plans', { region: '강남구' }, mkE({ future: null }));
  check('계획 자료를 못 불러오면 nodata', !r.ok && r.why === 'nodata');
  const g1 = HYB.groundArgs('future_plans', { region: '강남구' }, ['강남구 주변 개발 호재 뭐 있어요'], [], { today: '2026-12-16' });
  check('근거 확인(groundArgs): 사용자가 말한 구 이름 region 은 통과', g1 && !(g1.miss || []).length && g1.args && g1.args.region === '강남구', g1);

  /* ③ supply_info 시·도·여러 구 */
  r = await call('supply_info', { region: '서울' });
  const RI = FXR('rent/index'), NB = FXR('newbuild'), sumSeoul = Object.keys(RI.sgg).filter(c => c.startsWith('11')).reduce((t, c) => t + ((RI.sgg[c].sup || {}).n || 0), 0);
  check('신축·입주(서울): 결과 모양', shape(r), r);
  check('신축·입주(서울): 입주 예정 합계 = 구별 청약홈 공고 합(더하기만)', r.value.move.total === sumSeoul && r.value.scope === '시·도', [r.value.move.total, sumSeoul]);
  const mv = r.value.move.rank.map(x => +nums(x)[0]);
  check('신축·입주(서울): 입주 예정 구별 많은 순(1위 노원구)', mv.length >= 3 && mv.every((v, i) => !i || mv[i - 1] >= v) && /^노원구 /.test(r.value.move.rank[0]), r.value.move.rank);
  const byU = {}; NB.rows.filter(x => x.g.startsWith('11')).forEach(x => { byU[x.g] = (byU[x.g] || 0) + (+x.u || 0); });
  const top = Object.keys(byU).sort((a, b) => byU[b] - byU[a])[0];
  check('신축·입주(서울): 신축 현장 세대 많은 구 1위 = 자료 합계 1위', r.value.newbuild.rank[0].indexOf(FXR('index').sgg[top].name + ' ') === 0 && nums(r.value.newbuild.rank[0])[1] === String(byU[top]), [r.value.newbuild.rank[0], top, byU[top]]);
  check('신축·입주(서울): 공동주택(아파트 등) 따로 순위 · 큰 현장에서 상가 뺌 · 분양가 모름 안내', r.value.newbuild.aptRank.length >= 1 && !r.value.newbuild.big.some(x => / 상가 /.test(x)) && /분양가는 이 자료로 알 수 없어요/.test(r.value.newbuild.note));
  check('신축·입주(서울): 서울 LH 공고(접수 마감 전)만', r.value.lh.every(x => /^서울/.test(x.where) && x.apply.split('~')[1] >= '2026.12.16'), r.value.lh);
  check('신축·입주(서울): 첫 문장(head)에 1위 구', /입주 예정 [\d,]+세대\(1위 노원구 [\d,]+세대\)/.test(r.value.head) && /신축 현장 \d+곳\(1위 /.test(r.value.head), r.value.head);
  r = await call('supply_info', { region: '수원시' });
  check('신축·입주(수원시): 시 안 구 4곳을 묶어 구별 순위', r.ok && r.value.scope === '시' && r.value.move.gu >= 1 && r.value.move.rank.every(x => /^수원시 /.test(x)) && r.value.newbuild.rank.every(x => /^수원시 /.test(x)), r.value);
  r = await call('supply_info', { region: '강남구' });
  check('기존 경로 그대로: 구 하나(강남구)는 그 구 입주 예정·신축 현장', r.ok && r.value.code === '11680' && r.value.move && r.value.move.total === 87 && !r.value.scope, r.value && r.value.move);
  check('지역 찾기: 강남구가 남구(부산·대구)와 섞이지 않음 · 강서구는 서울 먼저', (X.regionOf({ region: '강남구' }, {}, FXR('index')) || {}).code === '11680' && (X.regionOf({ region: '강서구' }, {}, Object.assign({}, FXR('index'), { sgg: Object.assign({ 26440: { sido: '부산광역시', name: '강서구' } }, FXR('index').sgg) })) || {}).code === '11500');

  /* ④ public_stats 인자·지역 */
  r = await call('public_stats', { topic: 'bp', region: '서울' });
  check('분양가(서울 평당): 인자 오류 대신 시·도 평균 분양가 · 3.3㎡당 값', shape(r) && r.value.topic === 'bp' && /서울 3\.3㎡당 평균 분양가\(\d{4}년 \d+월\) [\d,]+만 원/.test(r.value.head) && /㎡당 [\d,]+만 원\(공식 기준\)/.test(r.value.head) && /주택도시보증공사/.test(r.src[0].t), r);
  check('분양가: 숫자는 공표 값 그대로(㎡당 천원 → 3.3㎡당 만 원, 공식 ㎡당은 괄호)', r.value.nums[0].v === `${Math.round(MORE.sd['서울'].bp[0] * 3.3058 / 10).toLocaleString('ko-KR')}만 원` && r.value.nums[0].s === `㎡당 ${Math.round(MORE.sd['서울'].bp[0] / 10).toLocaleString('ko-KR')}만 원(공식 기준)`, r.value.nums[0]);
  check('인자 확인: public_stats {topic:bp, region:서울} 통과', TL.checkCall({ tool: 'public_stats', args: { topic: 'bp', region: '서울' } }).ok);
  r = await call('public_stats', { topic: 'jacc', region: '강서구' });
  check('전세사고(강서구): 구별 사고 건수·사고율 그대로', r.ok && r.value.area === '강서구' && r.value.nums[0].v === `${MORE.gu['11500'].jacc[0]}건` && /강서구 전세보증 사고 44건/.test(r.value.head), r);
  r = await call('public_stats', { topic: 'jacc', region: '서울' });
  const rs = await call('region_stats', { topic: 'jacc', region: '서울' });
  check('전세사고(서울 전체): 시·도 합계(공표 자료 sd) · region_stats 도 같은 값', r.ok && r.value.nums[0].v === `${MORE.sd['서울'].jacc[0]}건` && rs.ok && rs.value.head === r.value.head, [r, rs]);
  r = await call('public_stats', { topic: 'hai', region: '서울' });
  check('주택구입부담지수: 받아 둔 자료에 없으면 숫자 없이 이유·공식 원문(hai nodata 를 설명 없이 끝내지 않음)', !r.ok && r.why === 'nodata' && /아직 없어/.test(r.value.note) && /^https:\/\//.test(r.src[0].url) && nums(r.value.note).length === 0 && r.value.alt === 'afford', r);
  r = await call('public_stats', { topic: 'cofix' });
  check('COFIX 자료 없음도 같은 방식', !r.ok && r.why === 'nodata' && /COFIX/.test(r.value.head) && r.value.alt === 'news_rates', r);
  /* 자료가 있을 때 기존대로 값을 주는 경로는 tools/parcel-stats-109-test.js 가 확인(wide.json 을 한 번만 불러 두는 구조라 같은 프로세스에서 다시 못 바꿈) */

  /* ⑤ LH 임대 공고 라우팅 */
  const RE = Object.assign(RUN.envOf(), { rules: RUN.rulesOf() });
  for (const q of ['LH 임대 공고 있어?', '행복주택 공고 언제 나와요', '국민임대 모집 공고 알려줘']) {
    r = await TL.run({ tool: 'presale_notice', args: { q } }, RE);
    check(`LH 임대(${q}): presale_notice 는 nomatch + supply_info 안내`, !r.ok && r.why === 'nomatch' && /supply_info/.test(r.hint || ''), r);
  }
  for (const q of ['서울 분양가 요즘 평당 얼마예요', '강남구 주변 개발 호재 뭐 있어요']) {
    r = await TL.run({ tool: 'presale_notice', args: { q } }, RE);
    check(`청약 공고 질문 아님(${q}): 청약 목록을 먼저 붙이지 않음(nomatch)`, !r.ok && r.why === 'nomatch', r);
  }
  r = await TL.run({ tool: 'presale_notice', args: { q: '이번 주 청약 일정 알려줘' } }, RE);
  check('청약 일정 목록은 그대로', r.ok && /청약/.test(r.value.head), r);
  r = await call('supply_info', { region: '전국' });
  check('LH 공고(전국): supply_info 가 접수 중 공고 목록', r.ok && r.value.lh.length >= 1, r.value);

  console.log(`asst-region-lists(지역 목록 — 개발 호재·공급 순위·공식 통계 인자·LH 라우팅): ${ok} 통과 · ${bad} 실패`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.log('오류', e && e.stack); process.exit(1); });
