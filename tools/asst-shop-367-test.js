'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../assets/assistant-hybrid'),'utf8');
const mod={exports:{}},ctx={module:mod,JDJ_ATOOLS:{NAMES:[],TOOLS:{},run:async()=>({ok:true})},JDJ_GUIDE_CORE:require('../assets/guide-core')};
vm.runInNewContext(src.replace('const API = { webWant','const API = { chatAnswer, webWant'),ctx);
const ask='강원특별자치도 양양군 상가 점포 월세 보증금 500만원에 월 30만 매물 추천';
async function test(t,prev,blocked){
 let called=false;
 const gw={chat:async (req,run)=>{
   called=true;
   const result=await run('budget_search',{region:'양양군',deal:'wolse',kind:'apt',deposit_max:500,rent_max:30});
   assert.equal(result.why==='non_housing_search',blocked,t);
   return {ok:false};
 }};
 await mod.exports.chatAnswer(gw,{},t,{turns:prev.map(t=>({r:'u',t})),noPre:true});
 assert.ok(called);
}
(async()=>{
 await test(ask,[],true);
 await test('관리비 적은 곳으로',[ask],true);
 await test('아 보증금은 1천이야',[ask,'관리비 적은 곳으로','월세 세액공제도 받을 수 있어?'],true);
 await test('아파트로 바꾸면?',[ask],false);
 await test('상가 근처 아파트 월세 찾아줘',[],false);
 await test('오피스텔 월세 찾아줘',[],false);
 await test('상가 말고 빌라',[ask],false);
 await test('아파트 근처 상가 임대',[],true);
 await test('아파트 말고 점포',[ask],true);
 await test('새 질문이야',[ask],false);
 console.log('상가에 아파트 검색 차단 및 주택 전환 통과');
})().catch(e=>{console.error(e);process.exitCode=1});
