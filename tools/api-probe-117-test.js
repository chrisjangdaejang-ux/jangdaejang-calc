/* 서버 v117 · 활용신청 자료 확인(apiProbe)·건물 에너지 즉시 조회 시험 — node tools/api-probe-117-test.js
   ① 승인 전(SERVICE_KEY_IS_NOT_REGISTERED) → unregistered ② 틀린 주소(404) 다음 후보로 넘어가 ok, 맞은 주소 기억
   ③ 값 없이 칸 이름만 ④ 필지 조회에 건물 전기·가스 최근 달 ⑤ 키가 결과·로그에 없음. 실제 외부 서버에 접속하지 않음. */
'use strict';
const assert = require('assert');
const vm = require('vm');
const H = require('./gs-harness');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const calls = [];
const E = H({ cache: true, fetch(url) {
  calls.push(url);
  const txt = (c, t) => ({ getResponseCode: () => c, getContentText: () => t });
  if (/general_restaurants\/info/.test(url)) return txt(200, '<OpenAPI_ServiceResponse><cmmMsgHeader><returnAuthMsg>SERVICE_KEY_IS_NOT_REGISTERED_ERROR</returnAuthMsg><returnReasonCode>30</returnReasonCode></cmmMsgHeader></OpenAPI_ServiceResponse>');
  if (/general_restaurant\/info/.test(url)) return txt(404, 'API not found');
  if (/rest_cafes/.test(url)) return txt(200, JSON.stringify({ response: { header: { resultCode: '00' }, body: { items: { item: [{ BPLC_NM: '카페', OPN_ATMY_GRP_CD: '3220000', APVPERMYMD: '2026-11-02' }] } } } }));
  if (/BldEngyHubService/.test(url)) return txt(404, 'API not found');
  if (/BldEngyService_v2\/getBe(Elcty|Gas)UsgInfo/.test(url)) {
    const ym = (url.match(/useYm=(\d{6})/) || [])[1];
    return txt(200, JSON.stringify({ response: { header: { resultCode: '00' }, body: { items: { item: [{ useYm: ym, useQty: /Elcty/.test(url) ? '1200.4' : '300' }, { useYm: ym, useQty: /Elcty/.test(url) ? '100' : '0' }] } } } }));
  }
  if (/ApHusEnergyUseInfoOfferServiceV2/.test(url)) return txt(200, JSON.stringify({ response: { header: { resultCode: '03', resultMsg: 'NODATA_ERROR' }, body: {} } }));
  return null;
} });
E.props.DATA_GO_KR_KEY = 'DGKEY-SECRET-1';
const get = p => { const r = E.get(p); return JSON.parse(r.s || r.getContent()); };
const a = get({ action: 'apiProbe' });
ok(a.ok && a.v === 117, 'apiProbe 응답');
ok(a.food_rest.st === 'unregistered', '승인 전 → unregistered');
ok(a.food_cafe.st === 'ok' && a.food_cafe.fields.includes('BPLC_NM') && !JSON.stringify(a).includes('2026-11-02'), '정상 → 칸 이름만(값 없음)');
ok(a.bld_elec.st === 'ok' && /BldEngyService_v2/.test(a.bld_elec.ep), '틀린 주소(404) → 다음 후보로 ok');
ok(a.apt_energy.st === 'ok', '자료 없음(NODATA)도 신청은 된 것으로 ok');
ok(!/DGKEY-SECRET/.test(JSON.stringify(a)), '키가 결과에 없음');
calls.length = 0;
ok(vm.runInContext("apiTry('bld_gas', 'x=1').st", E.ctx) === 'ok' && !calls.some(u => /BldEngyHubService/.test(u)), '맞은 주소 기억(6시간) — 틀린 후보 다시 안 부름');
const en = vm.runInContext("bldEnergyOf('1168010800100120003')", E.ctx);
ok(en && en.elec.length === 12 && en.elec[11][1] === 1300 && en.gas[11][1] === 300, '건물 전기·가스 최근 12개월(v233 — 한 달 여러 줄은 합계)');
ok(/sigunguCd=11680&bjdongCd=10800&bun=0012&ji=0003/.test(calls.join(' ')) && !/BldEngyService_v2[^ ]*platGbCd/.test(calls.join(' ')), '묻기: 공식 요청 변수 시군구·법정동·본번·부번(v233 platGbCd 뺌)');
ok(/apiProbe/.test(require('fs').readFileSync(__dirname + '/gas-deploy.js', 'utf8')), '배포 확인이 apiProbe 를 부름');
const TL = require('../assets/assistant-tools.js');
(async () => {
  const y = await TL.run({ tool: 'parcel_info', args: { addr: '서울 강남구 논현동 12-3' } }, { landAddr: async () => ({ ok: true, v: 116, label: '서울 강남구 논현동 12-3', price: [['2026', 1000000]], feat: { area: 100 }, energy: en }) });
  ok(y.ok && /건물 에너지 사용량/.test(JSON.stringify(y.value)) && /전기 1,300kWh/.test(JSON.stringify(y.value)), '화면: 건물 에너지 줄');
  console.log(`api-probe-117: ${n}개 통과`);
})().catch(e => { console.error(e); process.exit(1); });
