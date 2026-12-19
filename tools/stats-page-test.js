/* Permanent regression: no network or additional cost. Optional public fixtures directory (not committed). */
const A=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const S=require('../assets/stats-page.js'), V=require('../assets/volume-core.js');
let passed=0;(async()=>{
function check(name,fn){fn();++passed;console.log('PASS',name);}
check('12 supported categories use shared tool',()=>A.deepEqual(S.TYPES.map(x=>x[0]).sort(),Object.keys(V.KINDS).sort()));
check('regions unique and invalid rows discarded',()=>A.deepEqual(S.normalizeRegions({sido:[{n:'서울',g:[{c:'11680',n:'강남구'},{c:'11680',n:'dup'},{c:'x',n:'bad'}]}]}),[{n:'서울',g:[{c:'11680',n:'강남구'}]}]));
check('bad categories and region rejected',()=>{A.equal(S.queryInput('bad','11680',3),null);A.equal(S.queryInput('apt','xx',3),null);A.equal(S.queryInput('apt','11680',5),null);});
const req=S.queryInput('apt','11680',3);
const base={ok:true,value:{kind:'apt',code:'11680',months:3,area:'가상구',kindKo:'아파트 매매',from:'202608',to:'202610',now:6,yago:0,pct:null,monthly:[['202607',null],['202608',2],['202609',0],['202610',4],['202611',100]]}};
check('zero and unknown distinct; partial month excluded',()=>{const v=S.viewResult(base,req);A.equal(v.now,6);A.equal(v.points[0].n,null);A.equal(v.points[2].n,0);A.equal(v.points[4].partial,true);});
check('wrong region/kind/period or contradictory sum blocked',()=>{for(const patch of [{code:'11710'},{kind:'shop'},{months:6},{now:7},{now:NaN},{monthly:[['202608',2],['202609',null],['202610',4]]}])A.equal(S.viewResult({ok:true,value:{...base.value,...patch}},req),null);});
check('missing data never converted to zero',()=>{A.equal(S.viewResult({ok:false,why:'nodata'},req),null);A.match(S.message({why:'partial'}),/전체 통계로 표시하지/);});
check('map deep links include the actual district and kind, unsupported maps absent',()=>{
 const geo={sgg:{11680:[127.05,37.49]}};
 const q=k=>new URL(S.mapHref(k,'11680',geo),'https://example.com/stats/').searchParams;
 A.equal(q('apt').get('rg'),'11680');A.equal(q('apt').get('ri'),'vol');A.equal(q('apt').get('lat'),'37.49');A.equal(q('shop').get('ty'),'c');A.equal(q('building').get('ty'),'g');A.equal(q('factory').get('us'),'f');A.equal(q('land').get('k'),'land');A.equal(q('land').get('g'),'11680');
 for(const k of ['villa','off','house','house_rent','presale','bunyang','ipju'])A.equal(S.mapHref(k,'11680',geo),'');
 A.equal(S.mapHref('apt','BAD',geo),'');A.equal(S.detailHref('villa','11680'),'../mine/?t=v&vg=11680');
});
check('topic maps preserve region & no hidden prediction parameters',()=>{for(const id of ['price','vol','jr','out','sup','uns','dev','regionlife']){const p=new URL(S.topicHref(id,'11680'),'https://example.com/stats/').searchParams;A.equal(p.get('rg'),'11680');A.equal(p.get('m'),'reg');A.notEqual(p.get('ri'),'fv');}A.equal(S.topicHref('bad','11680'),'');});
if(process.env.STATS_FIXTURES){
 const root=process.env.STATS_FIXTURES;V.setToday(process.env.STATS_YM||'202612');
 V.setFetch(async u=>{try{return JSON.parse(fs.readFileSync(path.join(root,'data',u.split('/data/').pop()),'utf8'));}catch{return null;}});
 const regions=S.normalizeRegions(await V.load('land','index'));check('actual public area names',()=>{A.ok(regions.length>=16);A.ok(regions.flatMap(s=>s.g).length>=250);});
 const codes=(process.env.STATS_CODES||'11680').split(',');let real=0;
 for(const code of codes)for(const [kind] of S.TYPES)for(const months of [1,3,6,12]){
  const request=S.queryInput(kind,code,months),r=await V.query(request),v=S.viewResult(r,request);
  if(!r.ok){console.log('UNAVAILABLE',code,kind,months,r.why);continue;}
  check('actual data '+code+' '+kind+' '+months+' months '+r.value.now+' transactions',()=>{A.ok(v);A.equal(v.now,r.value.now);A.ok(v.points.length>0);});real++;
 }
 console.log('Actual result views passed:',real,'districts:',codes.length);
}
console.log('Assertions grouped:',passed);
})().catch(e=>{console.error(e);process.exitCode=1;});
