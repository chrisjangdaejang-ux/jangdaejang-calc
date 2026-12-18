'use strict';
const A = require('../assets/asst-volume.js'), H = require('../assets/home-query.js');
const B = require('../assets/bldmap-core.js'), assert = require('node:assert/strict');
const D = H.setDict(require('../assets/bjd.json'));
(async () => {
  let n = 0;
  for (const [code,g] of Object.entries(D.g)) {
    for (const [type,kind] of Object.entries({'사무실':'shop','통건물':'building','창고':'factory','토지':'land','오피스텔':'offi','빌라':'villa'})) {
      const q = (g.sido===g.name ? g.name : g.sido+' '+g.name)+' '+type+' 최근 거래 내역을 지도에서 보여줘';
      const r = await A.answer(q, { HQ:H });
      assert.equal(r?.kind, kind, q);
      const link = r?.links?.[0]?.href;
      assert.ok(link,q);
      const url = new URL(link,'https://example.invalid/');
      assert.equal(url.searchParams.get('g'),code,q);
      if (['shop','building','factory'].includes(kind)) {
        const s = B.fromQuery(url.searchParams);
        assert.equal(s.k,'bld');
        assert.equal(s.types.c, kind !== 'building');
        assert.equal(s.types.g, kind !== 'shop');
        assert.equal(s.us,kind==='factory'?'f':'');
      } else assert.equal(url.searchParams.get('t'),kind);
      n++;
    }
  }
  assert.ok((await A.answer('중구 상가 지도',{HQ:H})).ask);
  assert.deepEqual(H.gusOf({region:H.region('신안군 지도읍 토지 지도')}),['12870']);
  assert.deepEqual(H.gusOf({region:H.region('구례군 토지면 지도')}),['12730']);
  for (const q of ['여수시 상가 월세 100만','서울 상가 거래량 몇 건','창고 취득세 계산','강남구 오피스텔 전세 지도','강남구 아파트 전세 지도']) assert.equal(A.mapKind(q),'',q);
  assert.equal(A.mapKind('강남구 아파트 실거래 지도'),'apt');
  console.log('종류·지도·입력 링크',n,'건 통과');
})().catch(e=>{console.error(e);process.exitCode=1;});
// 지도 중심 자료가 누락된 군에서는 거래 자료에 있는 좌표만 사용한다.
const fs = require('node:fs'), vm = require('node:vm');
const src = fs.readFileSync(require.resolve('../assets/bldmap.js'),'utf8');
const point = vm.runInNewContext(src.match(/function districtPoint\(doc\)[\s\S]+?\n  }/)[0]+';districtPoint');
assert.equal(point(null), null);
assert.equal(point({dc:{a:[0,0]}}), null);
assert.equal(point({dc:{a:[130.9,37.5,'h']}}).join(','),'130.9,37.5');
const G = require('../assets/guide-core.js');
const R = require('./assistant-eval/run.js');
assert.equal(G.classify('광주 전세 계약서 특약 검토해줘',R.D,R.ctx).top.id,'contract_check');
assert.equal(H.detect('부산 중구 다세대 매매 8억 이하 찾아줘'), true);
assert.equal(H.detect('인천 제물포구 다가구 매매 8억 이하 찾아줘'), true);
assert.equal(A.detect('서울 종로구 분양권 매매 8억 이하 찾아줘'),'bunyang');
const Lead = require('../assets/asst-lead.js');
const two = '인천 부평 투룸 빌라 전세 1억5천.';
assert.equal(Lead.danjiQ(two),false);
assert.equal(H.detect(two),true);
assert.equal(H.parse(two).Q.rooms.n,2);
assert.equal(H.parse(two).Q.budget.hi,15000);
assert.equal(H.parse('강남구 빌라 3룸 5억 이하').Q.rooms.n,3);
assert.equal(H.parse('강남구 빌라 3룸 5억 이하').Q.budget.hi,50000);
assert.equal(A.mapKind('서울 성수동 사옥 매매 거래 알려줘.'),'building');
assert.equal(A.mapKind('제주 서귀포 표선면 농지 3억 이하.'),'land');
assert.equal(A.mapKind('경기 화성시 창고 매매 20억 이하.'),'factory');
const changed = A.follow('경기 화성시 창고 매매 20억 이하.', '같은 조건으로 충남 아산도 보여줘');
assert.deepEqual(H.gusOf({region:H.region(changed)}),['44200']);
assert.equal(A.mapKind(changed),'factory');
assert.match(changed,/20억/);
