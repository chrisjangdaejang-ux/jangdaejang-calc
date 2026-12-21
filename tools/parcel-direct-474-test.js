// #474 + #505. No network, no keys. The handler, tool dispatcher and gateway are real.
'use strict';
const assert=require('node:assert/strict');
const H=require('../assets/assistant-hybrid'),L=require('../assets/llm-gateway');
const T=require('../assets/trade-list'),FX=require('./parcel-1221-fixture.json');
global.fetch=()=>{throw Error('unexpected external request');};
const q='가상군 가상면 가상리 123-4번지 시세 알려줘';
const notes='집합건물은 전유면적과 대지권을 먼저 확인해야 합니다.';
const earlier='땅을 37억에 사서 49억에 팔면 양도세는?';
const info={live:true,first:1,hq:earlier,users:[earlier],turns:[{r:'u',t:earlier},{r:'b',k:'card',t:'양도세 17억입니다.'}]};
let checks=0;
async function check(answer,accept,mode='',question=q){
  const seen=[],screen=[],addresses=[];
  global.JDJ_ASTREAM_VIEW=x=>screen.push(x);
  const E={today:'2026-12-21',landAddrFull:async addr=>{
    addresses.push(addr);
    if(mode==='fail')return {ok:false,err:'notfound'};
    return {ok:true,asOf:'2026-12-21',sgg:'12770',emd:'회진면',feat:{area:84,jimok:'대'},
      bx:{n:1,plat:84,tot:200,main:{use:'제1종근린생활시설',regstrGbCdNm:mode==='general'?'일반':'집합'}},
      price:[['2026',700000]]};
  },parcelTx:async k=>mode==='general'||mode==='block'?(FX[k]||[]).map(t=>T.txRow(k,t)).sort((a,b)=>b.date-a.date):null};
  const gw=L.create({on:true,provider:'server',dev:'offline',pub:true,limits:{msLive:100},post:async(o,h)=>{
    seen.push({body:JSON.parse(JSON.stringify(o)),lookups:addresses.length});
    h.onDelta('거래는 21건입니다. ');
    if(o.start && !o.fix && mode!=='missing'){
      const call={name:mode==='wrong'?'transfer_tax':'parcel_info',arguments:'{"addr":"다른동 999번지"}',call_id:'p'};
      return {ok:true,step:'tools',items:[],calls:mode==='repeat'?[call,{...call,call_id:'q'}]:[call]};
    }
    if(mode==='outage')return {ok:false,why:'error'};
    if(mode==='delay')await new Promise(resolve=>setTimeout(resolve,30));
    return {ok:true,step:'final',text:answer};
  }});
  let sessions=0;
  const r=await H.create({gw:{chat:(...args)=>{sessions++;return gw.chat(...args);}},E,parcelWait:mode==='delay'?10:300}).handle(question,null,info);
  assert.equal(sessions,1);
  assert.equal(seen[0].lookups,0);
  assert.deepEqual(seen[0].body.start.turns,[]);
  assert.equal(seen[0].body.start.cand,'');
  assert.deepEqual(seen[0].body.start.tools,['parcel_info']);
  assert.doesNotMatch(JSON.stringify(seen[0].body.start),/양도세|17억|37억|49억|가상리|123|157/);
  assert.deepEqual(screen,[]);
  assert.deepEqual(addresses,['가상군 가상면 가상리 123-4']);
  if(seen[1]?.body.items)assert.doesNotMatch(JSON.stringify(seen[1].body.items),/123-4|가상리|다른동|양도세|37억/);
  assert.equal(r.trace.live,accept,mode+' '+answer);
  const h=r.msgs[0].hy;
  if(mode!=='fail')assert(h.tradeTables?.length);
  if(mode!=='general' && mode!=='fail'){
    assert(r.trace.priceHold);
    assert(!h.tradeTables.some(t=>/추정 금액/.test(JSON.stringify(t))));
  }
  if(accept)assert(h.t.includes(answer));
  else assert(!h.t.includes(answer));
  ++checks;
}
(async()=>{
  for(const claim of ['구분상가 거래는 0건입니다.','거래는 21건입니다.','대지 면적은 200㎡입니다.',
    '시세는 84억 원입니다.','거래는 123건입니다.','양도세는 37억 원입니다.','시세는 17억 원입니다.',
    '실거래는 989898건입니다.','회진면에 없었습니다.'])await check(notes+' '+claim,false);
  await check(notes+' 구분상가 거래는 21건입니다.',false,'block');
  await check(notes+' 실거래는 21건입니다.',false,'fail');
  for(const mode of ['missing','wrong','outage','delay'])await check(notes,false,mode);
  await check(notes,true,'repeat');
  await check(notes+' 대지 84㎡, 연면적 200㎡입니다.',true);
  await check(notes,true,'','가상군  가상면 가상리 123 - 4번지 시세 알려줘');
  await check('비교 건물과의 입지와 용도 차이를 먼저 따져 보세요.',true,'general');
  await check('회진면 건물의 거래를 참고한 추정 시세는 9,900만 원입니다.',true,'general');
  console.log('PASS #474/#505 '+checks+' offline direct parcel checks');
})().catch(e=>{console.error(e);process.exitCode=1;});
