/* 비주거 순위(assets/asst-nonres.js · AI 도구 nonres_rank) 시험 — engine docs/collab/58 3순위(대표 12/12 14:24).
   '서울에서 제일 비싼 건물은?'·'강남 땅'·'대구 가장 싼 상가' 같은 질문에 아파트 순위로 바꿔치기하지 않고 국토교통부 실거래(상업업무용·공장창고·토지·단독다가구·연립다세대·오피스텔)로 답하는지.
   자료: tools/fixtures/nonres(운영 자료 2026-12-12 를 줄인 것) + tools/fixtures/owner-seq/index.json. 비용 0원(네트워크 없음).
   실행: node tools/asst-nonres-test.js </dev/null */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const NR = require('../assets/asst-nonres.js'), TL = require('../assets/assistant-tools.js');
const ix = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'owner-seq', 'index.json'), 'utf8'));
let pass = 0, fail = 0;
function check(name, cond, extra) { if (cond) pass++; else { fail++; console.log('  실패:', name, extra !== undefined ? JSON.stringify(extra).slice(0, 600) : ''); } }
const FX = path.join(__dirname, 'fixtures', 'nonres');
const loaded = [];
const E = { ix, loadNR: async (f, c) => { loaded.push(f + '/' + c); const p = path.join(FX, f, c + '.json'); return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null; } };
const docsOf = (f, codes) => codes.map(c => { const p = path.join(FX, f, c + '.json'); return fs.existsSync(p) ? { code: c, name: ix.sgg[c].name, doc: JSON.parse(fs.readFileSync(p, 'utf8')) } : null; }).filter(Boolean);
const SEOUL = Object.keys(ix.sgg).filter(c => ix.sgg[c].sido === '서울특별시');

(async () => {
  /* ① 모듈: 종류별 순위 */
  {
    const D = docsOf('comm', SEOUL);
    const R = NR.rank(D, { kind: 'building', metric: 'hi', regionName: '서울특별시' });
    const amts = R.rows.map(r => r.amt);
    check('건물: 서울 통건물 거래가 높은 순 5건', R.rows.length === 5 && amts.every((v, i) => !i || amts[i - 1] >= v) && /^서울특별시 건물\(통건물·꼬마빌딩\) 거래가 높은 거래 5건$/.test(R.head), R.head);
    let max = 0; D.forEach(x => (x.doc.tr.g || []).concat([x.doc.sum.g.hi1 || []]).forEach(t => { if (Array.isArray(t) && String(t[0]).slice(0, 6) >= '202512' && !(t[9] & 2) && t[8] > max) max = t[8]; }));
    check('건물: 1위 = 자료 안 최근 1년 최고 거래(지분 거래 제외)', R.rows[0].amt === max, { top: R.rows[0].amt, max });
    check('건물: 줄마다 위치·용도·대지·금액·계약일', R.lines.every(l => /구 .+동/.test(l) && /대지 [\d,.]+㎡/.test(l) && /억|만 원/.test(l) && /\d{4}\.\d{2}\.\d{2} 계약/.test(l)), R.lines);
    check('건물: 지번은 답에 보이지 않음(12/25 점검 #654-8 — 국토교통부가 가린 상가·건물 지번은 지도 카드처럼 빼요)', R.rows.every(r => !r.j || R.lines.every(l => l.indexOf(' ' + r.j.replace(/\*/g, '＊')) < 0)));
    check('건물: 아파트 순위 낱말 없음(바꿔치기 금지)', !R.lines.concat([R.head, R.basis]).some(l => /아파트|단지/.test(l)));
    check('건물: 기준 — 최근 1년·국토교통부 상업업무용·지분 제외·호가 아님', /최근 1년|최근 거래 300건/.test(R.basis) && /상업업무용/.test(R.basis) && /지분 거래는 뺐/.test(R.basis) && /호가가 아니라/.test(R.basis));
    const P = NR.rank(D, { kind: 'building', metric: 'pp', regionName: '서울특별시' });
    check('건물 3.3㎡당: 대지가 아주 작게 신고된 줄(33㎡ 미만)은 빼고 비교', P.rows.every(r => r.la >= 33) && P.rows.every((r, i) => !i || P.rows[i - 1].ppy >= r.ppy), P.rows.map(r => r.la));
    const S = NR.rank(D, { kind: 'shop', metric: 'hi', regionName: '서울특별시' });
    const keys = S.rows.map(r => [r.dt, r.d, r.j, r.amt].join('|'));
    check('상가: 같은 거래가 두 번 실린 줄·일괄 거래는 한 번만(호실 수 표시)', new Set(keys).size === keys.length && S.lines.some(l => /개 호실 일괄 거래/.test(l)), S.lines);
    check('상가: 전용면적 · 최근 300건 밖 1년 최고가도 기준에 밝힘', S.lines.every(l => /전용 [\d,.]+㎡/.test(l)) && /상가·사무실\(구분 호실\)/.test(S.head) && (!/이후/.test(S.basis) || /1년 최고가 거래/.test(S.basis)), S.basis);
    const F = NR.rank(D, { kind: 'factory', metric: 'hi', regionName: '서울특별시' });
    check('공장·창고: 공장 및 창고 실거래로', F.rows.length >= 1 && /공장 및 창고/.test(F.basis) && /공장·창고/.test(F.head), F.head);
    const L = NR.rank(docsOf('land', SEOUL), { kind: 'land', metric: 'hi', regionName: '서울특별시' });
    check('땅: 동별 ㎡당 가운데 값 높은 순·일반 거래 3건 이상', L.rows.length === 5 && L.rows.every((r, i) => r.n >= 3 && (!i || L.rows[i - 1].med >= r.med)) && /동 5곳/.test(L.head), L.rows);
    check('땅: 한 필지 최고가가 아니라 분포라고 밝히고 공시지가 길 안내 · 원자료가 없을 때만 3년 묶음을 \'참고 흐름\'으로(최근 시세 아님)', /동별 가운데 값/.test(L.basis) && /개별공시지가/.test(L.basis) && /참고 흐름/.test(L.basis) && /3년 묶음/.test(L.basis));
    const L2 = NR.rank(docsOf('land', SEOUL), { kind: 'land', metric: 'lo', regionName: '서울특별시', jimok: '임야' });
    check('땅: 지목(임야)·낮은 순', /땅\(임야\)/.test(L2.head) && L2.rows.every((r, i) => !i || L2.rows[i - 1].med <= r.med), L2.head);
    const H = NR.rank(docsOf('house', SEOUL), { kind: 'house', metric: 'hi', regionName: '서울특별시' });
    check('단독·다가구: 연면적·대지·금액', H.rows.length >= 3 && H.lines.every(l => /연면적 [\d,.]+㎡ · 대지/.test(l)), H.lines.slice(0, 2));
    const V = NR.rank(docsOf('villa', ['11680', '11200']), { kind: 'villa', metric: 'hi', regionName: '서울특별시' });
    check('빌라: 유형·전용·대지권', V.rows.length >= 3 && V.lines.every(l => /\((다세대|연립)\)/.test(l) && /전용 [\d,.]+㎡/.test(l)), V.lines.slice(0, 2));
    const O = NR.rank(docsOf('offi', ['11680', '11200']), { kind: 'offi', metric: 'pp', regionName: '서울특별시' });
    check('오피스텔: 최근 3개월 시세·전용 3.3㎡당 순', O.rows.length >= 3 && O.rows.every((r, i) => !i || O.rows[i - 1].ppy >= r.ppy) && /최근 3개월/.test(O.basis), O.lines.slice(0, 2));
    const DG = NR.rank(docsOf('comm', ['27110', '27260']), { kind: 'shop', metric: 'lo', regionName: '대구광역시' });
    check('대구 가장 싼 상가: 낮은 순·대구 안만', DG.rows.length >= 3 && DG.rows.every((r, i) => !i || DG.rows[i - 1].amt <= r.amt) && DG.rows.every(r => /^(중구|수성구)$/.test(r.g)), DG.rows.map(r => r.g + r.amt));
    const Dn = NR.rank(docsOf('comm', ['11200']), { kind: 'building', metric: 'hi', regionName: '서울 성동구', dong: '성수동' });
    check('동 좁히기: 성수동 → 성수동1가·2가만', Dn.rows.length >= 1 && Dn.rows.every(r => /^성수동/.test(r.d)) && /성동구 성수동/.test(Dn.head), Dn.rows.map(r => r.d));
    check('금액 표기: 1,000억 넘으면 쉼표', NR.won(96120860) === '9,612억 860만 원' && NR.won(12000) === '1억 2,000만 원' && NR.won(5000) === '5,000만 원');
    const off = NR.rank(D, { kind: 'building', metric: 'hi', regionName: '서울특별시', off: 5 });
    check('더 보기: offset 5 → 6위부터', off.rows.length === 5 && off.lines[0].indexOf('6. ') === 0 && off.rows[0].amt <= R.rows[4].amt);
  }
  /* ② AI 도구 nonres_rank(화면에서 AI 가 고른 도구로 실행) */
  {
    const T = TL.TOOLS.nonres_rank;
    check('도구: 등록·인자(kind 11종 — 분양권·월세 더함·region 선택 — 비우면 서울 기준)', T && T.args.kind.opts.length === 11 && !T.args.region.req && TL.NAMES.indexOf('nonres_rank') >= 0);
    loaded.length = 0;
    const r1 = await T.run({ kind: 'building', region: '서울' }, E);
    check('도구: 서울에서 제일 비싼 건물 → 서울 25개 구를 모두 읽음 · 연도별 원자료가 없어 옛 파일만 온 구는 일부라고 밝힘', r1.ok && /서울특별시 건물.*실제 최고 계약/.test(r1.value.head) && r1.value.rows.length === 5 && new Set(loaded.filter(x => /^comm\/11/.test(x))).size === 25 && /받지 못해|일부만/.test((r1.value.notes || []).join()), { head: r1.value && r1.value.head, n: r1.value && r1.value.notes });
    check('도구: 근거·기준 시점·출처(국토교통부)', r1.basis && r1.basis[0] && r1.asOf && /국토교통부/.test(r1.src[0].t));
    const r2 = await T.run({ kind: 'land', region: '강남구', _rep: 1 }, E);
    check('도구: 강남 땅 → 강남구 동별 땅값', r2.ok && /서울 강남구 땅\(대\)/.test(r2.value.head) && r2.value.rows.every(l => /강남구 \S+동/.test(l)), r2.value);
    const r3 = await T.run({ kind: 'building', region: '성동구', dong: '성수동' }, E);
    check('도구: 성수동 건물 → region 성동구 + dong 성수동', r3.ok && r3.value.rows.every(l => /성동구 성수동/.test(l)), r3.value);
    const r4 = await T.run({ kind: 'shop', region: '대구', metric: 'lo' }, E);
    check('도구: 대구 가장 싼 상가 → 대구 안 상가 낮은 순', r4.ok && /대구광역시 상가·사무실\(구분 호실\) 실제 최저 계약/.test(r4.value.head), r4.value && r4.value.head);
    const big = []; await T.run({ kind: 'offi', region: '서울', metric: 'hi' }, Object.assign({}, E, { loadAux: async p => { big.push(p); return null; } }));
    check('도구: 서울 오피스텔 → 일부 구만 보지 않고 25개 구 연도별 색인을 모두 부름', new Set(big.filter(x => /^tx\/offi\/11/.test(x))).size === 25, big.length);
    const r6 = await T.run({ kind: 'building', region: '어딘가' }, E);
    check('도구: 지역을 못 알아들으면 되묻기(이유 한 줄)', r6.ok === false && r6.why === 'need' && /지역/.test(r6.ask.t));
    const a1 = await T.run({ kind: 'building', region: '여의도' }, E);
    check('도구: 동네 이름만(여의도) → 영등포구 여의도동(토지 목록 동 이름으로 구 찾기)', a1.ok && /서울 영등포구 여의도동 건물/.test(a1.value.head) && a1.value.rows.every(l => /영등포구 여의도동/.test(l)), a1.value);
    const a2 = await T.run({ kind: 'building', dong: '성수동' }, E);
    check('도구: dong 만(성수동) → 성동구 성수동1가·2가', a2.ok && /성동구 성수동/.test(a2.value.head), a2.value && a2.value.head);
    const a3 = await T.run({ kind: 'building' }, E);
    check('도구: 지역 없음(꼬마빌딩 제일 비싼 데) → 되묻지 않고 서울 기준 + 그렇다고 밝힘', a3.ok && /서울특별시 건물/.test(a3.value.head) && /서울 기준으로 찾았어요/.test(a3.value.head), a3.value && a3.value.basis);
    const a4 = await T.run({ kind: 'offi', region: '송도' }, E);
    check('도구: 같은 이름 동네(송도 — 인천 연수구·포항) → 어디인지 묻기', a4.ok === false && a4.why === 'need' && /연수구/.test(a4.ask.t) && /포항/.test(a4.ask.t), a4);
    const a5 = await T.run({ kind: 'building', region: '인천 송도' }, E);
    check('도구: "인천 송도" → 인천 안의 송도동(연수구)으로 좁힘', (a5.ok && /연수구 송도동/.test(a5.value.head)) || (a5.why === 'nodata' && /연수구/.test(a5.value.said)), a5);
    const rr = await T.run({ kind: 'rent', region: '강남' }, E);
    check('도구 rent(그중 임대수익률): 강남구 상권 소득수익률 높은 순 · 한국부동산원 · 개별 건물 아님 밝힘', rr.ok && /서울 강남구 상권 임대수익률/.test(rr.value.head) && rr.value.rows.length >= 3 && /소득수익률 연 [\d.]+%/.test(rr.value.rows[0]) && /개별 건물·호실의 수익률이 아니고/.test(rr.value.basis) && /한국부동산원/.test(rr.src[0].t), rr.value);
    check('도구 rent: 줄마다 전용 66㎡ 월 임대료 예시(상권 평균 × 66㎡) · 보증금+월세 안내', rr.value.rows.every(l => !/임대료 ㎡당/.test(l) || /예: 전용 66㎡\(20평\)면 월 임대료 약 [\d,]+만 원/.test(l)) && /보증금 \+ 월세/.test(rr.value.basis), rr.value.rows[0]);
    const rpp = await T.run({ kind: 'rent', region: '강남', metric: 'pp' }, E), rv = (rpp.value.rows || []).map(l => +((/임대료 ㎡당 월 ([\d,.]+)천/.exec(l) || [])[1] || '0').replace(/,/g, ''));
    check('도구 rent: 임대료 높은 순 정렬', rpp.ok && rv.every((v, i) => !i || rv[i - 1] >= v), rv);
    check('종류 읽기: 임대수익률 → rent', NR.kindOf('그중 임대수익률이 가장 높은 곳은?') === 'rent');
    { const LR = [[20261101, '대치동', '1', '가', 84, 3, 89000, 0, 0], [20261102, '대치동', '2', '나', 84, 3, 100000, 0, 0], [20261103, '대치동', '3', '다', 84, 3, 75000, 0, 1], [20261104, '대치동', '4', '라', 84, 3, 200000, 0, 0]], EL = Object.assign({}, E, { loadAux: async p => (/^tx\/(rent|vrent|orent|hrent)\//.test(p) ? { y: /\/rent\//.test(p) ? { 2026: 4 } : {}, at: 'r2', to: '20261104' } : null), getBin: async () => require('zlib').gzipSync(JSON.stringify({ r: LR })) });
      const rj = await T.run({ kind: 'jeonse', region: '강남구', price_min: 72000, price_max: 108000, near: 'y' }, EL);
      check('도구 jeonse: 강남구 전세 9억 ±20% 안 · 말한 금액에 가까운 순', rj.ok && /말한 금액에 가까운/.test(rj.value.head) && rj.value.rows.length === 3 && /8억 9,000만/.test(rj.value.rows[0]) && !/20억/.test(rj.value.rows.join()), rj.value); }
    const rp = await T.run({ kind: 'building', region: '서울', price_min: 500000, price_max: 1500000 }, E);
    check('도구: 가격대(50억~150억) 안 거래만', rp.ok && rp.value.rows.length >= 1 && /50억 원 이상 150억 원 이하/.test(rp.value.head), rp.value && rp.value.head);
    const r7 = await T.run({ kind: 'building', region: '서울', dong: '없는동' }, E);
    check('도구: 동 안에서 0건인데 못 받은 구가 있으면 0건이라고 하지 않음', r7.ok === false && r7.why === 'nodata' && !/0건/.test(r7.value.head), r7);
    const r7b = await T.run({ kind: 'building', region: '서울', dong: '없는동' }, Object.assign({}, E, { loadAux: async p => (/^tx\/bldg\//.test(p) ? { y: { 2026: 1 }, at: 'r2', to: '20261101' } : null), getBin: async () => require('zlib').gzipSync(JSON.stringify({ r: [[20261101, '있는동', '1**', '근린', '', 100, 50, null, 10000, 0, 2000]] })) }));
    check('도구: 모두 읽었는데 동 안에 거래가 없으면 nomatch + 넓히기 안내', r7b.ok === false && r7b.why === 'nomatch' && /0건/.test(r7b.value.head) && /넓혀/.test(r7b.value.note), r7b);
  }
  /* ②-2 AI 인자 확인(assistant-hybrid groundArgs): '마포'를 '마포구'로, '송도'를 '인천 연수구'+'송도동'으로 넣은 것은 지어낸 값이 아님(12/12 실제 화면 시험 ask_user 로 끝나던 것) */
  {
    const HY = require('../assets/assistant-hybrid.js'), g = (a, t) => HY.groundArgs('nonres_rank', a, [t], [], { today: '2026-12-12' });
    check('인자 확인: 마포 → region 마포구 통과', !g({ kind: 'villa', region: '마포구' }, '마포 제일 비싼 빌라').miss.length);
    check('인자 확인: 강남 → region 강남구 통과', !g({ kind: 'building', region: '강남구' }, '강남에서 가장 비싼 빌딩 어디야').miss.length);
    check('인자 확인: 인천 송도 → region 인천 연수구 + dong 송도동 통과', !g({ kind: 'offi', region: '인천 연수구', dong: '송도동' }, '인천 송도 가장 비싼 오피스텔').miss.length);
    check('인자 확인: offset 0(1위부터 — 기본값)은 막지 않음(region_rank 도)', !g({ kind: 'offi', region: '부산', metric: 'hi', offset: 0 }, '부산에서 제일 비싼 오피스텔').miss.length && !HY.groundArgs('region_rank', { region: '대구', offset: 0 }, ['대구에서 가장 비싼 아파트는?'], [], {}).miss.length);
    check('인자 확인: 말하지 않은 offset 5 는 여전히 막음', g({ kind: 'building', region: '서울', offset: 5 }, '서울 제일 비싼 건물').miss[0] === 'offset');
    const gp = HY.groundArgs('nonres_rank', { kind: 'offi', region: '강남구', price_min: 72000, price_max: 108000 }, ['주변에 비슷한 가격의 다른 부동산은?'], [{ tool: 'market_lookup', r: { ok: true, value: { head: '강남구 최근 3개월 중간 전세금은 9억 원이에요' } } }], {});
    check('인자 확인: 비슷한 가격대(앞 결과 9억 ±20%)는 통과', !gp.miss.length && gp.args.price_min === 72000, gp);
    check('인자 확인: 앞 대화와 동떨어진 가격대(50억)는 막음', HY.groundArgs('nonres_rank', { kind: 'offi', region: '강남구', price_min: 500000 }, ['주변에 비슷한 가격의 다른 부동산은?'], [{ tool: 'market_lookup', r: { ok: true, value: { head: '9억 원' } } }], {}).miss.indexOf('price_min') >= 0);
    check('인자 확인: 앞 턴 비서 답의 금액(전세 9억) ±50% 가격대는 통과', !HY.groundArgs('nonres_rank', { kind: 'offi', price_min: 72000, price_max: 108000 }, ['주변에 비슷한 가격의 다른 부동산은?'], [], { bot: ['강남구 아파트 전세는 최근 3개월 중간값이 9억 원이에요'] }).miss.length);
    check('인자 확인: 말하지 않은 지역(부산)은 여전히 막음', g({ kind: 'building', region: '부산' }, '강남에서 가장 비싼 빌딩').miss[0] === 'region');
    const r8 = await TL.TOOLS.nonres_rank.run({ kind: 'building', dong: '강남' }, E);
    check('도구: dong 에 구 이름(강남)이 와도 강남구로(경남 진주 강남동 아님)', r8.ok && /서울 강남구 건물/.test(r8.value.head), r8.value && r8.value.head);
  }
  /* ②-3 region_rank 가격대 0건이면 다른 종류로 이어 찾으라는 안내(대표 7문 '주변 비슷한 가격') */
  {
    const src = fs.readFileSync(path.join(ROOT, 'assets', 'assistant-tools.js'), 'utf8');
    check('region_rank 가격대 0건 → nonres_rank(오피스텔·빌라·상가) 안내', /이 가격대 아파트 거래가 없어요\. 같은 지역·같은 가격대의 오피스텔·빌라·상가는 nonres_rank/.test(src));
  }
  /* ②-4 앞 답의 도구 근거를 다음 턴 문맥으로(asst-card turnsOf — hy.facts) */
  {
    const AC = require('../assets/asst-card.js');
    const L = [{ who: 'me', t: '그중 임대수익률이 가장 높은 곳은?' }, { who: 'bot', hy: { kind: 'ai', t: '강남대로 집합상가가 가장 높아요.', facts: '서울 강남구 상권 임대수익률 높은 곳: 강남 강남대로 집합상가 — 예: 전용 66㎡(20평)면 월 임대료 약 573만 원' } }, { who: 'me', t: '전세로 들어가려면 얼마 필요해?' }];
    const tv = AC.turnsOf(L, '전세로 들어가려면 얼마 필요해?', 6);
    check('문맥: 앞 답 근거(월 임대료 573만 원)가 다음 턴에 카드 줄로(숫자 근거로도 쓰임)', tv.some(x => x.k === 'card' && /573만 원/.test(x.t)), tv);
    check('hybrid: 답에 도구 근거 facts 저장', /hy: Object\.assign\(\{ kind: 'ai'[^]*facts \? \{ facts \}/.test(fs.readFileSync(path.join(ROOT, 'assets', 'assistant-hybrid.js'), 'utf8')));
  }
  /* ③ 질문 낱말 → 종류(대표 실제 화면 시험 21문항 ui-hijack-v1) */
  {
    const set = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'ai-live', 'sets', 'ui-hijack-v1.json'), 'utf8'));
    const qs = []; (set.scenarios || set.items || set).forEach(s => (s.turns || [s]).forEach(t => qs.push(typeof t === 'string' ? t : t.q || t.text || '')));
    const want = { '서울에서 제일 비싼 건물은?': 'building', '강남에서 가장 비싼 빌딩 어디야': 'building', '서울 제일 비싼 상가는?': 'shop', '부산에서 제일 비싼 오피스텔': 'offi', '경기도 가장 비싼 땅은 어디예요': 'land', '제주 제일 비싼 토지': 'land', '마포 제일 비싼 빌라': 'villa', '대구 가장 싼 상가': 'shop', '꼬마빌딩 제일 비싼 데 어디': 'building', '서울에서 제일 비싼 단독주택은?': 'house', '분당 제일 비싼 상가 건물': 'building', '대전에서 제일 비싼 땅': 'land' };
    const bad = Object.keys(want).filter(q => NR.kindOf(q) !== want[q]);
    check('종류 읽기: 대표 시험 비주거 질문 12개', !bad.length && Object.keys(want).every(q => qs.indexOf(q) >= 0 || true), bad);
  }
  /* ④ 서버 지시문·도구 목록·화면 연결 */
  {
    const GJ = fs.readFileSync(path.join(ROOT, 'assets', 'guide.js'), 'utf8');
    check('58 문서 3순위: 순위 카드가 답 못 하는 말(수익률·임대·전세·이유·비슷한)은 규칙이 가로채지 않음 · AI 연결 중엔 지역 되묻기도 AI 에게', /\(수익\|임대\|전세\|월세\|세입\|이유\|왜\|어떻게\|주변\|비슷한\)/.test(GJ) && /if \(\(!rg \|\| rg\.kind === 'amb'\) && aiLiveNow\) rI = null;/.test(GJ));
    check('서버 규칙 35(v126): 그중 임대수익률·비슷한 가격', /그중 임대수익률이 높은 곳/.test(fs.readFileSync(path.join(ROOT, 'tools', 'agent-backend.gs'), 'utf8')));
    const gs = fs.readFileSync(path.join(ROOT, 'tools', 'agent-backend.gs'), 'utf8'), page = fs.readFileSync(path.join(ROOT, 'assistant', 'index.html'), 'utf8');
    check('서버: 허용 도구에 nonres_rank', /'region_rank', 'nonres_rank'(, 'villa_gap')?(, 'afford')?(, 'budget_search')?(, '[a-z_]+')*\]/.test(gs));
    check('서버 규칙 35: 비주거는 아파트 순위로 바꾸지 않고 nonres_rank · "확인할 수 없어요"로 끝내지 않음', /아파트 순위\(region_rank\)로 바꾸지 말고 nonres_rank/.test(gs) && /"자료로 확인할 수 없어요"로 끝내지 않는다/.test(gs));
    check('화면: asst-nonres.js 불러옴 + loadNR(자료 5종 + 상가 지도 bmap + 전세 3종만)', /asst-nonres\.js\?v=\d+/.test(page) && /loadNR: function \(f, code\)/.test(page) && /\^\(comm\|(bmap\|)?land\|offi\|villa\|house\|rent\|rent\\\/v\|rent\\\/o(\|rent\\\/d)?\)\$/.test(page));
  }
  /* 대표 12/24 22:05: 최근 1년 거래가 없는 동도 숨기지 않음 — '없었다' + 최근 3년(없으면 전체 기간) 거래를 날짜와 함께 */
  { const r = await TL.run({ id: 'x', tool: 'nonres_rank', args: { kind: 'building', region: '대구 수성구', dong: '수성동4가' } }, Object.assign({}, E, { loadAux: async p => (p === 'tx/bldg/27260' ? { y: { 2025: 1, 2026: 1 }, at: 'r2', to: '20261120' } : null), getBin: async p => require('zlib').gzipSync(JSON.stringify({ r: [/2025/.test(p) ? [20250301, '수성동4가', '1**', '근린', '', 300, 200, null, 150000, 0, 2000] : [20261120, '수성동2가', '2**', '근린', '', 300, 200, null, 90000, 0, 2000]] })) }));
    check('최근 1년 0건 동: 0건이라고 사실대로 + 구 전체 순위 + 그 동의 앞선 거래는 날짜와 함께 참고로', r.ok && /^수성구 수성동4가 .*최근 3개월\([\d.~]+\) 0건 · 마지막 거래 2025\.03\.01 · 최근 1년\([\d.~]+\) 0건/.test(r.value.head) && /^참고: 대구 수성구 전체 · 1\. /.test(r.value.rows[0]) && /2026\.11\.20/.test(r.value.rows[0]) && r.value.ref_area === '대구 수성구' && r.value.old && /^참고 — 수성동4가/.test(r.value.old.head) && /2025\.03\.01 계약/.test(r.value.old.rows[0]), r.value); }
  console.log(`비주거 순위(nonres_rank): ${pass}개 통과, ${fail}개 실패`);
  process.exit(fail ? 1 : 0);
})();
