/* #109: 실제 시세 화면 주소 -> 건물 지도 모드. 지도 UI/데이터 로딩 검증과 별도. */
const assert = require('assert');
const M = require('../assets/mapjump.js');
const B = require('../assets/bldmap-core.js');
let n=0;
const ck=(x,y)=>{assert.deepStrictEqual(x,y);n++};
const rows=[['11680','청담동'],['26350','우동'],['27260','범어동'],['28185','송도동'],['41135','정자동'],['50110','연동']];
for(const [g,dong] of rows) for(const kind of ['c','g']) for(const d of ['',dong]){
  const url=M.url({kind,g,dong:d,back:'mine/?t=c&cg='+g});
  const q=B.routeQuery(url.split('?')[1]);
  const s=B.fromQuery(q);
  ck([s.k,s.g,s.types.c,s.types.g,s.sel,q.get('bk')],['bld',g,kind==='c',kind==='g',d?g+'|'+d:'','mine/?t=c&cg='+g]);
}
for(const o of [{kind:'o',g:'11680',dong:'청담동'},{kind:'v',g:'11680',dong:'청담동'},{items:[{sd:'s00',d:'x'}]},{kind:'c',g:'11680',jibun:'masked'},{kind:'g',g:'11680',ll:[37.5,127.1],est:'p'}]){
 ck(B.routeQuery(M.url(o).split('?')[1]).has('k'),false);
}
ck(B.routeQuery('k=land&fk=g&fg=11680&f=1').get('k'),'land');
ck(B.routeQuery('fk=g&fg=abc&f=1').has('k'),false);
ck(B.routeQuery('fk=g&fg=11680').has('k'),false);
ck(B.routeQuery('fk=g&fg=11680&f=1&fd='+encodeURIComponent('동|구')).has('sel'),false);
console.log(n+' commercial map routing checks passed');
