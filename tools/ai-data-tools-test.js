/* AI 비서 '모든 자료 연결'(대표 2026-12-15 11:01 '집예보가 가지고 있는 모든 자료를 AI가 사용할 수 있게 해' · 11:13 '묻지 않은 것도 먼저') 회귀
   실행: node tools/ai-data-tools-test.js
   ① 등록: 도구 목록·설명 600자·서버 허용(LLM_TOOL_NAMES)·규칙 46·서버 버전 v145 그대로·화면(assistant/index.html) 스크립트·loadAux 허용 목록·sw.js 캐시
   ② future_value: 단지 근거(내 집 시세 화면 문장)·집값 요인 과거 성적·적중 기록·예측 공개 전 '검증 중'·약한 과거 숫자 빼기·공개 점수 있을 때·자료 없는 단지
   ③ supply_info: 청약홈 입주 예정·신축 현장·접수 중 LH 공고만·단지 주변 공급지구·검증 보류면 숫자 없이·보류 풀리면 사례 10 이상만·자료 없음·지역 되묻기
   ④ danji_facility: K-apt 시설·없는 단지 정직한 답
   ⑤ future_plans 덧붙임: 단지 주변 개발사업(발표 뒤 실거래 변화·과거 사례 문장)·철도 효과 검증 보류 문구·계획 자료와 겹치는 사업은 빼기·계획 자료에 없으면 개발사업으로 답
   자료: tools/fixtures/ai-data/ — jangdaejang-data 2026-12-15 공개 자료 일부(강남·송파·제주 단지, 요인·적중 기록·공급·개발사업·LH·K-apt) · data/plans/future-plans.json · assets/xy/11.json */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const FX = p => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'ai-data', p), 'utf8'));
const TL = require('../assets/assistant-tools.js'), X = require('../assets/asst-data-tools.js'), LG = require('../assets/llm-gateway.js');
let ok = 0, bad = 0;
const check = (n, c, d) => { if (c) ok++; else { bad++; console.log('실패: ' + n, d !== undefined ? JSON.stringify(d).slice(0, 500) : ''); } };
const XY = JSON.parse(read('assets/xy/11.json')), PLANS = JSON.parse(read('data/plans/future-plans.json'));
const clone = o => JSON.parse(JSON.stringify(o));
const mkE = over => Object.assign({ ix: FX('index.json'), today: '2026-12-15',
  loadSido: async s => { try { return FX(s + '.json').units; } catch (e) { return []; } },
  loadAux: async p => { if (!X.AUX_RE.test(p)) throw new Error('허용 목록 밖 ' + p); try { return FX(p + '.json'); } catch (e) { return null; } },
  loadNR: async (f, c) => { try { return FX(f + '/' + c + '.json'); } catch (e) { return null; } },
  future: { D: PLANS, SP: null, xyOf: async d => { const r = XY.rows[`${d.code}|${d.dong}|${d.jibun || ''}`]; return r ? [r[0], r[1]] : null; } } }, over || {});
const call = (tool, args, E) => TL.run({ id: 't', tool, args }, E || mkE());
const EM = { code: '11680', dong: '대치동', apt: '은마', jibun: '316' }, JEJU = { code: '50110', dong: '노형동', apt: '부영2차', jibun: '754-4' };
const txt = r => JSON.stringify(r);
const NEW = ['future_value', 'supply_info', 'danji_facility'];

(async () => {
  /* ① 등록 */
  const defs = LG.toolDefs(TL), gs = read('tools/agent-backend.gs'), m = /const LLM_TOOL_NAMES = (\[[^\]]+\])/.exec(gs);
  check('등록: 새 도구 3개가 화면 도구 목록에', NEW.every(n => TL.NAMES.indexOf(n) >= 0), TL.NAMES);
  check('등록: 설명 600자 안(서버 자름 기준)', NEW.concat(['future_plans']).every(n => { const d = defs.find(x => x.name === n); return d && d.description.length <= 600; }), defs.filter(d => NEW.indexOf(d.name) >= 0).map(d => d.description.length));
  check('등록: 필수 인자(future_value·danji_facility 는 danji)', TL.TOOLS.future_value.args.danji.req && TL.TOOLS.danji_facility.args.danji.req && !TL.TOOLS.supply_info.args.region.req);
  check('등록: 서버 허용 목록 = 화면 목록', m && JSON.stringify(eval(m[1]).sort()) === JSON.stringify(TL.NAMES.slice().sort()));
  check('등록: 서버 버전 v146(메인 세션 조정)', /const SERVER_VERSION = 'v(?:1(?:4[6-9]|[5-9]\d)|[2-9]\d\d)';/.test(gs));
  check('서버 규칙 46: 네 도구·검증 중·과거 평균·historyNote·추가 호출 1~2개(켜짐 글 + 공통 글 — 꺼짐 글은 tools/fv-server-gate-test.js)', /'46\. [^']*future_value[^']*' : '46\. [^']*2차 출시 때 열려요[^']*'\) \+ '[^']*future_plans[^']*supply_info[^']*danji_facility[^']*검증 중[^']*과거 평균[^']*historyNote[^']*추가 호출 1~2개/.test(gs));
  check('서버 v146 머리말에 이번 변경 한 줄', /\* v146 변경 요약 한 줄[^\n]*모든 자료 연결[^\n]*future_value/.test(gs));
  const html = read('assistant/index.html'), sw = read('sw.js');
  check('화면: 새 스크립트(요인·적중 기록·자료 도구)가 assistant-tools 앞에', /factors-core\.js\?v=1[\s\S]*trackrec-core\.js\?v=2[\s\S]*asst-data-tools\.js\?v=\d+[\s\S]*assistant-tools\.js\?v=\d+/.test(html));
  check('화면: loadAux 가 허용 목록(AUX_RE)을 씀', /loadAux: function \(p\) \{ var k = 'ax' \+ p, RE = \(window\.JDJ_ADATA && window\.JDJ_ADATA\.AUX_RE\)/.test(html));
  check('sw.js: 새 파일 캐시 목록·캐시 버전 올림', /'\.\/assets\/asst-data-tools\.js\?v=\d+'/.test(sw) && /const V = 'jdj-v(\d+)'/.test(sw) && +/const V = 'jdj-v(\d+)'/.exec(sw)[1] >= 673);
  check('허용 목록: 공개 자료만(요인·적중·공급·개발·신축·LH·K-apt·기존 역·위치)', ['factors', 'trackrecord', 'evidence', 'supply', 'rail', 'devproj', 'newbuild', 'lh/notices', 'fac/s00', 'poi/s08', 's00_xy'].every(p => X.AUX_RE.test(p)) && !['../x', 'model', 'price/1168', 'price/11680/../x', 'fac/../x', 'lh/x'].some(p => X.AUX_RE.test(p)));
  check('인자 검사: danji 모양이 틀리면 거부', !TL.checkCall({ tool: 'future_value', args: { danji: { code: '1168', dong: '대치동', apt: '은마' } } }).ok && !TL.checkCall({ tool: 'danji_facility', args: {} }).ok);

  /* ② future_value */
  let r = await call('future_value', { danji: EM });
  check('미래가치: 은마 근거 결과', r.ok && r.value.danji === '은마' && r.value.gu === '강남구', r);
  check('미래가치: 단지별 예측 공개 전 → fv 없음·"검증 중" 문구(오른다 단정 없음)', r.value.forecast.fv === null && /공개 전/.test(r.value.forecast.say) && !/오를 거|오릅니다|상승할 것/.test(txt(r)), r.value.forecast);
  check('미래가치: 단지 근거 = 내 집 시세 화면 문장(재건축 사업시행인가·준공 연도·대장 단지·역세권)', ['사업시행인가', '1979년 준공', '대장 단지', '역세권'].every(w => r.value.reasons.some(x => x.t.indexOf(w) >= 0)), r.value.reasons);
  check('미래가치: 조심할 점 표시(하락기 더 내림)', r.value.reasons.some(x => x.caution && /하락기/.test(x.t)));
  check('미래가치: 점수에 넣지 않은 약한 과거 숫자 문장은 뺌', !r.value.reasons.some(x => /과거/.test(x.t) && /%p/.test(x.t) && /뚜렷하지|넣지 않았|참고 정보/.test(x.t)), r.value.reasons);
  const h1 = r.value.factors.find(f => f.id === 'h1000');
  check('미래가치: 해당 집값 요인(대단지) 과거 성적 문장 — 판정·기간·시기 수', h1 && h1.name === '대단지(1,000세대 이상)' && h1.lines.length === 3 && /^일관된 차이가 없었어요 — 1년 뒤 같은 구 평균보다 \+0\.4%p · 시기 13번 중 11번/.test(h1.lines[0]), h1);
  check('미래가치: 적중 기록(서울·2년·1년) — /track/ 화면과 같은 제목', r.value.track.length === 2 && r.value.track[0].scope === '서울' && r.value.track[0].h === '2년' && /^점수 상위 20% 아파트, 2년 뒤 같은 구 평균보다 더 오른 비율 60\.5%$/.test(r.value.track[0].title), r.value.track);
  check('미래가치: 주의 문구(요인 평균·적중 기록 다시 계산) · 기준일·출처·링크', r.assume.some(a => /꼭 그렇게 된다는 뜻은 아니/.test(a)) && r.assume.some(a => /당시 실제로 발표한 예측이 아니/.test(a)) && /2026년 11월 실거래/.test(r.asOf) && /2026년 10월/.test(r.asOf) && r.src.length >= 2 && r.value.links.some(l => /^mine\/\?/.test(l.href)) && r.value.links.some(l => l.href === 'track/'), [r.assume, r.asOf]);
  check('미래가치: 결과 크기(언어모델에 보낼 만큼) 6,000자 안', txt(r).length < 6000, txt(r).length);
  r = await call('future_value', { danji: JEJU });
  check('미래가치: 제주(적중 기록 범위 없음) → 전국 + 반대로 나온 결과를 숨기지 않음', r.ok && r.value.track[0].scope === '전국' && /반대로 나왔어요/.test(r.value.track[0].note) && r.value.factors.length === 0, r.value.track);
  r = await call('future_value', { danji: { code: '11680', dong: '대치동', apt: '없는단지', jibun: '1' } });
  check('미래가치: 자료에 없는 단지 → 정직하게 없음(근거 문장 지어내지 않음)', !r.ok && r.why === 'nodata' && /자료\(서울특별시 단지 파일\)에 없어요/.test(r.value.note) && !r.value.reasons, r);
  const s00 = FX('s00.json'), pub = clone(s00); pub.units.find(u => u[2] === '은마' && u[3] === '84㎡대')[9].fv = 72;
  r = await call('future_value', { danji: EM, area: 84 }, mkE({ loadSido: async () => pub.units }));
  check('미래가치: 공개 점수(fv)가 있을 때만 점수와 화면 주의 문구', r.ok && r.value.band === '84㎡대' && r.value.forecast.fv === 72 && /시장 전체가 내리면 점수가 높은 단지도 내릴 수 있어요/.test(r.value.forecast.say) && r.assume.some(a => /시장 전체가 내리면/.test(a)), r.value.forecast);
  r = await call('future_value', { danji: EM }, mkE({ ix: null }));
  check('미래가치: 색인 못 불러오면 nodata', !r.ok && r.why === 'nodata');

  /* ③ supply_info */
  r = await call('supply_info', { region: '강남구' });
  check('공급: 강남구 청약홈 입주 예정 87세대(역삼센트럴자이 2028년 8월)', r.ok && r.value.move.total === 87 && /2028년 8월 역삼센트럴자이 87세대/.test(r.value.move.rows[0]) && /조합원 몫/.test(r.value.move.note), r.value.move);
  check('공급: 신축 현장(인허가) 단계별 곳·세대 · 분양가 모름 안내', r.value.newbuild.n === 134 && r.value.newbuild.by.some(x => /^공사 중 66곳·369세대$/.test(x)) && /분양가는 이 자료로 알 수 없어요/.test(r.value.newbuild.note), r.value.newbuild);
  check('공급: LH 공고는 접수 마감 전만(11/30 마감 공고 빠짐)·원문 링크', r.value.lh.length >= 1 && r.value.lh.every(x => x.apply.split('~')[1] >= '2026.12.15') && !r.value.lh.some(x => /영구임대|강동천호/.test(x.t)) && /^https:\/\/apply\.lh\.or\.kr\//.test(r.value.lh[0].url), r.value.lh);
  check('공급: 공급 효과가 검증 보류면 숫자 대신 보류 이유', r.value.history.length === 0 && /검증 보류 중이라 숫자로 말하지 않아요/.test(r.value.historyNote), r.value);
  check('공급: 출처·기준일', r.src.some(s => /청약홈/.test(s.t)) && r.src.some(s => /LH/.test(s.t)) && /입주 예정 2026년 11월/.test(r.asOf), r.asOf);
  r = await call('supply_info', { danji: EM });
  check('공급(단지): 주변 대규모 공급지구(서리풀)·1km 안 신축 현장', r.ok && r.value.zones.some(z => /서리풀/.test(z) && /같은 생활권/.test(z)) && r.value.newbuild.near && r.value.newbuild.near.length >= 1 && r.value.newbuild.near.every(x => /약 [01]\.\dkm/.test(x)), [r.value.zones, r.value.newbuild.near]);
  const fUn = FX('factors.json'); fUn.factors.forEach(f => { if (/^(spa|sps|spm|rp|rs|ro|ro2)$/.test(f.id)) f.h = { 1: { v: 'none' }, 2: { v: 'none' }, 3: { v: 'none' } }; });
  const Eun = mkE({ loadAux: async p => p === 'factors' ? fUn : (async () => { try { return FX(p + '.json'); } catch (e) { return null; } })() });
  r = await call('supply_info', { region: '제주시' }, Eun);
  check('공급: 보류가 풀리면 사례 10곳 이상 단계만 숫자(발표 27곳, 첫 분양 9곳은 뺌)', r.ok && r.value.history.length === 1 && /27곳: 발표 뒤 1년 반/.test(r.value.history[0]) && !/9곳/.test(r.value.history.join('')) && r.assume.some(a => /과거 사례 평균/.test(a)), r.value.history);
  check('공급: 제주시 입주 예정 2,508세대 9곳', r.value.move.total === 2508 && r.value.move.n === 9, r.value.move);
  r = await call('supply_info', { region: '송파구' }, mkE({ loadAux: async p => p === 'lh/notices' ? null : (async () => { try { return FX(p + '.json'); } catch (e) { return null; } })() }));
  check('공급: 자료가 모두 없으면 정직하게 없음', !r.ok && r.why === 'nodata' && /자료에 없어요/.test(r.value.note), r);
  r = await call('supply_info', { region: '아틀란티스' });
  check('공급: 모르는 지역 → 지역 되묻기', !r.ok && r.why === 'need' && r.need[0] === 'region' && r.ask && r.ask.why, r);
  r = await call('supply_info', {});
  check('공급: 지역·단지 없으면 되묻기', !r.ok && r.why === 'need');

  /* ④ danji_facility */
  r = await call('danji_facility', { danji: EM });
  check('단지 시설: 은마 주차 3,021대·세대당 0.68대·승강기 42대·주민 시설', r.ok && r.value.rows.some(x => x[0] === '주차' && /3,021대/.test(x[1]) && /세대당 0\.68대/.test(x[1])) && r.value.rows.some(x => x[0] === '승강기' && x[1] === '42대') && r.value.rows.some(x => x[0] === '주민 시설'), r.value.rows);
  check('단지 시설: 관리사무소 등록 정보 안내·K-apt 출처·조회일', r.assume.some(a => /관리사무소가 등록한 정보/.test(a)) && /k-apt/.test(r.src[0].url) && /2026-11-21/.test(r.asOf));
  check('단지 시설: 없는 칸(전기차 충전기 0)은 줄을 만들지 않음', !r.value.rows.some(x => x[0] === '전기차 충전기'));
  r = await call('danji_facility', { danji: { code: '11680', dong: '대치동', apt: '래미안대치팰리스', jibun: '1027' } });
  check('단지 시설: K-apt 자료 없는 단지 → 정직하게 없음', !r.ok && r.why === 'nodata' && /K-apt\)에 등록된 시설 정보가 집예보 자료에 없어요/.test(r.value.note));
  r = await call('danji_facility', { danji: { code: '99999', dong: 'x동', apt: 'x' } });
  check('단지 시설: 시·도를 모르면 nodata', !r.ok && r.why === 'nodata');
  r = await call('danji_facility', { danji: JEJU });
  check('단지 시설: 제주 부영2차 전기차 충전기 28대', r.ok && r.value.rows.some(x => x[0] === '전기차 충전기' && x[1] === '28대'));

  /* ⑤ future_plans 덧붙임 */
  r = await call('future_plans', { danji: EM });
  check('미래 계획(단지): 기존 계획 결과는 그대로 + 주변 개발사업 3곳(가까운 순)', r.ok && r.value.plans.length >= 1 && r.value.projects.length === 3 && /GBC/.test(r.value.projects[0].name) && r.value.projects[0].km === '1.3', r.value.projects && r.value.projects.map(p => [p.name, p.km]));
  const g0 = r.value.projects[0];
  check('미래 계획(단지): 발표 뒤 실거래 변화(이 단지 vs 구 중간값)·과거 비슷한 사업 사례 문장·출처', /2015년 9월 첫 발표 뒤 이 단지 \+236% · 강남구 단지 중간값 \+212\.9% → 23\.1%p 더 올랐어요\(실거래\)/.test(g0.since) && /과거 비슷한/.test(g0.past || '') && g0.src && /^https:/.test(g0.src.url), g0);
  check('미래 계획(단지): 철도 효과는 검증 보류 → 숫자 없이 보류 이유', r.value.history.length === 0 && /검증 보류 중이라 숫자로 말하지 않아요/.test(r.value.historyNote) && /개발사업 기준일/.test(r.asOf), [r.value.historyNote, r.asOf]);
  r = await call('future_plans', { danji: EM }, Eun);
  check('미래 계획: 보류가 풀리면 사례 10곳 이상 단계만(착공 62곳 +3.1%p, 1년 이상 지연 8곳·본공사 착수는 뺌)', r.value.history.some(h => h.cases === 62 && /착공 뒤 1년 반/.test(h.say) && /\+3\.1%p/.test(h.say)) && !r.value.history.some(h => h.cases < 10), r.value.history);
  r = await call('future_plans', { place: 'GBC' });
  check('미래 계획(이름): 계획 자료에 이미 있는 사업은 개발사업으로 다시 붙이지 않음', r.ok && r.value.plans.length === 1 && !(r.value.projects || []).length, r.value);
  const noPlan = mkE({ future: { D: Object.assign(clone(PLANS), { lines: [], areas: [], stations: [] }), SP: null, xyOf: async () => null } });
  r = await call('future_plans', { place: 'GBC' }, noPlan);
  check('미래 계획(이름): 계획 자료에 없으면 개발사업 자료로 답(단계·다음 일정·출처)', r.ok && r.value.found === 0 && r.value.projects.length === 1 && /2031년 말 준공 목표/.test(r.value.projects[0].next) && r.src.length >= 1, r);
  r = await call('future_plans', { place: 'GTX-A' }, mkE({ loadAux: async () => null }));
  check('미래 계획: 자료 창구가 못 불러와도 기존 결과 그대로', r.ok && !('projects' in r.value) && !('history' in r.value), r.value && Object.keys(r.value));

  console.log(`ai-data-tools(모든 자료 연결 — 미래가치 근거·공급·단지 시설·개발사업): ${ok} 통과 · ${bad} 실패`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
