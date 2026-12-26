/* 서버 v113 · 필지 조회 '우리 저장 자료 먼저' + 건축물대장 표제부 + 건물 시가표준액 추정 시험 — node tools/parcel-stored-113-test.js
   ① timing data/parcel/<종류>/<시군구>.json.gz 에 그 PNU 가 있으면 브이월드를 부르지 않음(공시지가·개별주택가격·토지특성)
   ② 저장본에 없는 종류·토지이용계획만 브이월드 ③ 저장 파일이 없으면 1시간 다시 묻지 않음
   ④ 건축물대장 표제부: 가장 큰 동, 소유자 칸 없음 ⑤ 시가표준액 추정: 행안부 산정 기준 제19조 손계산과 같음 · 오피스텔·주택은 계산 안 함
   ⑥ 바깥 자료가 모두 안 되면 source_down → 화면은 지어내지 않고 공식 조회 안내. 실제 외부 서버에 접속하지 않음(가짜 응답). */
'use strict';
const assert = require('assert');
const zlib = require('zlib');
const H = require('./gs-harness');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

const PNU = '1168010800100120003';
const gz = o => zlib.gzipSync(Buffer.from(JSON.stringify(o)));
const FILES = {
  'price/11680': gz({ v: 1, kind: 'price', year: '2026', cols: '개별공시지가(원/㎡)', d: { '1168010800100120002': 5, [PNU]: 12500000 }, at: '2026-12-12' }),
  'feat/11680': gz({ v: 1, kind: 'feat', year: '2026', cols: [], d: { [PNU]: [330.5, '대', '일반상업지역', '', '상업용', '평지', '가로장방', '광대소각', 12500000] }, at: '2026-12-12' })
};
let vwDown = false, bldItems = null;
const calls = [];
const mk = () => {
  const E = H({
    cache: true,
    fetch(url) {
      calls.push(url);
      const send = j => ({ getResponseCode: () => 200, getContentText: () => JSON.stringify(j) });
      const raw = url.match(/jangdaejang-timing\/main\/data\/parcel\/(\w+)\/(\d{5})\.json\.gz$/);
      if (raw) {
        const b = FILES[raw[1] + '/' + raw[2]];
        if (!b) return { getResponseCode: () => 404, getContentText: () => '404' };
        return { getResponseCode: () => 200, getBlob: () => ({ b, setContentType() { return this; } }) };
      }
      if (/dapi\.kakao\.com/.test(url)) return send({ documents: [{ address: { b_code: '1168010800', mountain_yn: 'N', main_address_no: '12', sub_address_no: '3', address_name: '서울 강남구 논현동 12-3' }, road_address: { address_name: '서울 강남구 학동로 1' } }] });
      if (/getBrTitleInfo/.test(url)) return send({ response: { body: { items: bldItems ? { item: bldItems } : '' } } });
      const m = url.match(/ned\/data\/(\w+)\?/);
      if (m) {
        if (vwDown) throw new Error('Address unavailable');
        if (m[1] === 'getLandUseAttr') return send({ landUses: { totalCount: '1', field: [{ prposAreaDstrcCodeNm: '일반상업지역', prposAreaDstrcCode: 'UQA220', cnflcAtNm: '포함' }] } });
        if (m[1] === 'getIndvdHousingPriceAttr') return send({ indvdHousingPrices: { totalCount: '0', field: [] } });
        if (m[1] === 'getPossessionAttr') return send({ possessions: { totalCount: '1', field: [{ posesnSeCodeNm: '법인', cnrsPsnCo: '0', ownerNm: '주식회사가나' }] } });
        return send({ x: { totalCount: '1', field: [{ stdrYear: '2025', pblntfPclnd: '999' }] } });
      }
      return null;
    }
  });
  E.ctx.Utilities.ungzip = blob => ({ getDataAsString: () => zlib.gunzipSync(blob.b).toString('utf8') });
  E.props.VWORLD_KEY = 'vk-test'; E.props.KAKAO_REST_KEY = 'kk-test'; E.props.DATA_GO_KR_KEY = 'dk-test';
  return E;
};
const get = (E, p) => { const r = E.get(p); return JSON.parse(r.s || r.getContent()); };

// ① ② 저장본 먼저
bldItems = [
  { mainPurpsCdNm: '제2종근린생활시설', strctCdNm: '철근콘크리트구조', totArea: '1200.5', useAprDay: '20160315', grndFlrCnt: '5', ugrndFlrCnt: '1', bldNm: '가나빌딩', ownerNm: '홍길동' },
  { mainPurpsCdNm: '창고시설', strctCdNm: '일반철골구조', totArea: '40', useAprDay: '20180101' }
];
let E = mk();
const r = get(E, { action: 'landAddr', addr: '서울 강남구 논현동 12-3' });
ok(r.ok && r.v === 113, '주소 조회 성공(v113)');
ok(JSON.stringify(r.price) === JSON.stringify([['2025', 999], ['2026', 12500000]]), '공시지가: 올해는 저장본 값, 저장본에 없는 지난해는 브이월드 연도별 값으로 채움(대표 12/26 22:33 한 해만 나오던 것)');
ok(r.feat && r.feat.jimok === '대' && r.feat.zone === '일반상업지역' && r.feat.road === '광대소각', '토지특성 = 저장본');
ok(!calls.some(u => /getLandCharacteristics/.test(u)) && calls.filter(u => /getIndvdLandPriceAttr/.test(u)).length === 1, '저장본이 있으면 토지특성 브이월드 안 부름 · 공시지가는 지난 연도만 한 번');
ok(calls.some(u => /getLandUseAttr/.test(u)) && r.rules.length === 1, '토지이용계획은 즉시 조회(1차)');
ok(calls.some(u => /parcel\/house\/11680\.json\.gz/.test(u)) && calls.some(u => /getIndvdHousingPriceAttr/.test(u)), '개별주택가격 저장본 없음 → 브이월드');
ok(r.stored.join() === 'price,feat' && /집예보 저장 자료/.test(r.src), '저장본 사용 표시');
// ③ 없는 파일 1시간 기억
const bldUrl = calls.find(u => /getBrTitleInfo/.test(u)) || '';
calls.length = 0;
require('vm').runInContext("landStored('house', '1168010800100990001')", E.ctx);
ok(!calls.some(u => /parcel\/house\/11680/.test(u)), '없는 저장 파일은 1시간 다시 묻지 않음');
// ④ 건축물대장
ok(r.bld && r.bld.use === '제2종근린생활시설' && r.bld.area === 1200.5 && r.bld.year === 2016 && r.bld.n === 2, '표제부: 가장 큰 동');
ok(!JSON.stringify(r).includes('홍길동') && !JSON.stringify(r).includes('주식회사가나'), '소유자 이름 없음');
ok(/sigunguCd=11680&bjdongCd=10800&platGbCd=0&bun=0012&ji=0003/.test(bldUrl), '건축물대장 묻기: 시군구·법정동·대지·본번·부번');
// ⑤ 시가표준액 손계산: 860,000 × 1.00(철근콘크리트) × 1.12(근린생활) × 1.40(공시지가 1,250만 원/㎡ → 1,000만 초과~2,000만) × (1 − 0.0225 × 10) = 0.775
const per = Math.floor(860000 * 1.00 * 1.12 * 1.40 * 0.775 / 1000) * 1000;
ok(r.stdval && r.stdval.per === per && r.stdval.total === Math.round(per * 1200.5), `시가표준액 ㎡당 ${per} (손계산과 같음)`);
ok(r.stdval.f.age === 10 && r.stdval.f.loc === 1.40 && r.stdval.f.rest === 0.775, '경과 10년·위치지수 1.40·잔가율 0.775');
const ctx = E.ctx;
const sv = (b, lw, y) => require('vm').runInContext(`bldStdVal(${JSON.stringify(b)}, ${lw}, ${y})`, ctx);
ok(sv({ use: '업무시설', useEtc: '오피스텔', struct: '철근콘크리트구조', area: 50, year: 2015 }, 5e6, 2026) === null, '오피스텔은 추정 안 함');
ok(sv({ use: '단독주택', struct: '벽돌구조', area: 120, year: 1990 }, 2e6, 2026) === null, '주택은 추정 안 함(개별주택가격 있음)');
const old = sv({ use: '제1종근린생활시설', struct: '일반철골구조', area: 100, year: 1980 }, 800000, 2026);
ok(old && old.f.rest === 0.1 && old.f.loc === 0.98, '오래된 철골조 → 최종 잔가율 10% · 80만 원/㎡ → 위치지수 0.98');
const fac = sv({ use: '공장', struct: '경량철골구조', area: 500, year: 2024 }, 150000, 2026);
ok(fac && fac.f.base === 840000 && fac.f.struct === 0.65 && fac.f.use === 0.80 && fac.f.loc === 0.88, '공장: 공업용 기준액·경량철골 0.65·공장 0.80·위치 0.88');
ok(sv({ use: '제2종근린생활시설', struct: '철근콘크리트구조', area: 100, year: 2020 }, 0, 2026) === null, '공시지가 없으면 추정 안 함');
// ⑥ 바깥 자료 모두 안 됨
vwDown = true; bldItems = null;
const E3 = mk(); for (const k of Object.keys(FILES)) delete FILES[k];
const d = get(E3, { action: 'landAddr', addr: '서울 강남구 논현동 12-3' });
ok(d.ok === false && d.err === 'source_down', '모두 안 되면 source_down');
const TL = require('../assets/assistant-tools.js');
(async () => {
  const x = await TL.run({ tool: 'parcel_info', args: { addr: '서울 강남구 논현동 12-3' } }, { landAddr: async () => d });
  ok(!x.ok && x.why === 'nodata' && /공식 조회/.test(x.value.msg) && x.src.some(s => /realtyprice/.test(s.url)), '화면: 지어내지 않고 공식 조회 안내');
  const y = await TL.run({ tool: 'parcel_info', args: { addr: '서울 강남구 논현동 12-3' } }, { landAddr: async () => r });
  const txt = JSON.stringify(y.value);
  ok(y.ok && /건물 시가표준액 추정/.test(txt) && /제2종근린생활시설/.test(txt) && /추정이라 실제 고지와 다를 수/.test(txt), '화면: 건물·시가표준액 추정 줄');
  ok(y.basis.some(b => /집예보 저장 자료/.test(b)) && y.src.some(s => /wetax/.test(s.url)), '화면: 저장 자료 출처·위택스 안내');
  ok(/stdval/.test(E.gs) && /오피스텔·주택은 추정하지 않는다/.test(E.gs), '지시문 규칙 29: 시가표준액은 stdval 만');
  console.log(`parcel-stored-113: ${n}개 통과`);
})().catch(e => { console.error(e); process.exit(1); });
