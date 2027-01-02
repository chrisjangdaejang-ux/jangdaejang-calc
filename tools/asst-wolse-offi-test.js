/* 집 찾기 — 월세 오피스텔·빌라·원룸·아파트(대표 12/16 21:22 경쟁 AI 비교 '서울 월세 100만원 이하 오피스텔 추천해줘': 일반 AI 는 실제 후보 3곳을 표로,
   우리 실제 AI 시험 rival-v1 R001~R003 은 nomatch·ask_user 로 '후보를 확인하지 못했어요') + 21:33 '빌라도 찾아드릴까요?'(비슷한 다른 종류 단추·종류 차이 한 줄).
   ① 월세 인자 정리(max 에 넣은 월세 → rent_max) ② R001~R003 인자 모양 그대로 → 후보 표(nomatch·ask_user 아님)·월세 상한·역 반경·추천 순서
   ③ 답 재료(실제 계약·관리비·계약 체크·질문 하나·이런 경우에 적합) ④ 비슷한 다른 종류 단추(자료 있을 때만)·종류 차이 한 줄 ⑤ 근거 확인(월세 70·역 이름·통근 40분 가정)
   ⑥ 화면 혼합 경로(가짜 AI 창구 → 표·단추) ⑦ 서버 규칙 53·v159 ⑧ 경쟁 서비스 이름 없음
   자료: tools/fixtures/asst-wolse/ — jangdaejang-data 2026-12-16 공개 전월세 실거래 일부(오피스텔 7개 구·빌라·아파트·단독 영등포구, 서울 단지 위치 일부) + asst-budget 의 index·역 위치
   실행: node tools/asst-wolse-offi-test.js */
'use strict';
const fs = require('fs'), path = require('path');
const FB = p => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'asst-budget', p), 'utf8'));
const FW = p => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'asst-wolse', p), 'utf8'));
const TL = require('../assets/assistant-tools.js'), B = require('../assets/asst-budget-search.js'), TR = require('../assets/asst-transit.js'), M = require('../assets/mine-core.js');
const HYB = require('../assets/assistant-hybrid.js'), G = require('../assets/guide-core.js'), LG = require('../assets/llm-gateway.js');
let ok = 0, bad = 0;
const check = (n, c, d) => { if (c) ok++; else { bad++; console.log('실패: ' + n, d !== undefined ? JSON.stringify(d).slice(0, 600) : ''); } };
const ix = FB('index.json');
const loadNR = async (f, c) => { try { return c === 'index' ? FW('rent-index.json') : FW(f + '/' + c + '.json'); } catch (e) { return null; } };
const loadAux = async p => { try { return p === 's00_xy' ? FW('s00_xy.json') : FB(p + '.json'); } catch (e) { return null; } };
const mkE = over => Object.assign({ ix, M, loadSido: async s => FB(s + '.json').units, loadNR, loadAux }, over || {});
const call = (a, E) => TL.run({ id: 'w', tool: 'budget_search', args: a }, E || mkE());
const sgg = Object.keys(ix.sgg).map(c => { const g = ix.sgg[c], sd = ix.sido.find(x => x.name === g.sido) || {}; return { code: c, name: g.name, sido: g.sido, short: sd.short || '' }; }), sido = ix.sido.map(x => ({ name: x.name, short: x.short, id: x.id }));
const RIVAL = /(직방|다방|네이버\s*부동산|호갱노노|피터팬|부동산114|아실|ChatGPT|챗GPT)/;

(async () => {
  /* ① 월세 인자 정리 */
  const n1 = B.normArgs({ deal: 'wolse', max: 100, region: '서울', kind: 'offi', rent_max: 100 });
  check('인자: max = rent_max(100)이면 max 는 보증금이 아니라 실수 → 보증금 제한 없음', n1.max === 0 && n1.rent_max === 100 && n1._moved, n1);
  const n2 = B.normArgs({ deal: 'wolse', max: 80, region: '강남역' });
  check('인자: 월세만(max 80, rent_max 없음) → rent_max 80', n2.rent_max === 80 && !n2.max, n2);
  const n3 = B.normArgs({ deal: 'wolse', max: 1000, rent_max: 70 });
  check('인자: 보증금 1,000·월세 70 은 그대로', n3.max === 1000 && n3.rent_max === 70 && !n3._moved, n3);
  const n4 = B.normArgs({ deal: 'wolse', deposit_max: 2000, rent_max: 60 });
  check('인자: deposit_max → 보증금 상한', n4.max === 2000, n4);
  check('인자: 매매 큰 금액은 건드리지 않음', B.normArgs({ deal: 'sale', max: 100 }).max === 100);
  const AR = require('../assets/asst-rank.js');
  check('역 이름: 강남역·서울 강남역·여의도(생활권)는 역, 영등포구·서울은 지역', B.stationWord({ region: '강남역' }, AR, ix) === '강남' && B.stationWord({ region: '서울 강남역' }, AR, ix) === '강남' && B.stationWord({ region: '여의도' }, AR, ix) === '여의도' && !B.stationWord({ region: '영등포구' }, AR, ix) && !B.stationWord({ region: '서울' }, AR, ix));

  /* ② R001 '서울 월세 100만원 이하 오피스텔 추천해줘' — AI 가 실제로 만든 인자 그대로 */
  const r1 = await call({ deal: 'wolse', max: 100, region: '서울', kind: 'offi', rent_max: 100 });
  check('R001: 후보 표(nomatch 아님)·3곳', r1.ok && r1.value.items.length === 3 && r1.tbl.rows.length === 3, r1.why || r1.value);
  const it1 = r1.ok ? r1.value.items : [];
  check('R001: 월세 100만 원 이하·월세 계약(0 아님)·오피스텔', it1.every(x => x.rent > 0 && x.rent <= 100 && x.kind === '오피스텔'), it1.map(x => [x.name, x.rent]));
  check('R001: 머리말에 보증금 제한 없음·월세 100만 원 이하', r1.ok && /보증금 제한 없음 · 월세 100만 원 이하/.test(r1.value.head), r1.value && r1.value.head);
  check('R001: 서울 전체는 구 개수로 자르지 않음(대표 12/25 — 예전 5개 구) · 앞 3곳은 서로 다른 구', r1.ok && !r1.value.notes.some(t => /전체 대신/.test(t)) && new Set(it1.map(x => x.gu)).size === 3, [it1.map(x => x.gu), r1.value && r1.value.notes]);
  check('R001: 줄마다 실제 계약 건수·보증금·월세 범위·준공·가까운 역', r1.ok && r1.value.rows.every(t => /최근 12개월 조건에 맞는 실제 계약 \d+건 중간값/.test(t) && /보증금 [^·]+~/.test(t) && /년 준공/.test(t) && /역 도보 약 \d+분/.test(t)), r1.value && r1.value.rows);
  check('R001: 보증금을 말하지 않았으면 반전세(보증금 > 월세×240) 빼고 가정에 밝힘', r1.ok && it1.every(x => x.dep <= x.rent * 240) && r1.assume.some(t => /반전세/.test(t)) && r1.assume.some(t => /월세 100만 원은 월세 상한/.test(t)), [it1.map(x => [x.dep, x.rent]), r1.assume]);
  check('R001: 표 머리줄(건물·전용·보증금/월세·12개월 계약·가까운 역)·캡션 실제 계약 기준(광고 아님)', r1.ok && r1.tbl.head.join('|') === '건물|전용|보증금 / 월세|12개월 계약|가까운 역' && /실제 계약 기준\(광고 아님\)/.test(r1.tbl.cap), r1.tbl);

  /* ③ R002 '강남역 근처 월세 80만원 이하 원룸 오피스텔 있어?' — region 에 역 이름·max 에 월세 */
  const r2 = await call({ deal: 'wolse', max: 80, region: '강남역', kind: 'offi' });
  check('R002: 역 이름(강남역)으로 후보(need·nomatch 아님)', r2.ok && r2.value.items.length === 3, r2.why || r2.value);
  const it2 = r2.ok ? r2.value.items : [];
  check('R002: 월세 80만 원 이하', it2.every(x => x.rent > 0 && x.rent <= 80), it2.map(x => x.rent));
  check('R002: 모두 강남역 기준(가까운 역 강남역)·강남구·서초구', it2.every(x => x.station === '강남역' && /^(강남구|서초구)$/.test(x.gu)), it2.map(x => [x.gu, x.station]));
  /* 역 반경: 어림 위치(같은 동 가까운 지번 아파트) 1.5km 안 → 도보 분(우회 1.3배) 30분 넘지 않음, 전체 보기에서도 */
  const r2a = await call({ deal: 'wolse', max: 80, region: '강남역', kind: 'offi', n: 'all' });
  check('R002: 전체 보기도 모두 역 반경 안(도보 어림 ≤ 30분)·먼 곳 뺀 수 밝힘', r2a.ok && r2a.value.items.every(x => x.walk > 0 && x.walk <= TR.walkMin(1500)) && r2a.value.notes.some(t => /직선 1\.2km/.test(t)), r2a.value && r2a.value.items.map(x => x.walk));
  check('R002: 머리말 역 근처·어림 위치를 밝힘', r2.ok && /강남역 근처/.test(r2.value.head) && r2.value.notes.some(t => /어림/.test(t)) && r2.value.rows.every(t => /강남역 도보 약 \d+분\(어림\)/.test(t)), r2.value && [r2.value.head, r2.value.rows]);
  const r2s = await call({ deal: 'wolse', rent_max: 80, region: '서울', station: '강남역', kind: 'offi' });
  check('R002: station 인자로 줘도 같은 후보', r2s.ok && JSON.stringify(r2s.value.items.map(x => x.name)) === JSON.stringify(it2.map(x => x.name)), r2s.value && r2s.value.items.map(x => x.name));
  /* 추천 순서: 계약 적은 곳(참고용)은 뒤 · 역 가까운 순 단추 정렬 */
  check('R002: 추천 순 — 계약 적은 곳은 점수와 상관없이 뒤', r2a.ok && (() => { const L = r2a.value.items, k = L.findIndex(x => x.thin); return k < 0 || L.slice(k).every(x => x.thin); })());
  const rn = await call({ deal: 'wolse', rent_max: 80, region: '강남역', kind: 'offi', sort: 'near', n: '10' });
  check('정렬: 역 가까운 순', rn.ok && rn.value.items.filter(x => !x.thin).every((x, i, a) => i === 0 || a[i - 1].walk <= x.walk), rn.value && rn.value.items.map(x => x.walk));
  const rc = await call({ deal: 'wolse', rent_max: 80, region: '강남역', kind: 'offi', sort: 'cheap', n: '10' });
  check('정렬: 월세 낮은 순', rc.ok && rc.value.items.filter(x => !x.thin).every((x, i, a) => i === 0 || a[i - 1].rent <= x.rent), rc.value && rc.value.items.map(x => x.rent));
  const ra = await call({ deal: 'wolse', rent_max: 80, region: '강남역', kind: 'offi', sort: 'area', n: '10' });
  check('정렬: 넓은 면적 순', ra.ok && ra.value.items.filter(x => !x.thin).every((x, i, a) => i === 0 || a[i - 1].area >= x.area), ra.value && ra.value.items.map(x => x.area));
  check('추천 순: 1위는 계약이 활발(2건 이상)·조건 안', r2.ok && !it2[0].thin && it2[0].n12 >= 2);

  /* ④ R003 '보증금 1천에 월세 70 이하로 여의도 출퇴근 오피스텔' */
  const r3 = await call({ deal: 'wolse', max: 1000, rent_max: 70, region: '영등포구', kind: 'offi', commute_to: '여의도', commute_max: 40 });
  check('R003: 후보 표(ask_user·nomatch 아님)', r3.ok && r3.value.items.length === 3, r3.why || r3.value);
  const it3 = r3.ok ? r3.value.items : [];
  check('R003: 보증금 1,000만·월세 70만 이하·여의도역 40분 이내(추정)', it3.every(x => x.dep <= 1000 && x.rent <= 70 && x.commute > 0 && x.commute <= 40), it3.map(x => [x.dep, x.rent, x.commute]));
  check('R003: 표 통근(추정) 칸·통근 추정 가정', r3.ok && r3.tbl.head[4] === '통근(추정)' && r3.assume.some(t => /추정/.test(t)) && /여의도역까지 대중교통 40분 이내\(추정\)/.test(r3.value.head), r3.tbl && r3.tbl.head);

  /* ⑤ 답 재료: 이런 경우에 적합·실제 계약(광고 아님)·관리비·계약 체크·질문 하나 */
  for (const [nm, r] of [['R001', r1], ['R002', r2], ['R003', r3]]) {
    if (!r.ok) { check(nm + ': 결과 없음', false); continue; }
    const v = r.value;
    check(nm + ': 후보마다 "이런 경우에 적합" 한 줄(서로 다른 이유)', v.fit.length === 3 && v.fit.every(t => /이런 경우에 적합: /.test(t)) && new Set(v.fit.map(t => t.split('적합: ')[1])).size === 3, v.fit);
    check(nm + ': 실제 계약된 가격(광고 아님) 문구', /광고에 올라온 매물 가격이 아니라[^]*실제 계약/.test(v.tips[0]), v.tips[0]);
    check(nm + ': 관리비는 실거래에 없으니 계약 전 확인(오피스텔은 따로 나오는 경우가 많음)·숫자 없음', /관리비/.test(v.tips[1]) && /실거래 신고에는 관리비가 없어요/.test(v.tips[1]) && /오피스텔은 관리비가 월세와 따로/.test(v.tips[1]) && !/\d/.test(v.tips[1]), v.tips[1]);
    check(nm + ': 계약 체크(전입·확정일자·등기부 근저당·보증금 반환보증) 한 줄', /전입신고/.test(v.tips[2]) && /확정일자/.test(v.tips[2]) && /등기부/.test(v.tips[2]) && /근저당/.test(v.tips[2]) && /반환보증/.test(v.tips[2]), v.tips[2]);
    check(nm + ': 끝 질문은 하나(물음표·"?" 하나 이하, 한 문장)·관리비 포함 여부와 비슷한 종류 제안', (v.ask.match(/[?？]/g) || []).length <= 1 && v.ask.split(/(?<=[.?!])\s/).length === 1 && /관리비/.test(v.ask) && /빌라\(다세대\)도 함께 찾아 드릴게요/.test(v.ask), v.ask);
    check(nm + ': 경쟁 서비스·앱 이름 없음', !RIVAL.test(JSON.stringify(r)), nm);
  }
  check('R001·R002: 보증금을 말하지 않았으면 질문에 보증금 한도', /보증금은 최대 얼마까지/.test(r1.value.ask) && /보증금은 최대 얼마까지/.test(r2.value.ask));
  check('R003: 보증금을 이미 말했으면 보증금은 다시 묻지 않음', !/보증금/.test(r3.value.ask), r3.value.ask);

  /* ⑥ 비슷한 다른 종류(대표 12/16 21:33) */
  const q1 = r1.quick.map(q => q[1]);
  check('종류 단추: 오피스텔 → 빌라(다세대)·원룸(단독·다가구)·소형 아파트·전세 전환 안내', ['빌라(다세대)도 찾기', '원룸(단독·다가구)도 찾기', '소형 아파트도 찾기', '전세로 찾기(전환 안내)'].every(x => q1.indexOf(x) >= 0) && r1.quick.length <= 7, q1);
  check('종류 단추: 누르면 같은 조건(지역·월세)으로 그 종류를 다시 찾는 질문(~ 로 시작)', r1.quick.every(q => /^~/.test(q[0])) && /^~서울 월세 100만 원 이하 빌라\(다세대\)도 같은 조건으로 찾아 줘$/.test(r1.quick.find(q => q[1] === '빌라(다세대)도 찾기')[0]), r1.quick);
  check('종류 단추: 역 기준이면 역 그대로·보증금 조건도 그대로', /^~강남역 근처 월세 80만 원 이하 빌라/.test(r2.quick.find(q => /빌라/.test(q[1]))[0]) && /보증금 1,000만 원 이하 월세 70만 원 이하 빌라/.test(r3.quick.find(q => /빌라/.test(q[1]))[0]), [r2.quick, r3.quick]);
  check('종류 단추: 기존 [전체 보기]·[넓은 면적순]·[월세 낮은 순] 단추와 같은 모양', ['넓은 면적순', '월세 낮은 순'].every(x => q1.indexOf(x) >= 0) && q1.some(x => /^전체 \d+곳 보기$/.test(x)));
  const noRI = await call({ deal: 'wolse', rent_max: 100, region: '서울', kind: 'offi' }, mkE({ loadNR: async (f, c) => c === 'index' ? { sgg: { 11560: { k: { o: 10, v: 0, d: 0, a: 0 } }, 11500: { k: { o: 9 } }, 11620: { k: { o: 8 } }, 11380: { k: { o: 7 } }, 11545: { k: { o: 6 } } } } : loadNR(f, c) }));
  check('종류 단추: 그 종류 자료가 없는 구면 숨김(빌라·원룸·아파트 0건 → 단추 없음)', noRI.ok && !noRI.quick.some(q => /빌라|원룸|아파트/.test(q[1])) && !(noRI.value.also || []).length, noRI.quick);
  const noIdx = await call({ deal: 'wolse', rent_max: 100, region: '영등포구', kind: 'offi' }, mkE({ loadNR: async (f, c) => c === 'index' ? null : loadNR(f, c) }));
  check('종류 단추: 자료 목록을 못 받으면(확인 불가) 숨김', noIdx.ok && !noIdx.quick.some(q => /도 찾기$/.test(q[1])), noIdx.quick);
  check('종류 차이 한 줄: 오피스텔(업무시설·세금·대출)·빌라(넓은 경우·시세 확인 어려움) — 숫자 없음', r1.value.kindNote.length === 2 && /업무시설/.test(r1.value.kindNote[0]) && /세금·대출/.test(r1.value.kindNote[0]) && /빌라/.test(r1.value.kindNote[1]) && /더 넓은 경우가 많지만/.test(r1.value.kindNote[1]) && r1.value.kindNote.every(t => !/\d/.test(t)), r1.value.kindNote);
  check('종류 차이 한 줄: 네 종류 모두 있고 숫자 없음', ['offi', 'villa', 'house', 'apt'].every(k => B.KIND_NOTE[k] && !/\d/.test(B.KIND_NOTE[k])));
  /* 빌라·원룸·아파트 월세도 */
  const v1 = await call({ deal: 'wolse', rent_max: 100, region: '여의도', kind: 'villa' });
  check('빌라 월세: 여의도 생활권 → 여의도역 기준 후보·빌라 단추는 오피스텔·아파트', v1.ok && /여의도역 근처/.test(v1.value.head) && v1.value.items.every(x => x.rent <= 100) && v1.quick.some(q => q[1] === '오피스텔도 찾기') && !v1.quick.some(q => q[1] === '빌라(다세대)도 찾기'), v1.why || v1.quick);
  const h1 = await call({ deal: 'wolse', rent_max: 80, region: '영등포구', kind: 'house' });
  check('원룸(단독·다가구) 월세: 동 단위 3개월 중간값이라고 밝힘·선순위 보증금 안내', h1.ok && h1.value.items.every(x => x.rent <= 80) && h1.value.notes.some(t => /동·면적대별/.test(t)) && /선순위 보증금/.test(h1.value.tips[2]), h1.why || h1.value);
  const a1 = await call({ deal: 'wolse', rent_max: 300, region: '영등포구', kind: 'apt' });
  check('아파트 월세: 단지 좌표로(어림 아님)·아파트 단추는 빌라·오피스텔', a1.ok && a1.value.items.every(x => x.rent <= 300 && !x.approx) && a1.quick.some(q => q[1] === '빌라(다세대)도 찾기') && a1.quick.some(q => q[1] === '오피스텔도 찾기'), a1.why || a1.value);
  const j1 = await call({ deal: 'jeonse', max: 30000, region: '강남역', kind: 'offi' });
  check('오피스텔 전세: 역 기준·전세 3억 이하·월세로 찾기 단추', j1.ok ? j1.value.items.every(x => x.dep <= 30000 && x.rent === 0) && j1.quick.some(q => q[1] === '월세로 찾기') : j1.why === 'nomatch', j1.why || j1.value);
  const nm = await call({ deal: 'wolse', rent_max: 10, max: 100, region: '강남역', kind: 'offi' });
  check('없음: 월세 10만·보증금 100만이면 정직하게 nomatch + 조건 풀기·다른 종류 안내·종류 단추', !nm.ok && nm.why === 'nomatch' && /찾지 못했어요/.test(nm.value.head) && /다른 종류/.test(nm.value.next) && Array.isArray(nm.quick) && nm.quick.some(q => /빌라/.test(q[1])), nm);
  const nst = await call({ deal: 'wolse', rent_max: 80, region: '아무개마을역', kind: 'offi' });
  check('없음: 모르는 역 이름 → 지역·역 되묻기', !nst.ok && nst.why === 'need' && nst.need[0] === 'region', nst);
  const nd = await call({ deal: 'wolse', rent_max: 80, region: '강남역', kind: 'offi' }, mkE({ loadNR: async () => null }));
  check('없음: 전월세 자료를 못 받으면 nodata(지어내지 않음)', !nd.ok && nd.why === 'nodata', nd);

  /* ⑦ 근거 확인(groundArgs) */
  const GX = { today: '2026-12-16', G, ex: { sgg, sido } };
  const ga = (a, t) => HYB.groundArgs('budget_search', a, [t], [], GX);
  check('근거: R001 인자 통과', ga({ deal: 'wolse', max: 100, region: '서울', kind: 'offi', rent_max: 100 }, '서울 월세 100만원 이하 오피스텔 추천해줘').miss.length === 0);
  check('근거: R002 역 이름(region·station)·월세 80 통과', ga({ deal: 'wolse', rent_max: 80, region: '강남역', kind: 'offi' }, '강남역 근처 월세 80만원 이하 원룸 오피스텔 있어?').miss.length === 0 && ga({ deal: 'wolse', rent_max: 80, region: '서울', station: '강남역', kind: 'offi' }, '강남역 근처 월세 80만원 이하 원룸 오피스텔 있어?').miss.length === 0);
  const g3 = ga({ deal: 'wolse', max: 1000, rent_max: 70, region: '영등포구', kind: 'offi', commute_to: '여의도', commute_max: 120 }, '보증금 1천에 월세 70 이하로 여의도 출퇴근 오피스텔');
  check('근거: R003 단위 없는 월세 70·보증금 1천·여의도→영등포구 통과, 말 안 한 통근 120분만 막힘', JSON.stringify(g3.miss) === '["commute_max"]' && g3.args.rent_max === 70 && g3.args.max === 1000 && g3.args.region === '영등포구', g3);
  check('근거: 말하지 않은 월세 숫자는 계속 막음', ga({ deal: 'wolse', rent_max: 90, region: '서울', kind: 'offi' }, '서울 월세 100만원 이하 오피스텔 추천해줘').miss.indexOf('rent_max') >= 0);
  check('근거: 말하지 않은 역은 막음', ga({ deal: 'wolse', rent_max: 100, region: '서울', station: '선릉역', kind: 'offi' }, '서울 월세 100만원 이하 오피스텔 추천해줘').miss.indexOf('station') >= 0);

  /* ⑧ 화면 혼합 경로: 가짜 AI 창구가 R003 인자(통근 120분 지어냄)로 부름 → 되묻지 않고 40분 가정 → 표·단추 */
  const E = Object.assign(require('./assistant-eval/run.js').envOf(), { ix, M, loadNR, loadAux, loadSido: async s => FB(s + '.json').units, G, sggList: sgg, sidoList: sido });
  const mkGw = calls => ({ cfg: { on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678' }, adapter: () => ({ ready: () => true }), state: { srvLive: true, live: true },
    chat: async (req, cb) => { const results = []; for (const c of calls) results.push({ tool: c.name, args: c.args, r: await cb(c.name, c.args) }); return { ok: true, text: '실제 계약된 곳을 찾았어요.', results, won: 0.3, tier: 'luna', model: 'gpt-6-luna', rounds: 2 }; } });
  const hy = async (q, calls) => HYB.create({ gw: mkGw(calls), E }).handle(q, null, { live: true, first: 1, turns: [], users: [] });
  const o3 = await hy('보증금 1천에 월세 70 이하로 여의도 출퇴근 오피스텔', [{ name: 'budget_search', args: { deal: 'wolse', max: 1000, rent_max: 70, region: '영등포구', kind: 'offi', commute_to: '여의도', commute_max: 120 } }]);
  const t3 = o3 && o3.trace && o3.trace.res && o3.trace.res[0];
  check('화면: R003 통근 시간 미언급 → ask_user 아니고 40분 가정으로 후보', t3 && t3.r && t3.r.ok && /대중교통 40분 이내로 가정/.test(t3.r.assumed || '') && t3.r.value.items.every(x => x.commute <= 40), t3 && t3.r && [t3.r.why, t3.r.assumed]);
  const m3 = o3 && o3.msgs && o3.msgs[0] && o3.msgs[0].hy;
  check('화면: 답에 추천 표와 단추(최대 7개 — 순서 바꾸기·비슷한 종류)', m3 && m3.tbl && m3.tbl.rows.length === 3 && m3.quick && m3.quick.length > 4 && m3.quick.length <= 7 && m3.quick.some(q => /빌라/.test(q[1])), m3 && [m3.tbl, m3.quick]);
  const o1 = await hy('서울 월세 100만원 이하 오피스텔 추천해줘', [{ name: 'budget_search', args: { deal: 'wolse', max: 100, region: '서울', kind: 'offi', rent_max: 100 } }]);
  const m1 = o1 && o1.msgs && o1.msgs[0] && o1.msgs[0].hy, t1 = o1 && o1.trace && o1.trace.res && o1.trace.res[0];
  check('화면: R001 그대로 → 표(nomatch 아님)', t1 && t1.r && t1.r.ok && m1 && m1.tbl && m1.tbl.rows.length === 3, t1 && t1.r && t1.r.why);
  const esc = x => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'), html = HYB.html(m1, { esc, href: x => x, row: 1 });
  check('화면: 표·단추 그림(html)', /hy-t/.test(html) && /data-qv="~서울 월세 100만 원 이하 빌라/.test(html), String(html).slice(0, 300));
  /* nonres_rank 오피스텔·빌라도 비슷한 종류 단추 */
  const nrX = villa => mkE({ loadAux: async p => (p === 'tx/offi/11560' ? { y: { 2026: 2 }, at: 'r2', to: '20261120' } : p === 'tx/villa/11560' ? (villa ? { y: { 2026: 9 }, at: 'r2', to: '20261120' } : { y: {}, at: 'r2', to: '' }) : null), getBin: async () => require('zlib').gzipSync(JSON.stringify({ r: [[20261101, '여의도동', '1', '가', 30, 3, 30000, 0], [20261120, '여의도동', '2', '나', 40, 5, 45000, 1]] })) });
  const nr1 = await TL.run({ id: 'n', tool: 'nonres_rank', args: { kind: 'offi', region: '영등포구' } }, nrX(1));
  check('nonres_rank 오피스텔: 빌라(다세대)도 보기 단추·종류 차이 한 줄', nr1.ok && /4억 5,000만/.test(nr1.value.rows[0]) && nr1.quick && nr1.quick.some(q => q[1] === '빌라(다세대)도 보기') && /업무시설/.test((nr1.value.kindNote || [])[0] || ''), nr1);
  require('../assets/trade-list.js').TXC && Object.keys(require('../assets/trade-list.js').TXC).forEach(k => delete require('../assets/trade-list.js').TXC[k]);
  const nr2 = await TL.run({ id: 'n', tool: 'nonres_rank', args: { kind: 'offi', region: '영등포구' } }, nrX(0));
  check('nonres_rank: 빌라 거래가 없으면 빌라 단추 숨김', nr2.ok && !(nr2.quick || []).some(q => /빌라/.test(q[1])), nr2.quick);
  check('화면: 집 찾기 표가 없을 때 nonres_rank 의 종류 단추를 답에 붙임', /x\.tool === 'nonres_rank'\) && x\.r && Array\.isArray\(x\.r\.quick\)/.test(fs.readFileSync(path.join(__dirname, '../assets/assistant-hybrid.js'), 'utf8')));

  /* ⑨ 도구 설명·서버 규칙·버전 */
  const def = LG.toolDefs(TL).find(x => x.name === 'budget_search');
  check('도구 설명: 600자 안·rent_max·deposit_max·station·house·fit·tips·ask', def && def.description.length <= 600 && /rent_max/.test(def.description) && /deposit_max/.test(def.description) && /station/.test(def.description) && /house/.test(def.description) && /fit/.test(def.description) && /tips/.test(def.description) && /ask/.test(def.description), def && def.description.length);
  check('도구 인자: station·deposit_max·kind house 허용, max 는 선택', TL.checkCall({ id: 'a', tool: 'budget_search', args: { deal: 'wolse', rent_max: 80, region: '서울', station: '강남역', kind: 'house', deposit_max: 1000 } }).ok);
  const gs = fs.readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8');
  const r53 = (/\n  '53\. [^\n]*/.exec(gs) || [''])[0];
  check('서버: 규칙 53 — rent_max·deposit_max·station·이런 경우에 적합·실제 계약·관리비·계약 체크·종류 차이·질문 하나에 비슷한 종류 제안·경쟁 서비스 이름 금지', /budget_search/.test(r53) && /rent_max/.test(r53) && /deposit_max/.test(r53) && /station/.test(r53) && /이런 경우에 적합/.test(r53) && /실제 계약된 가격/.test(r53) && /관리비/.test(r53) && /전입신고·확정일자·등기부 근저당·보증금 반환보증/.test(r53) && /kindNote/.test(r53) && /빌라도 찾아드릴까요/.test(r53) && /질문 하나/.test(r53) && /다른 부동산 앱·서비스 이름은 쓰지 않는다/.test(r53), r53.slice(0, 200));
  check('서버: SERVER_VERSION v159·v159 요약이 v158 위', /const SERVER_VERSION = 'v(?:1(?:59|[6-9]\d)|[2-9]\d\d)';/.test(gs) && gs.indexOf('v159 변경 요약') > 0 && gs.indexOf('v159 변경 요약') < gs.indexOf('v158 변경 요약'));
  check('서버 규칙·화면 문구에 경쟁 서비스 이름 없음', !RIVAL.test(r53) && !RIVAL.test(fs.readFileSync(path.join(__dirname, '../assets/asst-budget-search.js'), 'utf8')));
  const page = fs.readFileSync(path.join(__dirname, '../assistant/index.html'), 'utf8');
  check('화면: 자료 창구가 단독·다가구 전월세(rent/d)를 받음', /rent\\\/o\|rent\\\/d\)\$/.test(page));

  console.log(`asst-wolse-offi(월세 오피스텔·빌라·원룸 집 찾기·비슷한 종류): ${ok} 통과 · ${bad} 실패`);
  if (bad) process.exitCode = 1;
})();
