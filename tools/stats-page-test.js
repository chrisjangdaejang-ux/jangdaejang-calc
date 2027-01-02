/* Permanent regression: no network or additional cost. Optional public fixtures directory (not committed). */
require('./e2e/no-prod.js');   // 운영 서버로 나가는 요청을 막고 실패시킴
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
check('linked detail routes and alternative labels do not pretend to be a resale map',()=>{
 A.equal(S.detailHref('house_rent','11680'),'../jeonse/?k=d&g=11680');
 A.match(S.relatedHref('house','11680',[]).label,/매매 지도 아님/);
 const regs=[{n:'서울특별시',g:[{c:'11680',n:'강남구'}]}];
 for(const k of ['presale','bunyang','ipju']){const h=S.relatedHref(k,'11680',regs);A.match(h.label,/전매 거래 지도 아님/);const u=new URL(h.href,'https://example.com/stats/');A.equal(u.searchParams.get('sd'),'서울특별시');A.equal(u.searchParams.get('g'),'강남구');}
 A.equal(S.relatedHref('presale','11680',[]),null);
});
check('topic maps preserve region & no hidden prediction parameters',()=>{for(const id of ['price','vol','jr','out','sup','uns','dev','regionlife']){const p=new URL(S.topicHref(id,'11680'),'https://example.com/stats/').searchParams;A.equal(p.get('rg'),'11680');A.equal(p.get('m'),'reg');A.notEqual(p.get('ri'),'fv');}A.equal(S.topicHref('bad','11680'),'');});
if(process.env.STATS_FIXTURES){
 const root=process.env.STATS_FIXTURES;V.setToday(process.env.STATS_YM||'202612');
 V.setFetch(async u=>{try{return JSON.parse(fs.readFileSync(path.join(root,'data',u.split('/data/').pop()),'utf8'));}catch{return null;}});
 const regions=S.normalizeRegions(await V.load('land','index'));check('actual public area names',()=>{A.ok(regions.length>=16);A.ok(regions.flatMap(s=>s.g).length>=250);});
 // Independent oracle: unpack the public source schema, not the query response or V helpers.
 const read=p=>JSON.parse(fs.readFileSync(path.join(root,'data',p+'.json'),'utf8'));
 const idx=m=>Number(String(m).slice(0,4))*12+Number(String(m).slice(4))-1;
 const key=i=>String(Math.floor(i/12))+String(i%12+1).padStart(2,'0');
 function source(kind,code){
  let result=new Map(), end, complete, f;
  const set=(start,values)=>values.forEach((n,i)=>result.set(key(start+i),n));
  const tail=(a,to)=>set(idx(to)-a.length+1,a);
  if(kind==='apt'){f=read('index');f.months.forEach((m,i)=>result.set(m,f.sgg[code].c[i]));end=f.dataTo;}
  else if(['house','house_rent'].includes(kind)){f=read('house/'+code);end=f.to;complete=f.ok;tail(f[kind==='house'?'t':'r'].n,end);}
  else if(['presale','bunyang','ipju'].includes(kind)){f=read('presale/'+code);end=f.to;complete=f.ok;tail(kind==='bunyang'?f.s.b:kind==='ipju'?f.s.i:f.s.b.map((n,i)=>n==null||f.s.i[i]==null?null:n+f.s.i[i]),end);}
  else if(kind==='land'){f=read('land/'+code);end=f.to;tail(f.s.n,end);}
  else if(['shop','building','off'].includes(kind)){
   f=read((kind==='off'?'offi':'comm')+'/'+code);end=f.to;
   for(let i=idx(f.hm);i<=idx(end);i++)result.set(key(i),0);
   const packed=kind==='off'?f.units.map(u=>u.tc):[f.n[kind==='shop'?'c':'g']];
   for(const a of packed){if(!Array.isArray(a))continue;for(let i=1;i<a.length;i++){const m=key(idx(f.hm)+a[0]+i-1);if(result.has(m))result.set(m,result.get(m)+a[i]);}}
  }else{
   f=read((kind==='villa'?'villa/h':'comm')+'/'+code);end=kind==='villa'?key(Math.min(idx(f.to),idx(process.env.STATS_YM||'202612')-1)):f.to;
   let lists=[], cutoff=-Infinity;
   if(kind==='villa'){lists=Object.values(f.ta);const limit=Math.max(...lists.map(a=>a.length));for(const a of lists)if(a.length&&a.length===limit)cutoff=Math.max(cutoff,idx(String(Math.min(...a.map(r=>r[0]))).slice(0,6)));}
   else if(f.ind){for(const k of ['c','g']){const a=f.ind.tr[k]||[];lists.push(a);if(a.length&&a.length<(f.ind.n[k]||[])[1])cutoff=Math.max(cutoff,idx(String(Math.min(...a.map(r=>r[0]))).slice(0,6)));}}
   for(let i=idx(end)-35;i<=idx(end);i++)result.set(key(i),i<=cutoff?null:0);
   for(const a of lists)for(const r of a){const m=String(r[0]).slice(0,6);if(result.has(m)&&result.get(m)!==null)result.set(m,result.get(m)+1);}
  }
  return {result,end,complete:complete||key(idx(end)-1)};
 }
 let rawChecks=0;
 const codes=(process.env.STATS_CODES||'11680').split(',');let real=0;
 for(const code of codes)for(const [kind] of S.TYPES)for(const months of [1,3,6,12]){
  const request=S.queryInput(kind,code,months),r=await V.query(request),v=S.viewResult(r,request);
  if(!r.ok){console.log('UNAVAILABLE',code,kind,months,r.why);continue;}
  check('actual data '+code+' '+kind+' '+months+' months '+r.value.now+' transactions',()=>{A.ok(v);A.equal(v.now,r.value.now);A.ok(v.points.length>0);
   const o=source(kind,code), sum=(end)=>{const a=Array.from({length:months},(_,i)=>o.result.get(key(idx(end)-i)));return a.some(n=>n==null)?null:a.reduce((x,y)=>x+y,0);};
   A.equal(v.to,o.complete);A.equal(v.from,key(idx(o.complete)-months+1));A.equal(v.now,sum(o.complete));A.equal(v.yago,sum(key(idx(o.complete)-12)));A.equal(v.pct,v.yago?Math.round((v.now-v.yago)/v.yago*100):null);
   A.deepEqual(v.points.map(p=>[p.ym,p.n,p.partial]),Array.from({length:12},(_,i)=>{const m=key(idx(o.end)-11+i);return [m,o.result.get(m)??null,m>o.complete];}));rawChecks++;
  });real++;
 }
 console.log('Independent source comparisons:',rawChecks);
 console.log('Actual result views passed:',real,'districts:',codes.length);
 // Optional browser acceptance: serve the candidate and freshly downloaded public files on localhost.
 // STATS_BROWSER_BASE is the local /jangdaejang-calc/stats/ URL, STATS_BROWSER_BIN a Chromium executable.
 if(process.env.STATS_BROWSER_BASE){
  const {chromium}=require('playwright'),base=process.env.STATS_BROWSER_BASE;
  const b=await chromium.launch({...(process.env.STATS_BROWSER_BIN?{executablePath:process.env.STATS_BROWSER_BIN}:{}),args:['--no-sandbox']});
  let browserPass=0;
  try{
   for(const width of [390,1280]){
    const p=await b.newPage({viewport:{width,height:844}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
    await p.goto(base);
    for(const code of codes){
     const sd=regions.find(s=>s.g.some(g=>g.c===code));A.ok(sd);
     await p.locator('#sido').selectOption({label:sd.n});await p.locator('#district').selectOption(code);
     for(const [kind] of S.TYPES){await p.locator('[data-kind="'+kind+'"]').click();
      for(const months of [1,3,6,12]){
       await p.locator('#months').selectOption(String(months));A.equal(await p.locator('#result').isHidden(),true);
       await p.locator('#run').click();await p.locator('#result').waitFor({state:'visible',timeout:10000});
       const r=(await V.query({kind,code,months})).value,raw=source(kind,code);
       A.equal(await p.locator('.metric strong').first().textContent(),r.now.toLocaleString('ko-KR')+'건');
       A.deepEqual(await p.locator('.bar-row').evaluateAll(a=>a.map(x=>[x.dataset.month,x.dataset.value])),Array.from({length:12},(_,i)=>{const m=key(idx(raw.end)-11+i);return [m,raw.result.get(m)==null?'':String(raw.result.get(m))];}));
       A.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
       browserPass++;
      }
     }
    }
    await p.reload();await p.locator('#result').waitFor({state:'visible'});A.equal(await p.locator('#district').inputValue(),codes[codes.length-1]);A.equal(await p.locator('#months').inputValue(),'12');
    await p.goto(base+'?kind=bad&code=99999&months=5');await p.locator('#status.error').waitFor();A.equal(await p.locator('#run').isDisabled(),true);
    await p.goto(base+'?kind=apt&code='+codes[0]+'&months=3');await p.route('**/data/index.json',r=>r.abort());await p.locator('#run').click();await p.locator('#status.error').waitFor();A.equal(await p.locator('#result').isHidden(),true);
    A.deepEqual(errors,[]);await p.close();console.log('Browser width',width,'cumulative cases',browserPass);
   }
  }finally{await b.close();}
  console.log('Browser cases:',browserPass);
 }

}
console.log('Assertions grouped:',passed);
})().catch(e=>{console.error(e);process.exitCode=1;});

