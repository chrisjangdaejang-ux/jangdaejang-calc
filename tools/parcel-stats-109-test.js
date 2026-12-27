/* 서버 v109 · 내 비서 도구 parcel_info / public_stats 시험 — node tools/parcel-stats-109-test.js
   ① 주소 → PNU(카카오 b_code + 산 + 본번·부번) → 브이월드 4종 + 개별주택가격 → 연도별 한 줄·규제 중복 제거
   ② 주소·지번·PNU 를 시트·속성에 남기지 않음 ③ parcelBulk 는 토큰 없으면 거절 ④ landProbe 는 건수만
   ⑤ 화면 도구 parcel_info 결과 모양 ⑥ public_stats 7개 주제(자료 없으면 지어내지 않음) ⑦ 서버 허용 도구 목록에 두 도구
   실제 외부 서버에 접속하지 않음(가짜 응답). */
'use strict';
const assert = require('assert');
const H = require('./gs-harness');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const calls = [];
const vw = (path, q) => {
  const pnu = (q.match(/pnu=(\d+)/) || [])[1];
  if (path === 'getIndvdLandPriceAttr') return { indvdLandPrices: { totalCount: '3', field: [{ pnu, stdrYear: '2025', stdrMt: '01', pblntfPclnd: '1000000', lastUpdtDt: '2025-05-01' }, { pnu, stdrYear: '2026', stdrMt: '1', pblntfPclnd: '1100000', lastUpdtDt: '2026-04-30' }, { pnu, stdrYear: '2026', stdrMt: '01', pblntfPclnd: '1100000', lastUpdtDt: '2026-05-02' }] } };
  if (path === 'getIndvdHousingPriceAttr') return { indvdHousingPrices: { totalCount: '1', field: [{ pnu, stdrYear: '2026', housePc: '850000000', buldAllTotAr: '210.5', ladRegstrAr: '165' }] } };
  if (path === 'getLandCharacteristics') return { landCharacteristicss: { totalCount: '1', field: [{ pnu, stdrYear: '2026', lndpclAr: '165', lndcgrCodeNm: '대', prposArea1Nm: '제2종일반주거지역', ladUseSittnNm: '단독', tpgrphHgCodeNm: '평지', tpgrphFrmCodeNm: '세로장방', roadSideCodeNm: '세로한면(가)', lastUpdtDt: '2026-06-01' }] } };
  if (path === 'getLandUseAttr') return { landUses: { totalCount: '3', field: [{ prposAreaDstrcCodeNm: '제2종일반주거지역', prposAreaDstrcCode: 'UQA122', cnflcAtNm: '포함' }, { prposAreaDstrcCodeNm: '토지거래계약에관한허가구역', prposAreaDstrcCode: 'UDX200', cnflcAtNm: '포함' }, { prposAreaDstrcCodeNm: '토지거래계약에관한허가구역', prposAreaDstrcCode: 'UDX200', cnflcAtNm: '포함' }] } };
  if (path === 'getPossessionAttr') return { possessions: { totalCount: '1', field: [{ posesnSeCodeNm: '개인', cnrsPsnCo: '0', ownerNm: '홍길동' }] } };
  return {};
};
const E = H({
  fetch(url, opt) {
    calls.push(url);
    const send = j => ({ getResponseCode: () => 200, getContentText: () => JSON.stringify(j) });
    if (/dapi\.kakao\.com/.test(url)) return send({ documents: [{ address: { b_code: '1168010800', mountain_yn: 'N', main_address_no: '12', sub_address_no: '3', address_name: '서울 강남구 논현동 12-3' }, road_address: { address_name: '서울 강남구 학동로 1' } }] });
    const m = url.match(/ned\/data\/(\w+)\?(.*)$/); if (m) return send(vw(m[1], m[2]));
    return null;
  }
});
E.props.VWORLD_KEY = 'vk-test'; E.props.KAKAO_REST_KEY = 'kk-test'; E.props.BRIEF_PULL_TOKEN = 'tok-test-1234567890abcdefgh';
const get = p => { const r = E.get(p); return JSON.parse(r.s || r.getContent()); };

// ①
const r = get({ action: 'landAddr', addr: '서울 강남구 논현동 12-3' });
ok(r.ok && r.v === 113, '주소 조회 성공');
ok(calls.some(u => /pnu=1168010800100120003/.test(u)), 'PNU = 법정동 10 + 일반 1 + 본번 0012 + 부번 0003');
ok(JSON.stringify(r.price) === JSON.stringify([['2025', 1000000], ['2026', 1100000]]), '공시지가 연도별 한 줄(같은 해 여러 줄 → 최신 갱신)');
ok(r.house && r.house[0][1] === 850000000, '개별주택가격');
ok(r.feat.jimok === '대' && r.feat.zone === '제2종일반주거지역' && r.feat.road === '세로한면(가)', '토지특성');
ok(r.rules.length === 2, '토지이용계획 같은 규제 한 번만');
ok(r.own && r.own.kind === '개인' && !JSON.stringify(r).includes('홍길동'), '소유자 이름 없음');
// ②
const store = JSON.stringify(E.props) + JSON.stringify(Object.values(E.sheets).map(s => s.rows));
ok(!/논현동|12-3|1168010800100120003/.test(store), '주소·지번·PNU 를 속성·시트에 남기지 않음');
// ③
ok(get({ action: 'parcelBulk', kind: 'price', pnu: '1168010800' }).err === 'auth', '대량 중계는 토큰 없으면 거절');
const b = get({ action: 'parcelBulk', kind: 'price', pnu: '1168010800', k: 'tok-test-1234567890abcdefgh', page: '2' });
ok(b.ok && b.total === 3 && b.rows[0].pnu && calls.some(u => /pageNo=2/.test(u)), '대량 중계: PNU 포함·쪽 번호 전달');
ok(get({ action: 'parcelBulk', kind: 'own', pnu: '1168010800', k: 'tok-test-1234567890abcdefgh' }).err === 'args', '소유 정보는 대량 중계 안 함');
// ④
const pr = get({ action: 'landProbe', pnu: '1168010800' });
ok(pr.ok && pr.price.total === 3 && !pr.price.rows && pr.use.total === 3, '배포 확인: 건수만');
ok(get({ action: 'landAddr', addr: 'ab' }).err === 'addr', '짧은 주소 거절');
ok(/'parcel_info', 'public_stats'(, '[a-z_]+')*\]/.test(E.gs), '서버 허용 도구 목록');   // 뒤에 도구가 더 붙어도(v122 region_rank)

// ⑤ ⑥ 화면 도구
const T = require('../assets/assistant-tools.js');
const WIDE = { at: '2026-12-12', src: { cofix: { nm: 'COFIX', got: '2026-12-12' }, hai: { nm: 'HAI' }, live: { nm: '생활인구' }, food: { nm: '인허가' } },
  cofix: { new: [['202511', 3.0], ['202610', 2.6], ['202611', 2.55]] },
  hai: { 서울: [['20252', 150.1], ['20253', 152]], 전국: [['20253', 60]] },
  live: { weekday: { date: '2026-12-05', gu: { 11680: [700000, 900000, 400000, 14, 950000] } } },
  food: { rest: { o: { 11680: { 202609: 100, 202610: 110, 202611: 120 } }, c: { 11680: { 202611: 90 } } } } };
const E2 = { wide: () => Promise.resolve(WIDE), landAddr: () => Promise.resolve(r), G: { extract: () => ({ region: { code: '11680', name: '강남구' } }) } };
(async () => {
  const p = await T.run({ tool: 'parcel_info', args: { addr: '서울 강남구 논현동 12-3' } }, E2);
  ok(p.ok && p.value.nums[0].v === '3.3㎡당 364만 원(공시지가 ㎡당 1,100,000원, 공식 고시값)' && /땅값 합계/.test(p.value.nums[0].s), 'parcel_info 공시지가 줄');
  ok(p.value.nums.some(x => /개별주택가격/.test(x.k)) && p.value.rows.some(x => /토지거래/.test(x[1])), 'parcel_info 주택가격·규제');
  const nf = await T.run({ tool: 'parcel_info', args: { addr: '어딘가 없는 주소' } }, Object.assign({}, E2, { landAddr: () => Promise.resolve({ ok: false, err: 'notfound' }) }));
  ok(!nf.ok && nf.why === 'need' && nf.ask && nf.ask.why, '못 찾으면 되묻기(이유 포함)');
  const c = await T.run({ tool: 'public_stats', args: { topic: 'cofix' } }, E2);
  ok(c.ok && c.value.nums[0].v === '연 2.55%' && c.value.nums[0].s === '1년 전 3%', 'COFIX 최근·1년 전');
  const h = await T.run({ tool: 'public_stats', args: { topic: 'hai', region: '서울' } }, E2);
  ok(h.ok && h.value.nums[0].v === '152' && h.value.nums[1].k === '전국', 'HAI 서울 + 전국');
  const lv = await T.run({ tool: 'public_stats', args: { topic: 'live', region: '강남구' } }, E2);
  ok(lv.ok && /900,000명/.test(lv.value.nums[0].v), '생활인구 낮 평균');
  const fd = await T.run({ tool: 'public_stats', args: { topic: 'food', region: '강남구' } }, E2);
  ok(fd.ok && fd.value.nums[0].v === '개업 330곳 · 폐업 90곳', '음식점 최근 3개월');
  const cc = await T.run({ tool: 'public_stats', args: { topic: 'cci' } }, E2);
  ok(!cc.ok && cc.why === 'nodata', '자료 없으면 nodata(지어내지 않음)');
  ok(!T.checkCall({ tool: 'public_stats', args: { topic: 'xx' } }).ok, '모르는 주제 거부');
  console.log(`parcel-stats-109: ${n}개 통과`);
})().catch(e => { console.error(e); process.exit(1); });
