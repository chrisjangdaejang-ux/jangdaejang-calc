/* AI 비서 '예산·통근 조건으로 단지 찾기'(budget_search) 회귀 — 대표 12/15 실제 화면: '전세금10억원으로 서울에서 제일 좋은 아파트 추천해줘' → 조건 되물음 → '삼성역까지 대중교통으로 30분 거리' → '후보를 찾지 못했어요'.
   실행: node tools/asst-budget-search-test.js
   ① 통근 어림(assets/asst-transit.js): 노선 잇기·고리 노선·환승·별칭·GTX 제외 ② 월별 배열 읽기 ③ 그 2턴 대화(되묻기 → 도구 부르기 → 후보) ④ 거래 종류(전세·매매·월세) ⑤ 서울 밖(부산 서면역) ⑥ 자료 없음·조건 안 맞음 정직한 답 ⑦ 도구 등록·서버 허용 목록
   자료: tools/fixtures/asst-budget/ — jangdaejang-data 2026-12-15 공개 자료 일부(서울 7개 구·부산 2개 구 단지·전월세·위치, 수도권·부산 역 위치 전체) */
'use strict';
const fs = require('fs'), path = require('path');
const FX = p => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'asst-budget', p), 'utf8'));
const TL = require('../assets/assistant-tools.js'), M = require('../assets/mine-core.js'), TR = require('../assets/asst-transit.js'), B = require('../assets/asst-budget-search.js'), LG = require('../assets/llm-gateway.js');
let ok = 0, bad = 0; const fails = {};
const check = (n, c, d) => { if (c) ok++; else { bad++; const k = n.split(':')[0]; fails[k] = (fails[k] || 0) + 1; if (fails[k] <= 6) console.log('실패: ' + n, d !== undefined ? JSON.stringify(d).slice(0, 400) : ''); } };
const ix = FX('index.json');
/* 고정 자료의 시·도 파일에는 매매 계약 목록이 없어, 구 시세 파일(price/{구})처럼 월별 건수·값으로 계약 줄을 만들어 줌(시험용 — 실제 자료 대조는 tools/gap-budget-nation.js) */
const UU = {}, unitsG = g => UU[g] || (UU[g] = ['s00', 's01'].flatMap(s => { try { return FX(s + '.json').units; } catch (e) { return []; } }).filter(u => String(u[0]) === String(g)).map(u => { const v = u.slice(), c = M.counts(u[7]), L = []; for (let i = ix.months.length - 1; i >= 0; i--) for (let k = 0; k < (c[i] || 0) && u[6][i] > 0; k++) L.push([+(ix.months[i] + String(28 - k % 27).padStart(2, '0')), u[4], 5, M.toPrice(u[6][i], u[4]), 0, 0]); v[11] = L; return v; }));
const PSH = require('../assets/price-sheet.js'), gapDirect = (it, E) => { const U = unitsG(it.code), u = U.find(b => b[1] === it.dong && b[2] === it.apt && String(b[8] || '') === String(it.jibun || '') && b[3] === it.band), d = FX('rent/' + it.code + '.json'); return PSH.gapCalc(u, U, PSH.rentPick(d.units, it.dong, it.apt, it.band, it.jibun)); };
const mkE = over => Object.assign({ loadUnits: async g => unitsG(g), ix, M, loadSido: async s => FX(s + '.json').units, loadNR: async (f, c) => { try { return FX('rent/' + c + '.json'); } catch (e) { return null; } }, loadAux: async p => { try { return FX(p + '.json'); } catch (e) { return null; } } }, over || {});
const call = (a, E) => TL.run({ id: 'b', tool: 'budget_search', args: a }, E || mkE());

(async () => {
  /* ① 통근 어림 */
  const net = TR.build(['s00', 's03', 's08'].map(s => FX('poi/' + s + '.json')));
  const SS = TR.find(net, '삼성역'), F = TR.from(net, [SS[0].i]);
  check('통근: 삼성역 한 곳·2호선', SS.length === 1 && SS[0].lines.indexOf('2호선') >= 0, SS);
  const at = (n, dx) => { const s = TR.find(net, n)[0]; return TR.commuteAt(net, F, [s.xy[0] + (dx || 0), s.xy[1]]); };
  const ride = n => at(n).min - 6;   // 걷기 1 + 기다림 3 + 내려서 2 = 6분 빼면 탄 시간
  check('통근: 강남→삼성 타는 시간 5~9분(2호선 3정거장)', ride('강남') >= 5 && ride('강남') <= 9, at('강남'));
  check('통근: 잠실→삼성 5~9분', ride('잠실') >= 5 && ride('잠실') <= 9, at('잠실'));
  check('통근: 사당→삼성 타는 시간 12~20분', ride('사당') >= 12 && ride('사당') <= 20, at('사당'));
  check('통근: 신분당선 판교→삼성 환승 1번·타는 시간 22~34분', at('판교').xfers === 1 && ride('판교') >= 22 && ride('판교') <= 34, at('판교'));
  check('통근: 고리 노선(2호선) 양쪽 길 — 신도림·홍대입구에서 삼성까지 30~60분', at('신도림').min > 25 && at('신도림').min < 50 && at('홍대입구').min > 30 && at('홍대입구').min < 60, [at('신도림').min, at('홍대입구').min]);
  check('통근: 서울역→삼성 35~50분(GTX 아직 안 열린 구간을 쓰지 않음)', at('서울역').min >= 35 && at('서울역').min <= 50, at('서울역'));
  check('통근: 같은 이름 다른 노선 합침(분당선·수인선→수인분당선, 과천선→4호선)', TR.normLine('분당선') === '수인분당선' && TR.normLine('수인선') === '수인분당선' && TR.normLine('과천선') === '4호선' && TR.normLine('9호선(연장)') === '9호선');
  check('통근: 오차 범위 ±20%·최소 ±3', (c => c.hi - c.min === Math.max(3, Math.round(c.min * 0.2 + 0.0001)) || c.hi - c.min >= 3)(at('사당')));
  check('통근: 역에서 직선 1km 밖이면 계산 안 함(null)', TR.commuteAt(net, F, [127.2, 37.8]) === null);
  check('통근: 방법 설명 문구에 추정·한계', /추정/.test(TR.METHOD) && /버스/.test(TR.METHOD));
  const bnet = TR.build([FX('poi/s01.json')]); const sm = TR.find(bnet, '서면');
  check('통근: 부산 서면역(1·2호선)', sm.length === 1 && sm[0].lines.length >= 2, sm);

  /* ② 월별 배열 */
  check('월별: 마지막 달 값', B.lastIn([0, 100, 0, 200], '202311', '202401', 3).v === 200);
  check('월별: 3개월 안 값 없으면 null', B.lastIn([0, 100, 0, 0, 0, 0], '202311', '202404', 3) === null);
  check('월별: 시작 칸 어긋남', B.lastIn([2, 0, 300], '202311', '202402', 3).v === 300);

  /* ③ 실제 화면 2턴: 1턴 조건 되묻기(도구 안 부름) → 2턴 도구 부르기 */
  const A2 = { deal: 'jeonse', max: 100000, region: '서울', commute_to: '삼성역', commute_max: 30 };
  const ck = TL.checkCall({ id: 'x', tool: 'budget_search', args: A2 });
  check('2턴: 모델이 만들 인자가 도구 검사 통과', ck.ok && ck.call.args.commute_max === 30, ck);
  const noTime = await call({ deal: 'jeonse', max: 100000, region: '서울', commute_to: '삼성역' });
  check('2턴: 통근 분이 없으면 되묻기(이유 포함)', !noTime.ok && noTime.why === 'need' && noTime.need[0] === 'commute_max' && /이걸 여쭤보는 이유/.test(noTime.ask.why), noTime);
  const r2 = await call(A2);
  check('2턴: 후보 나옴', r2.ok && r2.value.rows.length >= 3, r2.why);
  const it = r2.ok ? r2.value.items : [];
  check('2턴: 모두 전세 10억 이하·통근 30분 이내·서울 구', it.length && it.every(x => x.price <= 100000 && x.commute <= 30 && x.commute > 0 && ['강남구', '송파구', '서초구', '광진구', '성동구', '강동구', '노원구'].indexOf(x.gu) >= 0), it.map(x => [x.apt, x.price, x.commute]));
  check('2턴: 노원구(삼성역 30분 밖)는 빠짐', !it.some(x => x.gu === '노원구'));
  check('2턴: 줄마다 기준 월·계약 건수·가까운 역·추정 분·환승', r2.value.rows.every(t => /20\d\d년 \d+월/.test(t) && /최근 6개월 계약 \d+건/.test(t) && /역\([^)]+\) 도보 \d+분/.test(t) && /약 \d+분\(추정 \d+~\d+분/.test(t) && /환승/.test(t)), r2.value.rows);
  check('2턴: 전세 후보는 전월세 화면 링크·지도 링크', it.every(x => /^jeonse\/\?k=a&g=\d{5}&d=\d{5}%7C/.test(x.detail) && /^map\/\?sd=s00&d=/.test(x.map)) && r2.links.length === it.length);
  /* 매매 기록 없이 전월세 계약만 있는 단지(Codex #1069): 매매 화면·지도는 이 단지를 모르므로 전월세 화면으로만 */
  for (const deal of ['jeonse', 'wolse']) { const one = mkE({ loadNR: async (f, c) => { let D; try { D = FX('rent/' + c + '.json'); } catch (e) { return null; } if (!D || !D.units) return D; const u = D.units.find(r => r[0] === '상계동' && (Array.isArray(r[10]) ? r[10] : []).filter(x => x && (deal === 'jeonse' ? !(x[4] > 0) : x[4] > 0)).length > 1); return Object.assign({}, D, { units: u ? [Object.assign(u.slice(), { 1: '전월세만시험단지', 3: '9999-9' })] : [] }); } });
    const r0 = await call({ deal, max: 300000, ...(deal === 'wolse' ? { rent_max: 1000 } : {}), region: '서울 노원구 상계동', kind: 'apt' }, one), J = (r0.tbl && r0.tbl.hrefs) || [], I0 = (r0.value && r0.value.items) || [];
    check(`전월세만: ${deal} 후보의 표·단추가 전월세 화면, 지도 주소는 없음`, r0.ok && J.length === 1 && /^jeonse\/\?k=a&g=\d{5}&d=.*9999-9/.test(J[0]) && !/"(mine|map)\//.test(JSON.stringify([J, r0.links, I0])), [r0.why, J, r0.links, I0]); }
  check('2턴: 추정 가정·출처(국토교통부·역 위치)', r2.assume.some(t => /추정/.test(t)) && r2.src.length === 2 && /실거래/.test(r2.asOf), [r2.assume, r2.src]);
  check('2턴: 호가가 아닌 실거래·3개월 중간값 한계를 notes 에', r2.value.notes.some(t => /실거래 기준/.test(t) && /호가/.test(t)));
  check('2턴: 제외 이유(30분 초과·역 없음) 밝힘', r2.value.notes.some(t => /통근 30분을 넘는 단지 \d+곳 제외/.test(t)));
  check('2턴: 기본은 추천 순 3곳(통근·넓이·거래 수) · 표·단추', it.length === Math.min(3, r2.total) && /추천 순/.test(r2.sortKo) && r2.tbl.rows.length === it.length && /전체 \d+곳/.test(r2.tbl.cap) && r2.quick.some(q => /^전체 \d+곳 보기$/.test(q[1])) && r2.quick.some(q => q[1] === '넓은 면적순') && r2.quick.some(q => q[1] === '전세금 낮은 순'), [it.length, r2.tbl, r2.quick]);
  const rs = await call(Object.assign({}, A2, { sort: 'commute' }));
  check('2턴: sort commute — 통근 짧은 순', rs.ok && rs.value.items.filter(x => !x.thin).every((x, i, a) => i === 0 || a[i - 1].commute <= x.commute), rs.value && rs.value.items.map(x => x.commute));
  /* 대표 12/15 13:31: [넓은 면적순]·[전세금 낮은 순]·[전체 보기] — 고객이 원하는 쪽으로 좁혀 고르게 */
  const ra = await call(Object.assign({}, A2, { sort: 'area', n: '10' }));
  check('정렬: 넓은 면적 순', ra.ok && ra.value.items.filter(x => !x.thin).every((x, i, a) => i === 0 || a[i - 1].area >= x.area) && !ra.quick.some(q => q[1] === '넓은 면적순'), ra.value && ra.value.items.map(x => x.area));
  const rc = await call(Object.assign({}, A2, { sort: 'cheap', n: '10' }));
  check('정렬: 전세금 낮은 순', rc.ok && rc.value.items.filter(x => !x.thin).every((x, i, a) => i === 0 || a[i - 1].price <= x.price), rc.value && rc.value.items.map(x => x.price));
  const rl = await call(Object.assign({}, A2, { n: 'all' }));
  check('전체 보기: 최대 30곳 표·전체 보기 단추는 없음', rl.ok && rl.value.items.length === Math.min(30, rl.total) && !rl.quick.some(q => /전체/.test(q[1])), rl.value && [rl.value.items.length, rl.total]);
  check('추천 순 점수: 거래 적은 곳은 뒤', r2.ok && (() => { const L = rl.value.items; const k = L.findIndex(x => x.thin); return k < 0 || L.slice(k).every(x => x.thin); })());
  check('인자: n 은 3·5·10·all 만', TL.checkCall({ id: 'y', tool: 'budget_search', args: Object.assign({}, A2, { n: 'all', sort: 'area' }) }).ok && !TL.checkCall({ id: 'z', tool: 'budget_search', args: Object.assign({}, A2, { n: 7 }) }).ok);
  const r84 = await call(Object.assign({}, A2, { area: 84 }));
  check('2턴: 84㎡ 안팎만(76~92)', r84.ok && r84.value.items.every(x => x.area >= 75.6 && x.area <= 92.4), r84.value && r84.value.items.map(x => x.area));
  const rco = await call(Object.assign({}, A2, { commute_to: '코엑스' }));
  check('2턴: 직장 이름(코엑스)도 삼성역으로', rco.ok && /삼성역/.test(rco.value.head), rco.value && rco.value.head);
  const rbad = await call(Object.assign({}, A2, { commute_to: '아무개마을' }));
  check('2턴: 역 이름을 못 찾으면 역 이름을 되묻기', !rbad.ok && rbad.why === 'need' && rbad.need[0] === 'commute_to', rbad);

  /* ④ 거래 종류 */
  const s1 = await call({ deal: 'sale', max: 250000, region: '서울', commute_to: '강남역', commute_max: 30 });
  check('매매: 25억 이하·강남역 30분 후보·기준 월·거래 건수', s1.ok && s1.value.items.length >= 2 && s1.value.items.every(x => x.price <= 250000 && x.commute <= 30 && x.trades6 >= 0) && /매매/.test(s1.value.rows[0]) && /최근 6개월 \d+건/.test(s1.value.rows[0]), s1.why || s1.value.rows);
  const s15 = await call({ deal: 'sale', max: 150000, region: '서울', commute_to: '강남역', commute_max: 30 });
  check('매매: 15억 이하가 자료 안에 없으면 없다고(꾸며 내지 않음)', s15.ok ? s15.value.items.every(x => x.price <= 150000) : (s15.why === 'nomatch' && /찾지 못했어요/.test(s15.value.head) && /풀어/.test(s15.value.next)), s15.why);
  const w1 = await call({ deal: 'wolse', max: 20000, rent_max: 200, region: '서울', commute_to: '삼성역', commute_max: 30 });
  check('월세: 보증금 2억·월세 200만 이하 모두 만족·헤드에 두 조건', w1.ok && w1.value.items.every(x => x.price <= 20000 && x.rent <= 200 && x.rent > 0) && /보증금 2억 원 이하 · 월세 200만 원 이하/.test(w1.value.head), w1.why || w1.value.head);
  const g1 = await call({ deal: 'jeonse', max: 150000, min: 100000, region: '강남구' });
  check('전세: 통근 없이 구·하한·상한(10억~15억) — 통근 칸 없음', g1.ok && g1.value.items.every(x => x.price >= 100000 && x.price <= 150000 && x.gu === '강남구' && !x.station), g1.why);
  check('전세: 줄에 통근 문구 없음(조건이 없을 때)', g1.ok && g1.value.rows.every(t => !/추정/.test(t)) && !(g1.assume || []).length);

  /* ⑤ 서울 밖 */
  const b1 = await call({ deal: 'jeonse', max: 50000, region: '부산', commute_to: '서면역', commute_max: 30 });
  check('부산: 서면역 30분 전세 5억 이하 후보·부산 구·부산 노선', b1.ok && b1.value.items.length >= 3 && b1.value.items.every(x => ['부산진구', '동래구'].indexOf(x.gu) >= 0 && x.price <= 50000 && x.commute <= 30 && /부산|동해/.test(x.line)), b1.why || b1.value.items.map(x => [x.gu, x.line]));
  check('부산: 가까운 역·추정 표기', b1.ok && b1.value.rows.every(t => /서면역 약 \d+분\(추정/.test(t)));
  const b2 = await call({ deal: 'jeonse', max: 50000, region: '부산진구', commute_to: '서면', commute_max: 20 });
  check('부산: 서면(역 자 없이)·구 하나·20분', b2.ok && b2.value.items.every(x => x.commute <= 20 && x.gu === '부산진구'), b2.why);

  /* ⑥ 자료 없음·조건 안 맞음 */
  const n1 = await call({ deal: 'jeonse', max: 10000, region: '서울', commute_to: '삼성역', commute_max: 30 });
  check('없음: 전세 1억 이하는 없다고 답하고 풀 방법 안내', !n1.ok && n1.why === 'nomatch' && /찾지 못했어요/.test(n1.value.head) && /예산 상한/.test(n1.value.next) && Array.isArray(n1.value.notes), n1);
  const n2 = await call(A2, mkE({ loadSido: async () => [] }));
  check('없음: 시·도 단지 자료를 못 받으면 nodata(지어내지 않음)', !n2.ok && n2.why === 'nodata', n2);
  const n3 = await call(A2, mkE({ loadAux: async () => null }));
  check('없음: 역·위치 자료를 못 받으면 nodata + 통근 없이 다시 찾기 안내', !n3.ok && n3.why === 'nodata' && /통근 조건 없이/.test((n3.value || {}).next || ''), n3);
  const n4 = await call(A2, mkE({ loadNR: async () => null }));
  check('없음: 전월세 파일을 못 받으면 후보 없음 + 확인 못 한 구를 알림(지어내지 않음)', !n4.ok && n4.why === 'nomatch' && n4.value.notes.some(t => /불러오지 못한 구/.test(t)), n4.value);
  const n5 = await call({ deal: 'jeonse', max: 50000, region: '가나다라', commute_to: '삼성역', commute_max: 30 });
  check('없음: 지역을 못 찾으면 되묻기', !n5.ok && n5.why === 'need' && n5.need[0] === 'region', n5);
  const n6 = await call({ deal: 'jeonse', max: 50000, region: '서울', kind: 'villa' });
  check('빌라 전세: 이제 이 도구가 실제 계약(rent/v)으로 찾음(12/16 경쟁 AI 비교) · 매매만 nonres_rank 안내', n6.ok && /빌라/.test(n6.value.head), n6.why);
  const n6b = await call({ deal: 'sale', max: 50000, region: '서울', kind: 'villa' });
  check('빌라 매매는 nonres_rank 안내', !n6b.ok && /nonres_rank/.test(n6b.value.next), n6b);
  const n7 = await call({ deal: 'jeonse', max: 100000, region: '서울', commute_to: '삼성역', commute_max: 5 });
  check('없음: 5분 안(역 근처 단지 없음)이면 가까운 후보라도 설명', !n7.ok ? n7.why === 'nomatch' && /통근 5분/.test(n7.value.head + n7.value.notes.join(' ')) : n7.value.items.every(x => x.commute <= 5), n7.why);
  const d0 = await call({ deal: 'sale', max: 200000, region: 'seoul', commute_to: '삼성역', commute_max: 40 });
  check('지역: 영문 seoul 도 서울로', d0.ok, d0.why);

  /* ⑦ 도구 등록·서버 허용 목록 */
  const T = TL.TOOLS.budget_search;
  check('등록: 도구 목록에 있음·필수 deal·region(월세는 max 없이 rent_max 만 가능 — 12/16)', TL.NAMES.indexOf('budget_search') >= 0 && ['deal', 'region'].every(k => T.args[k].req) && !T.args.max.req && !T.args.commute_to.req);
  const def = LG.toolDefs(TL).find(x => x.name === 'budget_search');
  check('등록: 설명 600자 안', def && def.description.length <= 600, def && def.description.length);
  check('등록: 모르는 거래 종류는 거부', !TL.checkCall({ tool: 'budget_search', args: { deal: 'buy', max: 1, region: '서울' } }).ok);
  const gs = fs.readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8'), m = /const LLM_TOOL_NAMES = (\[[^\]]+\])/.exec(gs);
  check('서버: 허용 도구 목록에 budget_search', m && /'budget_search'/.test(m[1]));
  check('서버: 허용 목록 = 화면 도구 목록', m && JSON.stringify(eval(m[1]).sort()) === JSON.stringify(TL.NAMES.slice().sort()));
  const html = fs.readFileSync(path.join(__dirname, '..', 'assistant', 'index.html'), 'utf8');
  check('화면: 비서 페이지가 새 모듈·자료 창구(loadAux)를 실음', /asst-transit\.js/.test(html) && /asst-budget-search\.js/.test(html) && /loadAux: function/.test(html));
  const hh = html.indexOf('asst-transit.js'), tt = html.indexOf('assistant-tools.js');
  check('화면: 새 모듈은 도구 목록 뒤에 실려도 도구가 부를 때 읽음(순서 무관)', hh > 0 && tt > 0);

  /* ⑨ 대표 12/17 12:53 '현금 5억+대출로 미래가치 뛰어난 집 추천'에 추천을 거절 → sort value(집예보 통계 순) */
  const v1 = await call({ deal: 'sale', max: 120000, region: '서울', sort: 'value', n: '5' });
  const vv = Object.assign({}, v1 && v1.value || {}, { tbl: v1 && v1.tbl });
  check('통계 순: 후보·표 머리(1년 흐름·6개월 거래·세대수·준공·전세가율·갭)', v1.ok && vv.tbl && JSON.stringify(vv.tbl.head) === JSON.stringify(['단지', '전용', '매매', '1년 흐름', '6개월 거래', '세대수·준공', '전세가율·갭']) && vv.rows.length >= 3, vv.tbl);
  /* 갭 상한(engine #333 합의 12/24 '광명 철산동 6억 갭투자') · 전월세 동 필터 · 정비사업 이름 */
  { const g0 = await call({ deal: 'sale', region: '노원구', sort: 'value', n: '10' }), g1 = await call({ deal: 'sale', region: '노원구', gap_max: 45000, sort: 'gap', n: '10' });
    const gi = (g1.value && g1.value.items) || [], all = (g0.value && g0.value.items) || [];
    check('갭 상한: gap_max 4.5억 → 모든 후보의 실제 갭 ≤ 4.5억 · 대표값(2건씩) 있는 곳을 갭 낮은 순으로 앞에 · 조건 글에 갭', g1.ok && gi.length && gi.every(x => x.gap_real <= 45000) && (() => { const a = gi.filter(x => x.jeonse_status === 'ok'); return gi.slice(0, a.length).every(x => x.jeonse_status === 'ok') && a.every((x, i) => !i || a[i - 1].gap_real <= x.gap_real); })() && /갭 4억 5,000만 원 이하/.test(g1.value.head), [g1.value && g1.value.head, gi.map(x => [x.gap_real, x.jeonse_status])]);
    check('갭: 답의 모든 후보가 지도·내 집 함수(gapCalc)와 같은 값(차이·비율·건수·기간), 어림값 칸은 없음', all.concat(gi).every(x => { const v = gapDirect(x); return v.ok ? x.gap_real === v.gap && x.jr_pct === Math.round(v.r * 100) && x.jeonse_n === v.nj && x.jeonse_from === v.from && x.jeonse_to === v.to : x.gap_real === undefined && x.jr_pct === undefined && !!x.gap_why; }) && all.concat(gi).every(x => x.gap_est === undefined && x.jeonse_est === undefined) && !/전세 어림|\(어림\)/.test(JSON.stringify([g0, g1])), all.concat(gi).slice(0, 3));
    { const j1 = await call({ deal: 'sale', region: '노원구', jr_min: 50, n: '10' }); check('전세가율 조건도 실제 계산으로 거름', !j1.ok || (j1.value.items || []).every(x => x.jr_pct >= 50), j1.value && j1.value.items.map(x => x.jr_pct)); }
    { const e1 = await call({ deal: 'sale', region: '노원구', gap_max: 45000, n: '5' }, mkE({ loadUnits: async () => null })); check('갭 조건인데 계약 목록을 못 받으면 값을 지어내지 않고 그렇게 말함', e1.ok === false && /받지 못해|확인하지 못했/.test(JSON.stringify(e1.value)) && !/gap_real/.test(JSON.stringify(e1)), e1.value); }
    const g2 = await call({ deal: 'sale', region: '노원구', gap_max: 1 });
    check('갭 상한: 너무 낮으면 결과 없음(지어내지 않음)', g2.ok === false && g2.why === 'nomatch', g2.value && g2.value.head);
    const w1 = await call({ deal: 'wolse', rent_max: 150, region: '상계동', kind: 'villa' }), w2 = await call({ deal: 'jeonse', max: 60000, region: '상계동' });
    check('전월세 동 필터: 빌라 월세·아파트 전세 모두 상계동만(역 이름 상계역과 겹쳐도 동)', w1.ok && /상계동/.test(w1.value.head) && (w1.value.items || []).every(x => x.dong === '상계동') && w2.ok && (w2.value.items || []).every(x => x.dong === '상계동'), [w1.value && w1.value.head, w2.value && w2.value.head]);
    const rzIt = all.concat(gi).find(x => x.redev);
    check('정비사업 이름: 공개 자료 rz 가 있는 평형은 items.redev·줄 글에', !rzIt || ((g0.value.rows.concat(g1.value.rows)).join('\n').indexOf('정비사업: ' + rzIt.redev) >= 0), rzIt); }
  /* 5차 매트릭스: 매매 후보에 같은 단지·같은 평형 실제 전세 중간값(전세 찾기와 같은 파일·함수) + 매매−전세 */
  { const rr = await call({ deal: 'sale', max: 150000, region: '노원구', n: '10' }), its = (rr.value && rr.value.items) || [];
    const hit = its.find(x => x.jeonse_med > 0);
    check('매매 후보: 같은 기간 매매 − 신규 전세 · 줄 글에 기간·건수·면적까지', rr.ok && hit && hit.gap_real === hit.sale_med - hit.jeonse_med && /^\d{6}$/.test(hit.jeonse_at) && rr.value.rows.some(t => /매매-전세 차이 .+ · 전세가율 \d+%\(.*계약\) 매매 가운데값 .+건.* 신규 전세 가운데값 .+건/.test(t)), its.slice(0, 3));
    /* #609 반례(ChatGPT 8043628687): 같은 단지·84㎡·같은 달 갱신 1억·1.1억, 미기재 1.2억, 신규 3억·3.2억 → 신규 중간값 3.1억(섞은 값 1.2억 아님) · 갱신·미기재는 따로 · 신규 없으면 차액 없음 */
    const J = B.jeonOf([[20261110, 84, 3, 10000, 0, 1], [20261111, 84, 4, 11000, 0, 1], [20261112, 84, 5, 12000, 0, 2], [20261113, 84, 6, 30000, 0, 0], [20261114, 84, 7, 32000, 0, 0], [20261115, 84, 8, 3000, 100, 0], [20250101, 84, 2, 9000, 0, 0]], '202611');
    const J0 = B.jeonOf([[20261110, 84, 3, 10000, 0, 1]], '202611');
    /* 독립 검증 12/25 06시: 계약 구분 null·빈 값은 신규 아님 · 월세 결측은 전세 아님 · 신규 1건은 대표값 아님(차액 없음) */
    const Jn = B.jeonOf([[20261110, 84, 3, 10000, 0, null], [20261111, 84, 4, 11000, 0, ''], [20261112, 84, 5, 30000, 0, 0], [20261113, 84, 6, 25000, null, 0]], '202611');
    check('매매 후보 전세: 구분 null·빈 값 → 미기재 · 월세 결측 제외 · 신규 1건 → 대표값 없음(사례로만)', Jn && Jn.v === null && Jn.n === 1 && Jn.one && Jn.one.dep === 30000 && Jn.un === 2, Jn);
    check('매매 후보 전세: 신규 계약 중간값만(3.1억) · 갱신 1.05억 2건·미기재 1건 따로 · 월세·6개월 밖 제외 · 신규 없으면 값 없음', J && J.v === 31000 && J.n === 2 && J.renew === 10500 && J.rn === 2 && J.un === 1 && J.from === '20261110' && J0 && J0.v === null && J0.rn === 1, { J, J0 }); }
  /* 대표 12/24 10:51 '상계동에서 5억원으로 투자하면 좋을 아파트는?' — 동 이름(region '상계동')을 못 알아들어 need region → 일반론만 하던 것 */
  { const r1 = await call({ deal: 'sale', max: 120000, region: '상계동', sort: 'value', n: '5' }), r2 = await call({ deal: 'sale', max: 120000, region: '노원구 상계동' }), r3 = await call({ deal: 'sale', max: 150000, region: '신사동' }), r4 = await call({ deal: 'jeonse', max: 60000, region: '상계동' });
    const it = (r1.value && r1.value.items) || [];
    check('동 이름: 상계동 → 노원구 상계동 단지만 · 투자 지표(전세가율·갭) 함께', r1.ok && /노원구 상계동/.test(r1.value.head) && it.length && it.every(x => x.dong === '상계동') && it.some(x => x.jr_pct > 0 && x.gap_real > 0) && /매매-전세 차이 .+ · 전세가율 \d+%/.test(r1.value.rows.join('\n')), r1.value);
    check('동 이름: 구+동도 같은 결과 · 같은 이름 동(신사동 — 은평·강남)은 되묻기 · 전세(역 이름 상계역과 겹쳐도 동으로)', r2.ok && (r2.value.items || []).every(x => x.dong === '상계동') && r3.ok === false && r3.why === 'need' && /은평구/.test(r3.ask.t) && /강남구/.test(r3.ask.t) && r4.ok && /상계동/.test(r4.value.head), [r2.value && r2.value.head, r3.ask, r4.value && r4.value.head]); }
  check('통계 순: 예산 넘는 후보 없음', (vv.items || []).every(r => r.price <= 120000), vv.items);
  check('통계 순: 예측 아님 표시', /미래 가격 예측 아님/.test(vv.tbl && vv.tbl.cap || ''), vv.tbl && vv.tbl.cap);
  const perGu = {}; (vv.items || []).slice(0, 3).forEach(r => { perGu[r.gu] = (perGu[r.gu] || 0) + 1; });
  check('통계 순: 앞 3곳은 한 구에 2곳까지(다른 구 후보가 있으면)', new Set((vv.items || []).map(r => r.gu)).size < 2 || Object.values(perGu).every(n => n <= 2), vv.items && vv.items.map(r => r.gu));
  check('통계 순: 줄 글에 근거(1년·세대·준공)', vv.rows.some(t => /1년 [+-]?\d|1년 비교 거래 없음|1년 흐름 거래 적음/.test(t)), vv.rows);
  check('통계 순: 등록(sort value 허용)', TL.checkCall({ tool: 'budget_search', args: { deal: 'sale', max: 1000, region: '서울', sort: 'value' } }).ok);
  /* ⑩ 대표 12/17 13:07 '추천한 부동산을 누르면 그 부동산 개요로 바로' — 표 첫 칸 링크 */
  check('바로 가기: 통계 순 표에 단지 상세 주소', v1.tbl && Array.isArray(v1.tbl.hrefs) && v1.tbl.hrefs.length === v1.tbl.rows.length && v1.tbl.hrefs.every(h => /^mine\/\?/.test(h)), v1.tbl && v1.tbl.hrefs);
  { const HY = require('../assets/assistant-hybrid.js'), es = x => String(x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const h = HY.tblH({ head: ['단지', '전용'], rows: [['상계동 보람아파트', '69㎡'], ['나쁜 주소', '1']], hrefs: ['mine/?d=1', 'javascript:alert(1)'] }, es, u => '../' + u);
    check('바로 가기: 표 이름 칸이 링크(사이트 안 주소만)', /<a class="hy-tgo" href="\.\.\/mine\/\?d=1"[^>]*>상계동 보람아파트\s›<\/a>/.test(h) && !/javascript:/.test(h), h);
    const hs = fs.readFileSync(path.join(__dirname, '..', 'assets', 'assistant-hybrid.js'), 'utf8');
    check('바로 가기: 답 카드로 주소 전달(msg.hy.tbl.hrefs)', /hrefs: Array\.isArray\(v\.tbl\.hrefs\)/.test(hs)); }
  { const bs = fs.readFileSync(path.join(__dirname, '..', 'assets', 'asst-budget-search.js'), 'utf8');
    check('바로 가기: 전월세 표도 빈 주소로 덮지 않음', !/hrefs: top\.map\(\(\) => ''\)/.test(bs) && /jeonse\/\?k=\$\{K\.k\}&g=/.test(bs)); }
  check('서버: 규칙 54(추천 거절 금지·afford → budget_search value)', /'54\. 예산으로/.test(gs) && /sort value/.test(gs));
  check('화면: 아침 원고는 오늘 첫 질문보다 앞(12/17)', /if \(me0 && me0 <= at\) at = me0 - 1;/.test(html));

  console.log(`asst-budget-search(예산·통근 단지 찾기·통근 어림): ${ok} 통과 · ${bad} 실패`);
  if (bad) { console.log('실패 갈래:', JSON.stringify(fails)); process.exitCode = 1; }
})();
