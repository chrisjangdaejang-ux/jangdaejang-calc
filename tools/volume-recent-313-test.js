'use strict';
// 2026-12-14 gh-pages data/index.json 시군구별 계약 월 배열 발췌
const assert = require('node:assert/strict');
const V=require('../assets/volume-core'), H=require('../assets/assistant-hybrid'), A=require('../assets/asst-volume'), T=require('../assets/assistant-tools');
const ix={"months":["202312","202401","202402","202403","202404","202405","202406","202407","202408","202409","202410","202411","202412","202501","202502","202503","202504","202505","202506","202507","202508","202509","202510","202511","202512","202601","202602","202603","202604","202605","202606","202607","202608","202609","202610","202611"],"updated":"2026-12-14","dataTo":"202611","sgg":{"11350":{"c":[140,186,200,276,299,312,429,703,496,240,257,245,202,194,339,543,367,504,783,310,350,560,608,230,459,517,739,717,997,851,671,731,523,417,492,379]},"11710":{"c":[134,202,180,318,340,423,592,704,445,184,236,264,257,310,691,874,127,379,624,369,151,362,597,416,296,336,264,266,587,590,274,308,168,154,249,175]}}};
const land={sido:[{n:'서울특별시',g:[{c:'11350',n:'노원구'},{c:'11710',n:'송파구'}]}]};
const reset=()=>V.setFetch(async u=>u.endsWith('/land/index.json')?land:ix);
const ctx=require('./guide-eval/ctx.json'),E={G:require('../assets/guide-core'),VOL:V,ctx,sggList:ctx.sgg,sidoList:ctx.sido};
(async()=>{
  reset();
  for(const [region,q,months,expected] of [
    ['노원구','노원구 아파트 거래량 작년이랑 비교해줘',12,[1432,1518,379]],
    ['송파구','송파구 아파트 요즘 거래 많이 돼?',1,[571,1110,175]]]){
    const g=H.groundArgs('trade_volume',{kind:'apt',region,months},[q],[],{});
    assert.deepEqual(g.miss,[]);
    const a=await T.run({tool:'trade_volume',args:g.args},E), v=a.value;
    assert.deepEqual([v.now,v.yago,v.provisional.count],expected);
    assert.equal(v.to,'202610');
    assert.match(a.basis.join(' '),/11월.*잠정/);
    const b=await A.answer(q,E);
    assert.match(b.say,new RegExp('11월.*'+expected[2]+'건'));
    assert.deepEqual(b.r.value,v);
  }
  for(const n of [0,null]){
    ix.sgg['11350'].c[35]=n; reset();
    const x=await V.query({kind:'apt',code:'11350'});
    assert.equal(x.value.provisional?.count,n===0?0:undefined);
  }
  console.log('노원·송파 직접 답변과 AI 도구 일치, 신고 중 0·결측 구분');
})().catch(e=>{console.error(e);process.exitCode=1;});
