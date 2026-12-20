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
    unit('renew','40㎡ 이하',35,[tx(8000,1),tx(9000,1,1)]),
    unit('unknown','40㎡ 이하',35,[tx(8000,2),tx(9000,2,1)]),
    unit('single','40㎡ 이하',35,[tx(10000),tx(32000,1,1)]),
    unit('outlier','59㎡대',59,[tx(10000),tx(32000,0,1),tx(39000,0,2)]),
    unit('valid','40㎡ 이하',35,[tx(5000),tx(8500,0,1)]),
    unit('nullRent','40㎡ 이하',35,[[20261201,35,2,5000,null,0],[20261101,35,2,5000,null,0]]),
    unit('rentOnly','40㎡ 이하',35,[tx(6000),tx(7000,0,1)])
  ];
  docs[codes[9]].units=raw;
  const units=raw.filter(r=>r[1]!=='rentOnly').map(r=>[codes[9],r[0],r[1],'84㎡대',84,0,[],[],r[3],{}]);
  const calls=[];
  const env={ix,loadSido:async()=>units,loadNR:async(f,c)=>{calls.push(c);return docs[c]}};
  let count=0; const check=(v,label)=>{assert.ok(v,label);count++};
  for(const max of [5000,6750,7000,8500,10000,20000,32000,40000]) {
    calls.length=0;
    const r=await B.run({region:'서울',kind:'apt',deal:'jeonse',max,n:'all'},env);
    const a=r.value?.items||[];
    check(new Set(calls).size===10,'requested all 10 districts');
    check(a.every(x=>x.price<=max&&x.trades6>=2),'budget/sample');
    check(a.every(x=>!['renew','unknown','single','nullRent'].includes(x.apt)),'renew/unknown/missing/single');
    check(a.every(x=>x.apt!=='outlier'||max>=32000),'whole sample median');
    check(a.filter(x=>x.apt==='valid').every(x=>x.price===6750&&x.area===35&&x.detail.includes('jeonse/?')&&decodeURIComponent(x.detail).includes('b=40㎡ 이하')),'small area and exact band');
    check(a.filter(x=>x.apt==='rentOnly').every(x=>!x.detail&&!x.map),'no false link');
    check(r.asOf.includes('2026-12-18'),'last contract date');
    check(r.value.notes.some(x=>x.includes('10개 구')),'coverage');
    check(a.some(x=>x.apt==='valid')===(max>=6750),'expected valid');
    check(a.some(x=>x.apt==='rentOnly')===(max>=6500),'expected rental-only');
  }
  const r=await B.run({region:'서울',kind:'apt',deal:'jeonse',max:10000,min:7000,n:'all'},env);
  check(!(r.value.items||[]).some(x=>x.price<7000),'min');
  const missing={...env,loadNR:async(f,c)=>c===codes[0]?null:docs[c]};
  const m=await B.run({region:'서울',kind:'apt',deal:'jeonse',max:10000,n:'all'},missing);
  check(m.value.notes.some(x=>x.includes('9개')),'partial coverage');
  return count;
}
if(require.main===module)main(B).then(n=>console.log('rent evidence checks:',n)).catch(e=>{console.error(e);process.exitCode=1});
module.exports=main;
