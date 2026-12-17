// 지역 코드·주택 유형·계약 조건을 입력과 링크에서 교차 검증한다.
const path = require('node:path');
const root = path.resolve(__dirname,'..');
const H = require(path.join(root,'assets/home-query.js'));
const D = H.setDict(require(path.join(root,'assets/bjd.json')));
const out = [];
for (const [code,g] of Object.entries(D.g)) {
  for (const [name,type] of [['아파트','apt'],['오피스텔','offi'],['빌라','villa'],['다가구','house']]) {
    for (const [kind,deal,hi] of [['매매 8억 이하','sale',80000],['전세 3억 이하','jeonse',30000],['보증금 1억 월세 100만원 이하','wolse',10000]]) {
      const q = (g.sido===g.name ? g.name : g.sido+' '+g.name)+' '+name+' '+kind+' 방 2개 찾아줘';
      const parsed = H.parse(q).Q;
      const fromLink = H.fromUrl(H.hqParam(parsed));
      const fails = [];
      if (!H.detect(q)) fails.push('route');
      for (const [key,v] of [['input',parsed],['link',fromLink]]) {
        const codes=H.gusOf(v);
        if (codes.length !== 1 || codes[0]!==code) fails.push(key+'-region');
        if (v.types.join()!==type) fails.push(key+'-type');
        if (v.deal.join()!==deal) fails.push(key+'-deal');
        if (v.budget?.hi!==hi || (deal==='wolse' && v.rent?.hi!==100)) fails.push(key+'-money');
        if (v.rooms?.n!==2) fails.push(key+'-rooms');
      }
      out.push({code,q,fails,regions:H.gusOf(fromLink)});
    }
  }
}
const assert = require('node:assert/strict');
const bad = out.filter(x => x.fails.length);
assert.deepEqual(bad.slice(0,5), []);
const codes = q => H.gusOf({region:H.region(q)}).sort();
assert.deepEqual(codes('포항시 남구와 북구'), ['47111','47113']);
assert.deepEqual(codes('포항시 북구'), ['47113']);
assert.deepEqual(codes('세종시'), ['36110']);
assert.equal(H.region('세종시 나성동').dongs[0].name,'나성동');
assert.equal(H.region('충남 천안시 동남구 다가동 다가구').dongs[0].name,'다가동');
assert.equal(H.region('충남 공주시 다가구').dongs.length,0);
console.log('조건과 주소 복원', out.length, '건, 복수 지역·동명 예외 6건 통과');
