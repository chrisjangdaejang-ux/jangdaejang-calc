/* 재개발·재건축 구역 도구(redev_zone) — 대표 12/16 10:35·10:49 '한남뉴타운과 성수전략정비구역 중 어디가 투자 가치가 높아?'
   redev_stage 는 단계 번호만 받아 AI 가 단계 번호를 지어 넣고(" 단계예요 — 착공까지 0단계") 구역 비교가 안 됐음.
   실행: node tools/asst-redev-zone-test.js */
const fs = require('fs'), path = require('path');
global.JDJ_REDEV = require(path.join(__dirname, '../assets/redev-core.js'));
const AD = require(path.join(__dirname, '../assets/asst-data-tools.js'));
const TL = require(path.join(__dirname, '../assets/assistant-tools.js'));
const D = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/redev/zones.json'), 'utf8'));
const gs = fs.readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8');
const hy = fs.readFileSync(path.join(__dirname, '../assets/assistant-hybrid.js'), 'utf8');
let pass = 0, fail = 0;
const check = (n, ok, x) => { if (ok) pass++; else { fail++; console.log('✗', n, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
const XF = p => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/redev-value', p), 'utf8')); } catch (e) { return null; } };
const XI = XF('zone-index.json');   // 전국·소규모 구역 목록(jangdaejang-data data/redev/zone/index.json 2026-12-17 일부) + 구역 파일 두 개
const E = { loadAux: async p => (p === 'redev/zones' ? D : p === 'redev/zone/index' ? XI : /^redev\/zone\//.test(p) ? XF('zone/' + p.slice(11) + '.json') : null), today: '20261216' };
(async () => {
  const run = (zone) => TL.run({ id: 't', tool: 'redev_zone', args: { zone } }, E);
  const g = await run('한남뉴타운, 성수전략정비구역');
  const names = g.ok ? g.value.zones.map(z => z.name) : [];
  check('묶음 이름: 한남뉴타운 → 한남2~5구역, 성수전략정비구역 → 성수전략1~4(성수1 단독주택 재건축은 빼기)', g.ok && ['한남2구역', '한남3구역', '한남4구역', '한남5구역', '성수전략1', '성수전략2', '성수전략3', '성수전략4'].every(n => names.includes(n)) && !names.includes('성수1'), names);
  const p = await run('한남5구역, 성수2구역');
  check('구역 둘: 한남5구역·성수2구역(→ 성수전략2)', p.ok && p.value.zones.length === 2 && p.value.zones[1].name === '성수전략2', p.value);
  const h5 = p.ok ? p.value.zones[0] : {};
  check('한남5구역: 사업시행인가 2026년 4월·남은 단계·가구 수·이력', /사업시행인가\(7단계/.test(h5.stage) && h5.since === '2026년 4월' && h5.left === '관리처분인가 → 이주 → 착공' && /기존 2,635가구 → 계획 2,592세대/.test(h5.households) && /조합설립인가 2012년 8월/.test(h5.history), h5);
  check('착공 예상: 화면(redev-core speed)과 같은 문장 + 참고 표시', /비슷한 구역 흐름대로라면 착공은 2033~2037년 무렵/.test(h5.startEst) && /참고용/.test(h5.startEst), h5.startEst);
  check('머리말: 가장 앞선 곳', /가장 앞선 곳 한남5구역/.test(p.value.head), p.value.head);
  check('근거·기준·출처·링크', p.basis.length === 2 && /2026년 6월/.test(p.asOf) && /OA-22856/.test(p.src[0].url) && p.links.some(l => /^villa\/z\//.test(l.href)) && p.links.some(l => l.href === 'villa/zone/'), p);
  const v = await run('용산구 한남3구역');
  check('구 이름 붙은 구역', v.ok && v.value.zones.length === 1 && v.value.zones[0].name === '한남3구역' && /이주/.test(v.value.zones[0].stage), v.value);
  const e = await run('은마');
  check('재건축 단지 이름', e.ok && /은마/.test(e.value.zones[0].name) && e.value.zones[0].type === '재건축', e.value);
  const ap = await run('압구정 재건축');
  check('이름 앞부분: 압구정 재건축 → 압구정 구역들', ap.ok && ap.value.zones.length >= 1 && ap.value.zones.every(z => /^압구정/.test(z.name)), ap.value);
  const x = await run('부산 없는구역');
  check('없는 구역: notfound·지어내지 않음', !x.ok && x.why === 'notfound' && /찾지 못했어요/.test(x.value.note), x);
  check('공개 파일 허용 목록(redev/zones)', AD.AUX_RE.test('redev/zones') && !AD.AUX_RE.test('redev/budget'));
  check('도구 등록·설명 600자 안', !!TL.TOOLS.redev_zone && TL.TOOLS.redev_zone.d.length <= 600 && TL.TOOLS.redev_zone.args.zone.req === 1);
  check('서버 허용 도구·규칙 49(redev_zone·굵은 소제목·단정 금지)·규칙 3 예외', /'redev_stage', 'redev_zone',/.test(gs) && /'49\. 비교·투자 판단 질문[^\n]*redev_zone[^\n]*\*\*A가 유리한 경우\*\*[^\n]*\*\*공통 리스크\*\*[^\n]*단정할 수 없어요[^\n]*쓰지 않는다/.test(gs) && /'3\. 단정과 투자 권유를 하지 않는다[^\n]*규칙 49대로 조건을 붙인 결론/.test(gs));
  check('화면: 진행 표시·링크·근거 확인(zone 이름 풀어 넣기 허용)', /redev_zone: '재개발 구역 진행 단계 확인 중'/.test(hy) && /redev_zone: \['재개발·재건축 구역 지도', 'villa\/zone\/'\]/.test(hy) && /k === 'zone'/.test(hy));
  /* v154 비교 질문 답 모양(새 문장 뒤 <답 모양>) */
  { const m = /function llmUserMsg\(s\) \{[\s\S]*?\n\}\n/.exec(gs)[0];
    const f = new Function('aiMask', 'LLM_MAX_TEXT', 'LLM_TURNS', 'LLM_TURN_LEN', m + ';return llmUserMsg;')((x, n) => String(x || '').slice(0, n || 9999), 600, 6, 200);
    const has = t => /<답 모양>[^<]*\*\*A가 유리한 경우\*\*[^<]*\*\*공통 리스크\*\*/.test(f({ text: t, today: '2026-12-16' }).content);
    check('비교 질문에만 답 모양', has('한남뉴타운과 성수전략정비구역중 어디가 더 투자 가치가 높을까?') && has('잠실엘스랑 헬리오시티 중에 어디가 더 나아요?') && has('마포랑 성동 중에 실거주로 어디가 좋아요?') && !has('은마 시세 얼마야') && !has('강남 집값 떨어져?')); }
  /* 여러 지역 쉼표(price_trend region '용산구, 성동구') — 앞 redev_zone 결과의 구 이름이면 통과 */
  check('화면: 쉼표 여러 지역 근거 확인', /split\(\/\\s\*\[,·\/\]\\s\*\/\)/.test(hy) && /pj\.indexOf\(w\.trim\(\)\) >= 0/.test(hy));
  /* 12/17 전국 조합 시험 실패 '광주 남구 재개발 단계' → 서울 자료만 있다고 답함: 전국 목록(redev/zone/index.json)에서 찾기 */
  const gn = await run('광주 남구 재개발');
  const gnN = XI.z.filter(z => z.sido === '광주광역시' && z.gn === '남구' && ['rd', 'ct', 're', 'sd', 'pr'].indexOf(z.t) >= 0).length;
  check('지역 + 유형만(광주 남구 재개발) → 그 지역 구역 목록·서울 구역 안 섞임', gn.ok && gn.value.list && gn.value.list.total === gnN && gnN >= 2 && gn.value.zones.every(z => z.gu === '광주 남구') && /^광주광역시 남구 재개발 구역 \d+곳/.test(gn.value.head), gn.value);
  check('지역 목록: 출처(국토부 전국 통합 15160169)·구역 페이지 링크·확인 안내', gn.src.some(s => /15160169/.test(s.url)) && gn.links.some(l => /^villa\/z\//.test(l.href)) && /토지이음/.test(gn.value.note), gn.src);
  const gr = await run('광주 남구 재건축');
  check('광주 남구 재건축 → 재건축만(방림삼일·월산신우)', gr.ok && gr.value.zones.length >= 2 && gr.value.zones.every(z => /재건축/.test(z.type)) && gr.value.zones.some(z => z.name === '방림삼일'), gr.value.zones.map(z => z.name));
  const bl = await run('광주 방림삼일');
  check('지방 구역 이름: 단계(조합설립인가 5단계)·계획 세대·고시 기준 단계·출처', bl.ok && bl.value.zones.length === 1 && /^조합설립인가\(5단계/.test(bl.value.zones[0].stage) && /계획 549세대/.test(bl.value.zones[0].households) && /사업시행계획인가/.test(bl.value.zones[0].gosi) && bl.src.some(s => /15160169/.test(s.url)) && bl.src.some(s => /15083101/.test(s.url)), bl.value);
  const bs = await run('부산 대연9');
  check('부산 구역(부산 정비사업 API 3069406)', bs.ok && /추진위원회 구성/.test(bs.value.zones[0].stage) && bs.src.some(s => /3069406/.test(s.url)), bs.value);
  const mx = await run('한남3구역, 광주 방림삼일');
  check('서울 + 지방 섞어서: 두 곳 모두', mx.ok && mx.value.zones.length === 2 && mx.value.zones[1].name === '방림삼일' && mx.src.some(s => /OA-22856/.test(s.url)) && mx.src.some(s => /15160169/.test(s.url)), mx.value && mx.value.zones.map(z => z.name));
  const sm = await run('서대문구 가로주택정비');
  check('서울 소규모(서울플랜+ 소규모정비 OA-23113 목록) — 구 + 유형', sm.ok && sm.value.zones.length >= 1 && sm.value.zones.every(z => z.type === '가로주택정비'), sm.value);
  const tst = await run('부산 교리테스트 재개발');
  check('원자료 시험 줄(교리테스트)은 답에 안 나옴', !tst.ok && tst.why === 'notfound', tst.value);
  check('전국 목록 허용 파일(redev/zone/index·구역 id)만 — 경로 바꾸기 막음', AD.AUX_RE.test('redev/zone/index') && AD.AUX_RE.test('redev/zone/광주방림삼일') && AD.AUX_RE.test('redev/zone/m11410현저동15번지일대가로주택정비사업') && !AD.AUX_RE.test('redev/zone/../x') && !AD.AUX_RE.test('redev/zone/a/b'));
  check('지역 이름 읽기: 경기 광주시 ≠ 광주광역시', AD.placeOf('광주시 재개발', XI.z).sido === '경기도' && AD.placeOf('광주 남구 재개발', XI.z).sido === '광주광역시' && AD.placeOf('광주 남구 재개발', XI.z).gu === '남구');
  console.log(`redev_zone: ${pass} 통과 / ${fail} 실패`);
  process.exit(fail ? 1 : 0);
})();
