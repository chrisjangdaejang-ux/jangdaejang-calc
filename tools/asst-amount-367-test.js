'use strict';
// 실제 조합 질문과 도구 호출 모양을 이용한다. 외부 API 호출은 없다.
const assert=require('node:assert/strict');
const gateway=require('../assets/llm-gateway');
async function replay(say, tool, args, result, answer) {
  let start, hit=0;
  const client=gateway.create({on:true,provider:'server',dev:'mock',pub:1,limits:{msLive:50},post:async body=>{
    if (!start) {
      start=body.start;
      if(tool)return {ok:true,step:'tools',items:[],calls:[{name:tool,arguments:JSON.stringify(args),call_id:'c'}]};
    }
    return {ok:true,step:'final',text:answer||'공고를 확인해 주세요.'};
  }});
  const turn=await client.chat({text:say.at(-1),turns:say.slice(0,-1).map(t=>({r:'u',t}))},async()=>{hit++;return result||{ok:true}});
  return {turn,hit,cand:start.cand};
}
const sale=['춘천시 건물 매매가 이십오억 원 기준 임대 수익률 계산해 줘','상가로 바꾸면요?','그럼 취득세는요?'];
const sub=['경기도 성남시 분당구 아파트 분양 6억 원리짜 청약하려면 부뭐터 준비해야 해?','당첨되면 계약금이랑 중도그믄 얼마 필요해여?'];
const info={ok:true,value:{nums:[{k:'계약금',v:'보통 분양가의 10~20%'},{k:'중도금',v:'보통 분양가의 60% 안팎'}]}};
(async()=>{
  const buy=await replay([...sale,'아 예산은 팔천이야'],'acq_tax',{price:8000});
  assert.equal(buy.hit,0);assert.match(buy.turn.text,/25억.*8,000만.*24억 2,000만/);
  assert.equal((await replay([...sale,'아 예산은 팔천이야'],'acq_tax',{price:250000})).hit,1);
  assert.equal((await replay([...sale,'매매가를 8천으로 바꿔'],'acq_tax',{price:8000})).hit,1);
  assert.equal((await replay([...sale,'새 질문 예산 8천'],'acq_tax',{price:8000})).hit,1);
  const rights=await replay(['경상남도 진주시에 5억 5천만 원짜리 분양권 매매하려는데 보유세 계산해 줘','취득세는? ㅇㅇ','아 예산은 3억 5천이야 ㅠ'],'calc_card',{q:'진주시 분양권 매매가 3억 5천만 원, 취득세'});
  assert.equal(rights.hit,0);assert.match(rights.turn.text,/2억/);
  const change=[...sub,'금액은 3억으로 바게꿀여'];
  assert.match((await replay(sub,'rule_info',{},info)).turn.text,/6,000만.*3억 6,000만.*1억 8,000만/);
  const three=(await replay(change,'rule_info',{},info)).turn.text;
  assert.match(three,/3,000만.*1억 8,000만.*9,000만/);assert.match(three,/6,000만.*1억 8,000만.*6,000만/);
  assert.doesNotMatch((await replay(change,'rule_info',{},{})).turn.text,/납부 예시/);
  assert.doesNotMatch((await replay([...sub,'중도금 이자는 얼마야?'],'rule_info',{},info)).turn.text,/납부 예시/);
  const lease=['전북특별자치도 군산시 단독주택 전세 시장 내년엔 어떻게 될 것 같아요? 칠천 생각해요','보증보험 가입되는 금액이야?','완주군이랑 비교하면요?'];
  for(let i=1;i<=3;i++)assert.match((await replay(lease.slice(0,i))).cand,/7,000만/);
  assert.match((await replay(['부산 전세 일억 오천인데','집주인이 법인이래요','아 보증금은 삼억이야'])).cand,/3억/);
  assert.doesNotMatch((await replay(['월세 80만원','아 보증금은 3억'])).cand,/전세/);
  assert.doesNotMatch((await replay(['전세 3억','월세로 바꿀게','보증금은 1억'])).cand,/전세/);
  console.log('예산·매매가·납부금·보증금 문맥 시험 통과');
})().catch(e=>{console.error(e);process.exitCode=1});
