// #474. Actual parcel handler + gateway, injected transport. All subjects synthetic.
'use strict';
const assert=require('node:assert/strict');
const H=require('../assets/assistant-hybrid'), L=require('../assets/llm-gateway');
const AP=require('../assets/asst-parcel'), T=require('../assets/trade-list');
const FX=require('./parcel-1221-fixture.json');
global.fetch=()=>{throw Error('offline only');};
const q='가상군 가상면 가상리 123번지 시세', today='2026-12-21';
const ix={m0:'202312',m1:'202612',miss:[],g:'12770',k:'comm',y:{}};
const indexed=(idx,rows=[],years=[])=>Object.assign(rows,{tx:{idx,years,fail:[]}});
const unit={date:'20260203',dong:'가상읍',area:50,amt:8000};
function env(hold,units){
  return {today,landAddrFull:async()=>({ok:true,sgg:'12770',emd:'회진면',asOf:today,
    bx:{main:{regstrGbCdNm:hold?'집합':'일반',use:'제1종근린생활시설'},n:1,plat:200,tot:120},
    feat:{area:200,jimok:'대'},price:[['2026',700000]]}),
    parcelTx:async k=>k==='comm'?units:(FX[k]||[]).map(x=>T.txRow(k,x)).sort((a,b)=>+b.date- +a.date)};
}
let count=0;
async function test(E,answer,accept){
  const gw=L.create({on:true,provider:'server',dev:'offline',pub:true,limits:{msLive:90},
    post:async o=>o.start?{ok:true,step:'tools',items:[],calls:[
      {name:'parcel_info',arguments:'{"addr":"조회 대상 주소"}',call_id:'p'}]}:{ok:true,step:'final',text:answer}});
  const local=await AP.build(q,E);
  const r=await H.create({gw,E}).handle(q,null,{live:true});
  assert.equal(r.trace.live,accept,answer);
  assert.deepEqual(r.msgs[0].hy.tradeTables,local.msgs[0].hy.tradeTables);
  if(accept)assert(r.msgs[0].hy.t.startsWith(answer));
  else assert.equal(r.msgs[0].hy.t,local.msgs[0].hy.t);
  ++count;
}
(async()=>{
  const note='집합건물이라 매매 범위를 확인해야 합니다. ';
  for(const units of [null,[],indexed({y:{2017:1},from:'20170101',to:'20171231'}),
    indexed({...ix,m1:'202611'}),indexed({...ix,m0:'202401'}),indexed({...ix,miss:['202404']}),
    indexed({...ix,y:{'2026':1}}),indexed({...ix,g:'12999'}),indexed({...ix,k:'land'})]){
    const E=env(true,units),r=await AP.build(q,E);
    assert.match(r.msgs[0].hy.t,/건수를 판단하기 어려워/);
    await test(E,note+'회진면 0건입니다.',false);
  }
  const E=env(true,null);
  for(const t of ['실거래는 0건입니다.','실거래는 21건입니다.','실거래가 없습니다.',
    '대지 120㎡입니다.','토지면적 120㎡입니다.','연면적 200㎡입니다.','대지 １２０㎡입니다.',
    '주차 21대입니다.','통건물 거래 21건입니다.'])await test(E,note+t,false);
  await test(E,note+'대지 200㎡, 연면적 120㎡입니다.',true);
  await test(E,note+'정확한 권리 범위를 등기부에서 확인하세요.',true);
  await test(env(true,indexed(ix)),note+'시·군·구 전체 0건입니다.',true);
  const full=env(true,indexed({...ix,y:{2026:1}},[unit],['2026']));
  await test(full,note+'2026년 12월 21일 기준 구분상가 거래는 회진면 0건, 시·군·구 전체 1건입니다.',true);
  await test(full,note+'회진면 1건입니다.',false);
  await test(full,note+'시·군·구 전체 0건입니다.',false);
  const G=env(false,null), B=await AP.build(q,G);
  await test(G,'종합 추정 시세는 약 '+AP.won(B.est.mid)+' 전후입니다.',true);
  await test(G,'대상 대지는 38㎡ 더 넓고 연면적은 69.6㎡ 더 작아요. 대지 기준 추정 상한은 1억 4,000만 원입니다.',true);
  await test(G,'대지 기준 추정 상한은 1억 4,000만 원입니다.',true);
  for(const claim of ['추정 시세는 200억 원입니다.','추정 시세는 21억 원입니다.','추정 시세는 구십구억 원입니다.',
    '추정 시세는 ２００억 원입니다.','추정 시세는 120만 원입니다.','연면적 기준 추정 상한은 1억 4,000만 원입니다.',
    '추정 시세 참고용으로 대지 120㎡입니다.','대상 대지는 38㎡ 더 작아요. 추정에 참고하세요.'])await test(G,claim,false);
  console.log('PASS #474 '+count+' offline parcel checks');
})().catch(e=>{console.error(e);process.exitCode=1;});
