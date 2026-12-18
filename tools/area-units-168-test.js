'use strict';
const assert=require('node:assert/strict'),U=require('../assets/area-units'), A=require('../assets/ask-core'),H=require('../assets/home-query'),C=require('../assets/check-core'),G=require('../assets/guide-core'),M=require('../assets/asst-market'),R=require('./assistant-eval/run');
H.setDict(require('../assets/bjd.json'));
(async()=>{
 for(const [n,qs] of [[59,['24평','25평형','스물다섯 평','이십오 평형','25 평 형','스물네 평형']],[84,['33평','34평형','삼십사 평','서른네 평형','국평','국민 평형']]]){
   for(const t of qs){
     assert.equal(A.clean('은마 '+t).hint.area,n,t);
     assert.equal(C.parseArea(t).estExcl,n,t);
     assert.equal(G.extract(t,{}).area,n,t);
     assert.equal(M.bandOf(t),n,t);
     for(const g of Object.values(H.DICT.g)){
       const q=H.parse(g.sido+' '+g.name+' 아파트 '+t+' 매매').Q;
       assert.ok(q.area.lo<=n && q.area.hi>=n+1 && q.area.hi<n+2,t);
       assert.deepEqual(H.fromUrl(H.hqParam(q)).area,q.area);
     }
   }
 }
 assert.equal(U.read('전용 25평').area,82.65);
 assert.equal(U.read('34평당'),null);
 assert.equal(A.clean('은마 전용 25평').hint.area,82.65);
 assert.match(U.label(84.98),/33~34평형 추정/);
 assert.match(U.label(59.9),/24~25평형 추정/);
 assert.match(U.label(84.98,true,112.4),/공급 약 34평형/);
 assert.doesNotMatch(U.label(84.98,false),/평형/);
 const z=await R.converse(['은마아파트 서른네 평형 실거래가','그럼 25평은?'],R.envOf());
 assert.match(z.text.slice(0,z.per[1].start),/33~34평형/);
 assert.match(z.text.slice(z.per[1].start),/59㎡ 안팎 거래를 확인하지 못/);
 assert.doesNotMatch(z.text.slice(z.per[1].start),/억/);
 console.log('평형 인식 및 지도 조건 보존',Object.keys(H.DICT.g).length*12,'건, 전용 평·단지 후속 질문 확인');
})().catch(e=>{console.error(e);process.exitCode=1});
