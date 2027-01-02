/* 재건축·재개발 투자 가치 어림(redev_value) — 대표 12/16 16:02
   '현재 시세랑 추가 분담금을 계산하면 총투자금이 나오잖아. 같은 구 신축급(없으면 가까운 신축)이 얼마 정도니 이 아파트는 완공 뒤 얼마 정도 될 가능성이 있다.
    그래서 어떤 아파트가 더 투자 가치가 있을 가능성이 높다고 본다 — 이런 기능.'
   자료: tools/fixtures/redev-value/ — jangdaejang-data 2026-12-16 공개 자료 일부(은마·잠실주공5단지·한남3구역 구역, 강남·송파 단지 몇 곳 실거래, 위치)
   실행: node tools/asst-redev-value-test.js */
'use strict';
const fs = require('fs'), path = require('path');
global.JDJ_REDEV = require(path.join(__dirname, '../assets/redev-core.js'));
const X = require(path.join(__dirname, '../assets/asst-data-tools.js'));
const TL = require(path.join(__dirname, '../assets/assistant-tools.js'));
const LLM = require(path.join(__dirname, '../assets/llm-gateway.js'));
const HYB = require(path.join(__dirname, '../assets/assistant-hybrid.js'));
const M = require(path.join(__dirname, '../assets/mine-core.js'));
const T = require(path.join(__dirname, '../tax/tax-engine.js'));
const FX = p => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/redev-value', p), 'utf8'));
const Z = FX('zones.json'), P = FX('price.json'), XI = FX('zone-index.json');
const XZ = id => { try { return FX('zone/' + id + '.json'); } catch (e) { return null; } };
const gs = fs.readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8'), hy = fs.readFileSync(path.join(__dirname, '../assets/assistant-hybrid.js'), 'utf8');
let pass = 0, fail = 0;
const check = (n, ok, x) => { if (ok) pass++; else { fail++; console.log('✗', n, x === undefined ? '' : JSON.stringify(x).slice(0, 600)); } };
const mkE = o => Object.assign({ M, T, today: '2026-12-16', months: P.months, dataAt: P.updated,
  loadAux: async p => (p === 'redev/zones' ? Z : p === 'redev/zone/index' ? XI : /^redev\/zone\//.test(p) ? XZ(p.slice(11)) : null), loadUnits: async c => P.units[c] || [],
  future: { xyOf: async d => P.xy[`${d.code}|${d.dong}|${d.jibun || ''}`] || null } }, o || {});
const run = (args, E) => TL.run({ id: 't', tool: 'redev_value', args }, E || mkE());
const ord = r => ['lo', 'mid', 'hi'].map(k => r[k]).filter(v => v != null).every((v, i, a) => i === 0 || a[i - 1] <= v);
(async () => {
  /* ① 등록 */
  const defs = LLM.toolDefs(TL), D = defs.find(d => d.name === 'redev_value');
  check('등록: 화면 도구 목록·설명 600자 안·zones 필수', TL.NAMES.indexOf('redev_value') >= 0 && D && D.description.length <= 600 && TL.TOOLS.redev_value.args.zones.req === 1, D && D.description.length);
  const m = /const LLM_TOOL_NAMES = (\[[^\]]+\])/.exec(gs);
  check('등록: 서버 허용 목록 = 화면 목록(redev_value 포함)', m && eval(m[1]).indexOf('redev_value') >= 0 && JSON.stringify(eval(m[1]).sort()) === JSON.stringify(TL.NAMES.slice().sort()));
  check('서버 규칙 52: redev_value·어림 범위·가정·확정 수익처럼 말하지 않기', /'52\. 재건축·재개발 단지 비교·투자 가치·총투자금·분담금 질문은 redev_value 를 부르고[^\n]*어림 범위[^\n]*가정[^\n]*확정 수익처럼 말하지 않는다/.test(gs));
  check('서버 버전 형식 그대로(이 변경에서 올리지 않음 — PR 본문 "서버 규칙 변경 있음")', /const SERVER_VERSION = 'v[1-9]\d\d';/.test(gs));
  check('화면: 표(redev_value 우선·cap)·진행 표시·링크', /x\.tool === 'redev_value'/.test(hy) && /cap: v\.cap \|\| '재건축·재개발 투자 어림 — 추정, 가정은 아래'/.test(hy) && /redev_value: '재건축 투자 어림 계산 중'/.test(hy) && /redev_value: \['재개발 분담금 계산기', 'villa\/calc\/'\]/.test(hy));

  /* ② 두 단지 비교(실거래로 시세) */
  const r = await run({ zones: '은마, 잠실주공5단지', known: 'n' });   // 구조 어림 시험(조합 공개값은 아래 따로)
  const [em, js] = r.ok ? r.value.items : [];
  check('두 단지: 결과·열 이름', r.ok && JSON.stringify(r.value.cols) === JSON.stringify(['은마', '잠실주공5단지']), r.value);
  check('시세: 가장 거래 많은 평형의 실거래 가운데값(은마 74㎡대 31억 4,500만·잠실주공5 74㎡대 37억 7,700만)', em && em.price === 314500 && /74㎡대/.test(em.priceHow) && js && js.price === 377700, [em && em.price, js && js.price]);
  const tot = x => ['lo', 'mid', 'hi'].every(k => x.contrib[k] == null ? x.total[k] == null : x.total[k] === x.price + x.contrib[k] + x.tax);
  check('총투자금 = 시세 + 분담금 + 취득세(시나리오마다)', em && tot(em) && tot(js) && em.tax > 0, em && { t: em.total, c: em.contrib, tax: em.tax });
  check('취득세: 무주택 1주택 일반 세율(tax-engine 그대로)', em && em.tax === Math.round(T.acqTax({ price: 314500 * 1e4, houses: 1, adj: false, over85: false }).total / 1e4), em && em.tax);
  check('범위 순서: 분담금·총투자금·완공 뒤 가치·차익 모두 낮음≤중간≤높음', [em, js].every(x => x && ord(x.contrib) && ord(x.total) && ord(x.value) && ord(x.gain)), [em && em.contrib, em && em.gain]);
  check('비교 신축: 은마는 구역 자료의 가까운 신축(대치르엘·디에이치자이개포·개포자이프레지던스)', em && em.comps.map(c => c.name).join() === '대치르엘,디에이치자이개포,개포자이프레지던스', em && em.comps);
  check('비교 신축: 잠실주공5단지(가까운 신축 자료 없음) → 같은 구 2015년 이후 단지 가까운 순·값 동떨어진 작은 단지(이트리움송파) 빼기·2015년 전 단지(잠실엘스) 빼기',
    js && js.comps.length >= 2 && js.comps.every(c => c.by >= 2015 && c.name !== '이트리움송파(281-4)' && c.name !== '잠실엘스') && js.comps[0].km <= js.comps[js.comps.length - 1].km, js && js.comps);
  check('완공 뒤 예상 가치 = 비교 신축 3.3㎡당 × 전용 84㎡(최소~최대)', em && em.value.lo === Math.round(Math.min(...em.comps.map(c => c.ppy)) * 84 / 3.3058 / 100) * 100 && em.value.hi === Math.round(Math.max(...em.comps.map(c => c.ppy)) * 84 / 3.3058 / 100) * 100, em && em.value);
  check('예상 차익 = 완공 뒤 가치 − 총투자금(중간)', em && em.gain.mid === em.value.mid - em.total.mid, em && em.gain);
  check('완공 예상: 은마 사업시행인가 기준 과거 같은 유형 + 공사 3~4년 → 연도 범위·연 환산', em && em.done && em.done.lo >= 2030 && em.done.hi > em.done.lo && em.annual != null, em && em.done);
  check('완공 예상: 잠실주공5단지(지금 단계 자료 없음) → "이르면 ○년 이후"만·연 환산 생략', js && js.done && js.done.hi == null && js.annual == null && r.value.rows.find(x => x[0] === '완공 예상')[2].indexOf('이르면') === 0, js && js.done);
  check('머리말: 같은 급 신축이 없는 잠실주공5단지(2km 밖·더 싼 단지와 견줌)는 차익 보류 — 엉뚱한 −23억 같은 값 안 냄(12/16)', /같은 급 비교 신축이 없는 곳\(잠실주공5단지\)/.test(r.value.head) && /총투자금/.test(r.value.head) && !/−2\d\.\d억/.test(JSON.stringify(r.value.rows)), r.value.head);
  check('표: 보류 칸 표시', r.value.rows.some(rw => /완공 뒤 예상 가치/.test(rw[0]) && rw.indexOf('보류(같은 급 신축 없음)') > 0) && r.value.rows.some(rw => rw[0] === '예상 차익(추정)' && rw.indexOf('보류') > 0));
  const rowN = r.value.rows.map(x => x[0]);
  check('표: 항목 × 단지(현재 시세·분담금 어림·총투자금·비교 신축·완공 뒤 예상 가치·예상 차익·완공 예상)', ['현재 시세', '분담금 어림(추정·참고용)', '총투자금', '비교 신축(84㎡대)', '예상 차익(추정)', '완공 예상'].every(n => rowN.indexOf(n) >= 0) && rowN.some(n => /^완공 뒤 예상 가치/.test(n)) && r.value.rows.every(x => x.length === 3), rowN);
  check('가정 표시: 공사비·연면적·기타 사업비·일반분양가·추정·지금 가격 기준·출처(공사비 보도)', r.assume.some(a => /추정/.test(a) && /공사비 3\.3㎡당 950\/1,000\/1,150만 원/.test(a) && /기타 사업비 25\/30\/35%/.test(a) && /일반분양가/.test(a)) && r.assume.some(a => /지금 비교 신축 가격 수준/.test(a)) && r.src.some(s => /newsis/.test(s.url)) && /추정/.test(r.value.cap) && /가정/.test(r.value.tnote), r.assume);
  check('근거: 분담금 구조식(계획·일반분양·기존 가구)·비교 신축 가격·기준일', r.basis.some(b => /분담금 구조/.test(b) && /계획 5,850세대/.test(b) && /기존 4,424가구/.test(b)) && r.basis.some(b => /대치르엘 84㎡대/.test(b)) && /실거래 2026년 11월까지/.test(r.asOf), r.basis);
  check('멀리 있는 비교 신축만 있으면 그 사실을 가정에 밝힘', r.assume.some(a => /^잠실주공5단지: 가까운\(1\.5km 안\) 신축이 없어/.test(a)), r.assume);

  /* ③ 사용자 값 우선 */
  const u = await run({ zones: '은마, 잠실주공5단지', prices: '은마 31억, 잠실주공5 38억', contribs: '은마 5억' });
  const [ue, uj] = u.ok ? u.value.items : [];
  check('사용자 매수가(prices "은마 31억, 잠실주공5 38억" — 이름 속 숫자 5는 금액 아님)', ue && ue.price === 310000 && uj && uj.price === 380000, [ue && ue.price, uj && uj.price]);
  check('사용자 분담금 우선: 은마 5억 그대로(세 시나리오 같음), 잠실주공5는 어림', ue && ue.contrib.said && ue.contrib.lo === 50000 && ue.contrib.hi === 50000 && ue.total.mid === 310000 + 50000 + ue.tax && uj && !uj.contrib.said, ue && ue.contrib);
  check('표에 "말씀하신 값" 표시', u.value.rows[0][1].indexOf('말씀하신 값') >= 0 && u.value.rows[1][1].indexOf('말씀하신 값') >= 0, u.value.rows.slice(0, 2));
  const one = await run({ zones: '은마', price: 310000, contrib: 30000, new_area: 59, cost: 1200, assume: '무주택·전용 59㎡ 받기' });
  const o1 = one.ok ? one.value.items[0] : null;
  check('한 단지: price·contrib·new_area·cost·assume 반영', o1 && o1.price === 310000 && o1.contrib.mid === 30000 && one.value.newArea === 59 && o1.value.mid < em.value.mid && one.assume.some(a => /무주택·전용 59㎡ 받기/.test(a)) && /^은마 어림\(추정\): 총투자금/.test(one.value.head), one.value);
  const c2 = await run({ zones: '은마', cost: 1300 });
  check('공사비를 말하면 세 시나리오 모두 그 값(분담금 커짐)', c2.ok && c2.value.items[0].contrib.mid > em.contrib.mid && c2.assume.some(a => /1,300만 원\(말씀하신 값\)/.test(a)), c2.assume[0]);
  const ld = await run({ zones: '은마', land: 20 });
  check('대지지분(평) 반영: 구역 평균보다 크면 분담금이 줄어요(보정 근거 표시)', ld.ok && ld.value.items[0].contrib.mid < em.contrib.mid && ld.basis.some(b => /대지지분 보정/.test(b) && /20평/.test(b)), ld.basis);
  check('권리가액 미반영 표시(대지지분 없을 때)', r.assume.some(a => /권리가액/.test(a) && /감정평가 뒤 크게 달라져요/.test(a)));

  /* ④ 의미 없는 값은 계산 불가 */
  const neg = await run({ zones: '은마', cost: 300, known: 'n' });
  const n0 = neg.ok ? neg.value.items[0] : null;
  check('가정이 음수(돌려받음)를 내면 그 시나리오는 계산 불가(null)·표에 "계산 불가"', n0 && n0.contrib.lo == null && n0.total.lo == null && /계산 불가/.test(neg.value.rows[1][1]), n0 && n0.contrib);

  /* ⑤ 자료 없음 */
  /* 조합 공개 추정 분담금·구청 재건축부담금 예정액 우선(대표 12/16 18:45) */
  const kn = await run({ zones: '은마' });
  const kx = kn.ok && kn.value.items[0];
  check('은마: 조합 추정 분담금(2026.9 공고 76→84㎡ 7.4억) 우선·확정 아님 표시·출처', kx && kx.contrib.mid === 74000 && /조합 추정\(2026\.9 공고 — 확정 아님\)/.test(JSON.stringify(kn.value.rows)) && kn.src.some(x => /bizwatch/.test(x.url)) && kn.src.some(x => /gangnam\.go\.kr/.test(x.url)), kx && kx.contrib);
  check('은마: 재건축부담금 예정액 줄(평균 4.6억·감경 전·확정 아님)', kn.value.rows.some(rw => /재건축부담금 예정액/.test(rw[0]) && /4\.6억|4억 6,?3/.test(rw[1])), kn.value.rows.map(r => r[0]));
  check('은마: 조합원 분양가(공개값) 줄(84㎡ 32.3억)·출처에 날짜', kn.value.rows.some(rw => /조합원 분양가\(공개값\)/.test(rw[0]) && /84㎡ 32\.3억/.test(rw[1])) && kn.src.some(x => /\(2026-09-24\)$/.test(x.t)), kn.value.rows.map(r => r[0]));
  /* 공개 자료 파일(assets/redev-contrib-data.js — 구역 id 로) 일반화: 은마 한 곳이 아니라 모든 구역(대표 12/16 21:04) */
  const jw = await run({ zones: '잠실주공5단지' }), jx = jw.ok && jw.value.items[0];
  check('잠실주공5(구역 id): 34평(76㎡)→84㎡ 환급 5.1억·조합 추정 표시', jx && jx.contrib.known && jx.contrib.refund && jx.contrib.mid === -50650 && /환급 5\.1억\(조합 추정\(2026\.9 공고 — 확정 아님\)\)/.test(JSON.stringify(jw.value.rows)) && jx.total.mid < jx.price + jx.tax, jx && jx.contrib);
  const sx = await run({ zones: '은마', known: 'n' }), sxi = sx.ok && sx.value.items[0];
  check('구조 어림(재건축): 보정 표시 — 과거 공개값 4곳 대비 오차 ±16%·낮음<중간<높음', sxi && sxi.contrib.cal && sxi.contrib.lo < sxi.contrib.mid && sxi.contrib.mid < sxi.contrib.hi && /과거 공개값 4곳 대비 오차 ±16%/.test(sx.value.rows[1][1]) && sx.basis.some(b => /높음 가정 × 1\.05/.test(b)), sxi && sxi.contrib);
  check('보정 값: 높음 가정 × 1.05 가 가운데(위아래 ±16%)', sxi && Math.abs(sxi.contrib.hi / sxi.contrib.mid - 1.16) < 0.01 && Math.abs(sxi.contrib.lo / sxi.contrib.mid - 0.84) < 0.01, sxi && sxi.contrib);
  check("여러 단지 묶은 이름: '개포주공6단지'·'개포주공6,7단지' → 개포주공6,7단지(쉼표로 나누지 않음)", ['개포주공6단지', '개포주공6,7단지', '개포주공 7단지'].every(q => (X.zonesOf(q, [{ id: '11680개포주공67단지', n: '개포주공6,7단지', gn: '강남구' }]).zones[0] || {}).id === '11680개포주공67단지') && X.zonesOf('은마, 잠실주공5단지', Z.z).zones.length === 2);
  const kc = await run({ zones: '은마', cost: 1000 });
  check('공사비를 말하면 조합 값 대신 구조 어림', kc.ok && !kc.value.items[0].contrib.union);
  const nd = await run({ zones: '은마, 부산없는아파트' });
  check('자료 없는 단지: nodata 열(숫자 지어내지 않음)·다른 단지는 계산', nd.ok && nd.value.items[1].why === 'nodata' && nd.value.rows.every(x => x[2] === '자료 없음'), nd.value.items[1]);
  const nd2 = await run({ zones: '부산없는아파트' });
  check('모두 자료 없음: ok false·nodata·note', !nd2.ok && nd2.why === 'nodata' && /정비사업 추진현황/.test(nd2.value.note), nd2);
  const hn = await run({ zones: '한남3구역' });
  check('재개발(아파트 실거래 없음)·매수가 없음 → nodata(매수가 알려 달라는 안내)', !hn.ok && /매수가를 알려 주시면/.test(hn.value.note), hn.value);
  const nz = await run({ zones: '은마' }, mkE({ loadAux: async () => null }));
  check('구역 자료를 못 불러오면 nodata', !nz.ok && nz.why === 'nodata');

  /* ⑥ 근거 확인(지어낸 값 막기): prices 금액은 사용자 글에 있어야, zones 는 구역 이름처럼 */
  const g1 = HYB.groundArgs('redev_value', { zones: '은마, 잠실주공5단지', prices: '은마 31억, 잠실주공5 38억', new_area: 84 }, ['은마 31억이랑 잠실주공5단지 38억 중 어디가 투자 가치 높아? 34평 받을 거야'], [], { today: '2026-12-16' });
  check('근거 확인: 사용자가 말한 이름·금액·34평(84㎡)은 통과', g1.miss.length === 0 && g1.args.prices && g1.args.new_area === 84, g1);
  const g2 = HYB.groundArgs('redev_value', { zones: '은마', prices: '은마 29억' }, ['은마 재건축 투자 가치 어때?'], [], { today: '2026-12-16' });
  check('근거 확인: 사용자가 말하지 않은 매수가(29억)는 막음', g2.miss.indexOf('prices') >= 0, g2);
  check('금액 읽기: 31억 5천·3억5000만·5천만·315000', X.manOf('31억 5천') === 315000 && X.manOf('3억5000만') === 35000 && X.manOf('5천만') === 5000 && X.manOf('315000') === 315000);

  /* ⑦ 화면: 실제 AI 답에 표(항목 × 단지)·가정 줄 */
  { const R = require('./assistant-eval/run.js');
    const E2 = Object.assign(R.envOf(), mkE());
    const gw = { cfg: { on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678' }, adapter: () => ({ ready: () => true }), state: { srvLive: true, live: true },
      chat: async (req, cb) => { const rr = await cb('redev_value', { zones: '은마, 잠실주공5단지' }); return { ok: true, text: rr.value.head, results: [{ tool: 'redev_value', args: { zones: '은마, 잠실주공5단지' }, r: rr }], won: 0.3, tier: 'luna', model: 'gpt-6-luna', rounds: 2 }; } };
    const H = HYB.create({ gw, E: E2 });
    const o = await H.handle('은마랑 잠실주공5단지 중 어디가 투자 가치가 더 높아? 분담금 포함 총투자금으로', null, { live: true, first: 1, turns: [], users: [] });
    const mg = o && o.msgs && o.msgs[0], tb = mg && mg.hy && mg.hy.tbl;
    check('화면 표: cap·머리(항목·은마·잠실주공5단지)·줄·가정 한 줄', tb && tb.cap === '재건축·재개발 투자 어림 — 추정, 가정은 아래' && tb.head.join() === '항목,은마,잠실주공5단지' && tb.rows.length >= 7 && /가정\(추정\)/.test(tb.note) && mg.hy.assume.length >= 3, mg && mg.hy);
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'); const h = HYB.html ? HYB.html(mg.hy, { row: 1, esc }) : '';
    check('화면 글: 표 caption·가정 줄 그려짐', typeof h === 'string' && h.indexOf('<caption>재건축·재개발 투자 어림') >= 0 && h.indexOf('<b>가정</b>') >= 0, String(h).slice(0, 300)); }

  /* ⑧ 대표 12/17 03:19 ② — 공개값 없는 모든 구역에도 넓은 범위 어림 + '집예보 어림(추정·참고용)' 크게 · 소규모·리모델링은 어림 미제공 · 지방 구역도 찾기 */
  const BN = '집예보 어림(추정·참고용) — 감정평가·관리처분 뒤 크게 달라질 수 있어요';
  check('구조 어림(공개값 안 씀): 첫 문단·표 머리말·note 에 경고', r.value.head.indexOf('⚠ ' + BN) === 0 && r.value.cap.indexOf(BN) >= 0 && r.value.note.indexOf('⚠ ' + BN) === 0 && r.value.estAny === 1, [r.value.head.slice(0, 60), r.value.cap]);
  const kn2 = await run({ zones: '은마, 잠실주공5단지' });
  check('공개값만 쓴 답에는 경고 없음(조합 추정 표시 그대로)', kn2.ok && kn2.value.estAny === 0 && kn2.value.head.indexOf('⚠') < 0 && /추정, 가정은 아래/.test(kn2.value.cap), kn2.value.head);
  const Zw = JSON.parse(JSON.stringify(Z)); Zw.z.forEach(z => { if (/은마/.test(z.n)) { delete z.old; delete z.new; } });
  const wd = await run({ zones: '은마', known: 'n' }, mkE({ loadAux: async p => (p === 'redev/zones' ? Zw : null) })), wi = wd.ok && wd.value.items[0];
  check('가구 수 자료 없음 → 계산 안 함이 아니라 넓은 범위(낮음≤중간≤높음, 최고가 최저의 1.5배 넘게)', wi && wi.contrib.wide && wi.contrib.hi > 0 && ord(wi.contrib) && wi.contrib.hi >= (wi.contrib.lo || 1) * 1.5 && ord(wi.total), wi && wi.contrib);
  check('넓은 범위: 표 칸 표시·근거 식·가정(서울 구역 하위 20%~상위 20% 비율)·경고', /집예보 어림 — 가구 수 자료가 없어 넓은 범위/.test(wd.value.rows[1][1]) && wd.basis.some(b => /넓은 범위/.test(b) && /최저~최고/.test(b)) && wd.assume.some(a => /하위 20%~상위 20%/.test(a) && /1\.31~1\.86배/.test(a)) && wd.value.head.indexOf('⚠ ' + BN) === 0, [wd.value.rows[1], wd.assume]);
  check('넓은 범위 가정 비율 = 서울 616곳 실제 분포(재건축 1.31·1.54·1.86, 재개발 1.04·1.43·2.48)', JSON.stringify(X.RV.ratio) === JSON.stringify({ rb: [1.86, 1.54, 1.31], rd: [2.48, 1.43, 1.04] }));
  const gj = await run({ zones: '광주 남구 방림삼일' }), gji = gj.value && gj.value.items && gj.value.items[0];
  check('지방 구역(광주 방림삼일 — 국토부 전국 통합): "자료에 없어"가 아니라 구역을 찾고 시세가 없으면 매수가를 물음', !gj.ok && gji && gji.name === '방림삼일' && /매수가를 알려 주시면/.test(gji.note) && !/자료\)?에 없어/.test(gji.note), gj.value);
  const gj2 = await run({ zones: '광주 방림삼일', price: 50000 }), gji2 = gj2.value && gj2.value.items && gj2.value.items[0];
  check('지방 구역 + 매수가: 같은 지역 비교 신축 실거래가 없으면 지어내지 않고 이유를 말함', !gj2.ok && gji2 && /비교 신축/.test(gji2.note), gj2.value);
  const ty = await run({ zones: '부산 대연동 가로주택정비' }), tyi = ty.value && ty.value.items && ty.value.items[0];
  check('가로주택정비(소규모): 어림 미제공 — 조합 공지 확인', !ty.ok && tyi && tyi.why === 'type' && /어림 미제공/.test(tyi.note) && /조합 공지/.test(tyi.note) && ty.value.noEst === 1, ty.value);
  const tr = await run({ zones: '목동 우성 리모델링' }), tri = tr.value && tr.value.items && tr.value.items[0];
  check('리모델링(구역 자료 밖이어도): 어림 미제공 — 조합 공지 확인', !tr.ok && tri && tri.why === 'type' && /어림 미제공/.test(tri.note), tr.value);
  const mx = await run({ zones: '은마, 부산 대연맨션 소규모재건축', known: 'n' });
  check('섞어 물으면: 은마는 어림, 소규모 재건축 칸은 "어림 미제공(조합 공지 확인)"', mx.ok && mx.value.rows[1][2] === '어림 미제공(조합 공지 확인)' && mx.value.items[1].why === 'type', mx.value.rows[1]);
  check('원자료 시험 줄(교리테스트) 빼기', X.zonesOfExt('부산 교리테스트', XI.z.map(z => Object.assign({}, z, { st: z.lv }))).zones.length === 2 && (await run({ zones: '부산 교리테스트 재개발', price: 50000 })).value.items[0].why === 'nodata' && !/교리테스트/.test(JSON.stringify((await run({ zones: '부산 교리테스트 재개발', price: 50000 })).value.items[0].name || '')));
  console.log(`redev_value: ${pass} 통과 / ${fail} 실패`);
  process.exit(fail ? 1 : 0);
})();
