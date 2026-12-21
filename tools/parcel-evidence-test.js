// #470. Full handler → gateway → captured request. Offline response transport.
// Only the existing published district trades are real. All subjects are synthetic.
'use strict';
const assert = require('node:assert/strict');
const H = require('../assets/assistant-hybrid.js');
const AP = require('../assets/asst-parcel.js');
const GW = require('../assets/llm-gateway.js');
const G = require('../assets/guide-core.js');
const R = require('../assets/asst-rule-tools.js');
const L = require('../assets/trade-list.js');
const FX = require('./parcel-1221-fixture.json');
const address = '가상군 예시면 예시리 ' + [416, 6].join('-');
const query = address + '번지 시세 알려줘';
const today = '2026-12-21';
const info = {first:1, live:true, turns:[{r:'u',t:'토지 7억에 팔면 양도세는?'},{r:'b',k:'card',t:'분양가 17억'}]};
const checked = '집합건물이라 호실별 전유면적과 대지권을 확인하기 전에는 시세를 추정하기 어렵습니다.';
let runs = 0;
function subject(type, floor=120) {
  return {ok:true, asOf:today, label:address, sgg:'12770', emd:'회진면',
    feat:{area:200,jimok:'대'}, bx:{n:1,plat:200,tot:floor,atch:[],
      main:{area:floor,regstrGbCdNm:type,use:'제1종근린생활시설',year:2000,floors:1}}};
}
global.fetch = () => {throw Error('unexpected network request');};
async function run(j, answer=checked, broken=false, t=query) {
  const E = {today, G, rules:R.make({G}), landAddrFull:async a=>{assert.equal(a,address);return j;},
    parcelTx:async (k,c)=>{
      assert.equal(c,'12770');
      if(k==='comm' && broken==='units')return [
        {date:'20260201',dong:'가상읍 가상리',area:69,amt:9000},
        {date:'20260202',dong:'회진면 가상리',area:55,amt:8900,share:1},
        {date:'20260203',dong:'회진면 가상리',area:55,amt:8900,cancelled:true}];
      const a=(FX[k]||[]).map(x=>L.txRow(k,x)).sort((a,b)=>+b.date- +a.date);
      if(broken==='error')throw Error('temporary failure');
      if(broken===k)a.tx={fail:['missing']};
      return a;
    }};
  const delivered=[], screen=[];
  global.JDJ_ASTREAM_VIEW = v=>screen.push(v);
  const gw=GW.create({on:true, provider:'server', pub:true, dev:'offline', limits:{msLive:300}, post:async(o,h)=>{
    if(o.start){
      assert.equal(o.start.cand,'');
      delivered.push({start:o.start});
      return {ok:true,step:'tools',items:[],calls:[{name:'parcel_info',arguments:'{"addr":"조회 대상 주소"}',call_id:'p'}]};
    }
    delivered[0].evidence=o.items[0].output;
    if(h?.onDelta)h.onDelta('가려진 번지입니다. 분양가 17억입니다.');
    return {ok:true,step:'final',text:answer};
  }});
  gw.state.srvLive=true;
  const r=await H.create({gw,E,parcelWait:500}).handle(t,null,info);
  assert.deepEqual(screen,[]);
  assert.doesNotMatch(JSON.stringify(delivered), /416-6|예시리|양도세|분양가|17억|7억에/);
  assert.equal(r.msgs.length,1);
  const card=r.msgs[0].hy;
  if(r.trace.priceHold){
    assert.equal(AP.follow('보증금 5천에 월세 250',r.hst),null);
    assert.doesNotMatch(JSON.stringify(card),/가려|양도세|분양가|희망가|추정 금액|수익률|억|만원|만 원|88%|9900/);
    assert.match(delivered[0].evidence,/총액 산정 보류/);
  }
  ++runs;
  return {r,card,packet:delivered[0]};
}
(async()=>{
  const a=await run(subject('집합')), b=await run(subject('집합',990));
  assert(a.r.trace.live && a.r.trace.priceHold && b.r.trace.priceHold);
  assert.match(a.card.t,/집합건물이라/);
  assert.notDeepEqual(a.packet,b.packet);
  assert.match(a.packet.evidence,/120㎡/);assert.match(b.packet.evidence,/990㎡/);
  assert.match(a.packet.evidence,/최근 2년 4건 중 직거래 4건/);
  assert.match(a.packet.evidence,/구분 거래 자료를 다 확인하지 못해/);
  const local=await run(subject('집합'),checked,'units');
  assert.match(local.packet.evidence,/회진면 0건, 시·군·구 전체 1건 .*가상읍 1건/);
  assert.doesNotMatch(local.packet.evidence,/9000|가상리/);
  const missing=await run(subject(''),'일반·집합 구분을 확인해야 해요.');
  assert.match(missing.packet.evidence,/일반·집합 미확인/);
  const general=await run(subject('일반'),'비교 거래에 근거한 추정치이며 실제 매매가와 다를 수 있습니다.');
  assert(!general.r.trace.priceHold && general.r.trace.live);
  const comparison = '대상 대지는 38㎡ 더 넓고 연면적은 69.6㎡ 더 작아요. 대지 기준 추정 상한은 1억 4,000만 원입니다.';
  const evidence = general.packet.evidence;
  assert.match(evidence,/비교계산/);
  assert.deepEqual(GW.numGuard(comparison,[evidence]).dropped,[]);
  assert(GW.numGuard('면적 차이는 73.85㎡이며 추정 상한은 1억 4,359만 원입니다.',[evidence]).dropped.length);
  assert.deepEqual(GW.numGuard(comparison,[evidence.split('비교계산')[0]]).dropped.length>0,true);
  assert.match(JSON.stringify(general.card.tradeTables),/추정 금액/);
  for(const k of ['land','bldg','error'])assert.match((await run(subject('일반'),'일부 자료가 누락되어 확인이 필요합니다.',k)).packet.evidence,/일부 거래 자료/);
  for(const [patch,reason] of [[{n:2},/여러 동/],[{plat:300},/합계가 달라/],[{atch:[{}]},/부속 필지/],[{atch:[{area:15}],plat:215},/매매 포함/]]){
    const j=subject('일반');Object.assign(j.bx,patch);
    assert.match((await run(j,'매매 범위 확인이 필요합니다.')).packet.evidence,reason);
  }
  const asked=await run(subject('집합'),checked+' 대상은 어느 호실인가요? 매매 범위를 확인해 주세요.');
  assert.equal(asked.card.t.split('?').length,2);
  const many=await run({...subject('일반'),many:true});
  assert(!JSON.parse(many.packet.evidence).ok && many.r.trace.fail==='many' && !many.r.trace.live);
  for(const text of ['집합건물 시세는 9억 원으로 확인됩니다.','집합건물은 삼억 원으로 확인됩니다.',
    '집합건물의 대지면적은 120㎡, 연면적은 200㎡로 확인됩니다.', '번지가 가려져 확인이 어렵습니다.',
    '집합건물도 분양가를 확인하세요.', '집합건물의 수익률은 88%로 확인됩니다.']){
    const f=await run(subject('집합'),text);
    assert(!f.r.trace.live && f.r.trace.priceHold && !f.card.t.includes(text),text);
  }
  // Records-only queries do not share a prior sale price or use nearby buildings.
  const parcel=subject('집합');
  Object.assign(parcel,{rules:[['가상지구','일부포함']],house:[['2025',50000000]],price:[['2026',105000]]});
  parcel.bx.floors=[['지상',1,'단독주택',56.78]];
  const realAddress=async()=>parcel;
  const recordsE={today,landAddrFull:realAddress};
  for(const term of ['건축물대장','토지이용계획확인서','공시지가','건축물대장과 층별 용도만 보여줘']){
    const q=address+'번지 '+term;
    assert(AP.want(q));
    const r=await H.create({E:recordsE}).handle(q,null,info);
    const shown=JSON.stringify(r.msgs);
    assert.match(shown,/가상지구 · 일부포함/);assert.match(shown,/56.78㎡/);assert.match(shown,/105,000원/);
    assert.doesNotMatch(shown,/종합 추정|시세 추정|대지 합계|양도세|분양가/);assert(!r.hst);
  }
  const missingRules=await AP.build(address+' 토지이용계획',{landAddrFull:async()=>({...parcel,rules:[],miss:['use']})});
  assert.match(JSON.stringify(missingRules.msgs),/조회 실패 · 규제 여부 미확인/);
  console.log('PASS #470 evidence, '+runs+' offline turns. Real handler and gateway, fixture transport.');
})().catch(e=>{console.error(e);process.exitCode=1;});
