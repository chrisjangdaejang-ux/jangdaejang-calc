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
for(const o of [{kind:'o',g:'11680',dong:'청담동'},{kind:'v',g:'11680',dong:'청담동'},{items:[{sd:'s00',d:'x'}]},{kind:'c',g:'11680',jibun:'masked'}]){
 ck(B.routeQuery(M.url(o).split('?')[1]).has('k'),false);
}
// 추정 위치가 붙은 통건물(새로 만든 주소·예전 주소 모두)은 그 점이 아니라 그 동의 거래 지도로(대표 2027-01-02)
for(const u of [M.url({kind:'g',g:'11680',dong:'청담동',ll:[37.5,127.1],est:'p'}).split('?')[1]]){ const q=B.routeQuery(u); ck([q.get('k'),q.get('sel'),/fl=/.test(u)],['bld','11680|청담동',false]); }
ck(B.routeQuery('k=land&fk=g&fg=11680&f=1').get('k'),'land');
ck(B.routeQuery('fk=g&fg=abc&f=1').has('k'),false);
ck(B.routeQuery('fk=g&fg=11680').has('k'),false);
ck(B.routeQuery('fk=g&fg=11680&f=1&fd='+encodeURIComponent('동|구')).has('sel'),false);

// #109: 구 중심이 화면 밖인 외곽 읍면동 선택 시 구 데이터 로딩 유지.
const fs = require('fs');
const source = fs.readFileSync(require.resolve('../assets/bldmap.js'), 'utf8');
const visible = source.match(/function visibleG\(b, pad, minDeg\) \{[\s\S]*?\n  \}/)[0];
const makeVisible = new Function('IDX','S','gCenter','inB',visible+'; return visibleG;');
const points = {'50130':{lat:33.25387,lng:126.52317},'50110':{lat:33.5,lng:126.53}};
const bounds={w:126.82,e:126.84,s:33.31,n:33.34};
const inBounds=(b,p,pad,m)=>p.lng>=b.w-m&&p.lng<=b.e+m&&p.lat>=b.s-m&&p.lat<=b.n+m;
const index={sgg:{'50130':{},'50110':{}}};
ck(makeVisible(index,{sel:'50130|표선면 토산리'},g=>points[g],inBounds)(bounds,.3,.09),['50130']);
ck(makeVisible(index,{sel:''},g=>points[g],inBounds)(bounds,.3,.09),[]);
ck(makeVisible(index,{sel:'50130|표선면 토산리'},g=>points[g],inBounds)(bounds,.1,0),[]);
ck(makeVisible(index,{sel:'99999|없는지역'},g=>points[g],inBounds)(bounds,.3,.09),[]);

// 목록 복귀 및 새로고침 이후에도 진입 구를 보존한다.
const focused=B.fromQuery(B.routeQuery('fk=c&fg=50130&fd='+encodeURIComponent('표선면 토산리')+'&f=1'));
focused.sel='';
ck(makeVisible(index,focused,g=>points[g],inBounds)(bounds,.3,.09),['50130']);
const restored=B.fromQuery(B.toQuery(focused,{lat:33.32486,lng:126.83008,zoom:15}));
ck([restored.g,restored.sel],['50130','']);
ck(makeVisible(index,restored,g=>points[g],inBounds)(bounds,.3,.09),['50130']);
ck(makeVisible(index,restored,g=>points[g],inBounds)(bounds,.1,0),[]);
ck(makeVisible(index,{g:'99999',sel:''},g=>points[g],inBounds)(bounds,.3,.09),[]);
console.log(n+' commercial map routing checks passed');
