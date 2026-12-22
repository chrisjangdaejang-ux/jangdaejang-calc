'use strict';
const assert = require('node:assert/strict'), A = require('../assets/assistant-tools'), H = require('../assets/assistant-hybrid'), T = require('../tax/tax-engine'), G = require('../assets/guide-core'), M = require('../assets/mine-core');
const base = { T,G,M,today:'2026-12-22' };
let n=0;
function check(label, test) { assert.ok(test,label); console.log('PASS '+label); n++; }
async function chat(q, calls, E=base, turns=[]) {
  return H.chatAnswer({chat:async (_, cb)=>{const results=[];for (const [tool,args] of calls) results.push({tool,args,r:await cb(tool,args)});return {ok:true,text:'2주택 세금은 550만원. 다른 단지 시세 99억원입니다.',results,cands:[]};}},E,q,{noPre:true,turns},null);
}
(async()=>{
  const cases=[['상가','comm'],['건물','building'],['토지','land'],['농지','farmland']];
  for(const [label,kind] of cases){
    const args={price:50000,houses:2};
    const x=await chat(label+' 5억 취득세 얼마야? 2주택 보유 중',[['acq_tax',args]]);
    const expected=T.acqTaxKind({kind,price:500000000,corp:false,over85:false}).total;
    check(label+' 취득세 원 단위 동일',x.trace.res[0].r.value.total_won===expected);
    check(label+' 화면 결과/계산기 링크 동일',x.msgs[0].hy.t.includes(expected.toLocaleString('ko-KR')+'원') && !x.msgs[0].hy.t.includes('2주택') && x.msgs[0].hy.links[0].href==='tax/#kind' && x.msgs[0].hy.cond.href==='tax/#kind');
    const req={acq:'2010',acqp:50000,salep:80000,hh:2,live:'none'};
    const y=await chat(label+' 2010년 5억에 사서 8억에 팔면 양도세? 2주택 보유',[['transfer_tax',req]]);
    const expected2=T.cgtNonHouse({kind,acqDate:'2010-12-31',saleDate:base.today,acqPrice:500000000,salePrice:800000000,expenses:0,nonBiz:false}).total;
    check(label+' 양도세 원 단위 동일',y.trace.res[0].r.value.total_won===expected2);
    check(label+' 양도세 화면 결과 동일',y.msgs[0].hy.t.includes(expected2.toLocaleString('ko-KR')+'원')&&!y.msgs[0].hy.t.includes('2주택'));
  }
  const amb=await chat('상가와 아파트 5억 취득세 비교해줘',[['acq_tax',{price:50000,houses:2}]]);
  check('혼합 유형 확인 전 숫자 미표시',!amb.trace.res.length&&!amb.msgs[0].hy.t.includes('550'));
  const d1={code:'11680',dong:'가상동',apt:'가상아파트1차',jibun:'1',n:10},d2={...d1,apt:'가상아파트2차',n:100};
  const lookup=async (name,r)=>A.run({tool:'danji_find',args:{name}},{M,findDanji:async()=>r});
  check('다른 차수 자동 확정 차단',!(await lookup(d1.apt,{pick:d2,loose:true})).ok);
  check('잘못된 후보 자동 확정 차단(느슨함 플래그 없음)',!(await lookup(d1.apt,{pick:d2})).ok);
  check('거래량 우세 동명 단지 차단',!(await lookup(d1.apt,{pick:d1,dominant:true})).ok);
  check('동명 복수 후보 차단',!(await lookup(d1.apt,{cands:[d1,{...d1,dong:'다른동'}]})).ok);
  const exact=await lookup(d1.apt,{pick:d1});
  check('정확한 이름 그대로 조회',exact.ok&&exact.value.apt===d1.apt);
  check('확정 단지의 지번 변경 차단',H.groundArgs('recent_trades',{danji:{...exact.value,jibun:'2'}},[d1.apt],[{tool:'danji_find',r:exact}],{today:base.today}).miss.includes('danji'));
  check('확정 단지의 동 변경 차단',H.groundArgs('recent_trades',{danji:{...exact.value,dong:'다른동'}},[d1.apt],[{tool:'danji_find',r:exact}],{today:base.today}).miss.includes('danji'));
  check('미확정 후보 직접 시세 요청 차단',H.groundArgs('recent_trades',{danji:d1},[d1.apt],[{tool:'danji_find',r:{ok:false,why:'many',value:{cands:[d1]}}}],{today:base.today}).miss.includes('danji'));
  const y=await chat(d1.apt+' 시세 알려줘',[['danji_find',{name:d1.apt}],['recent_trades',{danji:d2}]],{...base,findDanji:async()=>({pick:d2,loose:true})});
  check('다른 단지와 가짜 가격 화면 노출 차단',!y.msgs[0].hy.t.includes('99억')&&y.msgs[0].hy.t.includes('확인')&&!y.msgs[0].hy.links.some(l=>l.href.startsWith('mine/')));
  const alias={code:'11710',dong:'잠실동',apt:'주공아파트 5단지',jibun:'27'};
  check('공용 정규화와 위치 일치 별칭 유지',(await lookup('잠실주공5단지',{pick:alias})).ok);
  console.log(n+'/'+n+' targeted PASS');
})().catch(e=>{console.error(e);process.exitCode=1;});
