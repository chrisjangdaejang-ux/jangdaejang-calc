'use strict';
// 표면상 키워드가 맞아도 사용자가 추가·수정한 조건이 틀리면 실패.
const assert=require('node:assert/strict');
const R=require('./assistant-eval/run');
const cases=require('./assistant-eval/spoken-168');
const G=require('../assets/guide-core');
const H=require('../assets/home-query');
const A=require('../assets/asst-volume');
const targets={
 sell_when:/송파구.*갈아타기 희망/,buy_when:/현재 전세/,move_time:/이사까지 한달/,
 switch_order:/보유 주택 한 채/,rent_to_buy:/보증금 4억/,rebuild_live:/현금 8억/,
 deposit_safe:/빌라 전세 보증금 2억/,rent_raise:/보증금은 3억/,rent_rate:/월세 90만원/,
 guarantee:/보증금은 2억/,auction:/유성구 아파트/
};
(async()=>{
 assert.match(G.heard('내 돈은 8억이야',{}),/현금 8억/);
 assert.equal(G.activeSummary('다시 정리해 줘',null,R.D),'');
 assert.equal(A.nextMap(A.seedOf('서울 강남구 공장 매매 지도'),'송파구 취득세',H),'');
 let n=0;
 for(const c of cases){
   if(c.id==='서울전세'){
     let state;
     for(const t of c.turns)state=(await H.turn(t,state,{})).S;
     assert.equal(state.Q.searchCity,'서울');
     assert.equal(state.Q.budget.hi,80000);
     assert.deepEqual(state.Q.deal,['jeonse']);
     assert.deepEqual(state.Q.commute,{station:'삼성역',minutes:30});
     n++;
   }else if(targets[c.id]){
     const r=await R.converse(c.turns,R.envOf());
     assert.match(r.text.slice(r.per[2].start),targets[c.id],c.turns.join(' → '));
     n++;
   }
 }
 assert.equal(n,144);
 console.log('구어체·후속 조건 확인',n);
})().catch(e=>{console.error(e);process.exitCode=1});
