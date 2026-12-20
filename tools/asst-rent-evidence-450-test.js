/* #450 독립 원계약 기준 합성 회귀: 실 AI/실브라우저/실데이터 전수 시험 아님. */
const assert = require('node:assert/strict');
const B = require('../assets/asst-budget-search.js');
async function main(B) {
  const codes=Array.from({length:10},(_,i)=>String(11000+i));
  const ix={sgg:Object.fromEntries(codes.map(c=>[c,{sido:'서울',name:c}])),sido:[{id:'s00',name:'서울'}],months:['202611']};
  globalThis.JDJ_ARANK={regionOf:()=>({kind:'sgg',name:'서울',codes,id:'s00'})};
  globalThis.JDJ_TRANSIT={}; globalThis.JDJ_ATOOLS={danjiHref:()=> 'mine/?wrong=84'};
  const tx=(dep,flag=0,month=0)=>[20261201-month*100,35,2,dep,0,flag];
  const unit=(name,band,area,txs)=>['동',name,band,'1',area,0,0,[0,1000],[],[],txs];
  const docs=Object.fromEntries(codes.map(c=>[c,{to:'202612',m0:'202312',last:20261218,v:'2026-12-20/202612',units:[]}]));
  const raw=[
    unit('single3','115㎡대',115.6,[tx(30000),tx(180000,1,1),tx(189000,1,2)]),
    unit('above5','115㎡대',114.8,[tx(27988),tx(58266),tx(58266),tx(56640),tx(56640)]),
    unit('예시임대BL','84㎡대',84.8,[tx(46956),tx(46956)]),
    unit('renew','40㎡ 이하',35,[tx(8000,1),tx(9000,1,1)]),
    unit('unknown','40㎡ 이하',35,[tx(8000,2),tx(9000,2,1)]),
    unit('single','40㎡ 이하',35,[tx(10000),tx(32000,1,1)]),
    unit('outlier','59㎡대',59,[tx(10000),tx(32000,0,1),tx(39000,0,2)]),
    unit('valid','40㎡ 이하',35,[[20261201,32.23,2,5000,0,0],[20261101,36.54,2,8500,0,0],[20261101,39,2,8000,0,1]]),
    unit('nullRent','40㎡ 이하',35,[[20261201,35,2,5000,null,0],[20261101,35,2,5000,null,0]]),
    unit('rentOnly','40㎡ 이하',35,[tx(6000),tx(7000,0,1)])
  ];
  docs[codes[9]].units=raw;
  const units=raw.filter(r=>r[1]!=='rentOnly').map(r=>[codes[9],r[0],r[1],'84㎡대',84,0,[],[],r[3],{}]);
  const calls=[];
  const env={ix,loadSido:async()=>units,loadNR:async(f,c)=>{calls.push(c);return docs[c]}};
  let count=0; const check=(v,label)=>{assert.ok(v,label);count++};
  for(const max of [5000,6750,7000,8500,10000,20000,30000,32000,40000,50000,10000]) {
    calls.length=0;
    const r=await B.run({region:'서울',kind:'apt',deal:'jeonse',max,n:'all'},env);
    const a=r.value?.items||[];
    check(new Set(calls).size===10,'requested all 10 districts');
    check(a.every(x=>x.price<=max&&x.trades6>=2&&x.qualifyingTrades>=2),'budget/sample');
    check(a.every(x=>!['renew','unknown','single','nullRent','single3','above5','예시임대BL'].includes(x.apt)),'renew/unknown/missing/single');
    check(a.every(x=>x.apt!=='outlier'||max>=32000),'whole sample median');
    check(a.filter(x=>x.apt==='valid').every(x=>x.price===6750&&x.area===35&&x.detail.includes('jeonse/?')&&decodeURIComponent(x.detail).includes('b=40㎡ 이하')),'small area and exact band');
    const j=a.findIndex(x=>x.apt==='valid');
    if(j>=0) {
      check(a[j].contractArea==='32.23~36.54㎡'&&r.tbl.rows[j][1]===a[j].contractArea,'contract range excludes renewal');
      check(r.value.rows[j].includes('전용 32.23~36.54㎡')&&!r.value.rows[j].includes('전용 35㎡'),'never claim band area');
    }
    check(a.filter(x=>x.apt==='rentOnly').every(x=>!x.detail&&!x.map),'no false link');
    check(r.asOf.includes('2026-12-18'),'last contract date');
    check(r.value.notes.some(x=>x.includes('10개 구')),'coverage');
    check(a.some(x=>x.apt==='valid')===(max>=8500),'expected valid');
    check(a.some(x=>x.apt==='rentOnly')===(max>=7000),'expected rental-only');
  }
  const r=await B.run({region:'서울',kind:'apt',deal:'jeonse',max:10000,min:7000,n:'all'},env);
  check(!(r.value.items||[]).some(x=>x.price<7000),'min');
  const missing={...env,loadNR:async(f,c)=>c===codes[0]?null:docs[c]};
  const m=await B.run({region:'서울',kind:'apt',deal:'jeonse',max:10000,n:'all'},missing);
  check(m.value.notes.some(x=>x.includes('9개')),'partial coverage');
  const allMissing=await B.run({region:'서울',deal:'jeonse',max:10000},{...env,loadNR:async()=>null});
  check(!allMissing.ok && allMissing.why==='nodata','no files != no matches');
  docs[codes[9]].kind='a';
  const shown=await B.run({region:'서울',deal:'jeonse',max:10000},env);
  check(shown.value.items.some(x=>x.apt==='rentOnly' && /jeonse/.test(x.detail) && !x.map),'rent index without sale map');
  delete globalThis.JDJ_ARANK;
  delete globalThis.JDJ_TRANSIT;
  delete globalThis.JDJ_ATOOLS;
  const s04='전남광주통합특별시';
  const small={sido:[{id:'s04',name:s04,short:'전남광주'},{id:'s03',name:'인천광역시',short:'인천'},{id:'s13',name:'경상북도',short:'경북'}],
    sgg:{12210:{name:'동구',sido:s04},12110:{name:'목포시',sido:s04},28110:{name:'중구',sido:'인천광역시'},47190:{name:'구미시',sido:'경상북도'}},months:['202612']};
  for(const [region,expected] of [['광주','12210'],['전남','12110'],['전남광주','12110,12210'],['경북 영양군','47760'],['인천 옹진군','28720']]){
    for(const kind of ['apt','offi','villa','house']){
      const asked=[];
      await B.run({region,deal:'jeonse',max:30000,kind},{ix:small,loadSido:async()=>[],loadNR:async(f,g)=>{if(g!=='index')asked.push(g);return null;}});
      check(asked.sort().join()===expected,region+' '+kind);
    }
  }
  for(const kind of ['offi','villa']) {
    const ten={...ix,sgg:Object.fromEntries(codes.map(c=>[c,{sido:'서울',name:c+'구'}]))};
    for(const max of [10000,30000,50000,10000]){
      const asked=[];
      const a=await B.run({kind,region:'서울',deal:'jeonse',max,n:'all'},{
        ...env,ix:ten,loadNR:async(f,c)=>{if(c==='index')return null;asked.push(c);return docs[c];}});
      check(asked.length===10&&a.ok,'ten districts '+kind);
      check(a.value.items.every(x=>x.qualifyingTrades>=2 && x.price<=max && !['renew','single3','unknown','nullRent','above5','예시임대BL'].includes(x.name)),'actual new '+kind);
      check(a.value.items.some(x=>x.name==='valid'&&x.price===6750),'whole distribution '+kind);
    }
  }
  return count;
}
if(require.main===module)main(B).then(n=>console.log('rent evidence checks:',n)).catch(e=>{console.error(e);process.exitCode=1});
module.exports=main;
