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
  assert.match((await replay(change,'rule_info',{},{})).turn.text,/3억 원의 납부 예시/);   // 12/20: 이번 왕복에 규칙 안내가 없어도 집예보 규칙 자료(cy_pay)의 두 비율을 근거로(MX012 #2 재시험)
  assert.doesNotMatch((await replay([...sub,'중도금 이자는 얼마야?'],'rule_info',{},info)).turn.text,/납부 예시/);
  const lease=['전북특별자치도 군산시 단독주택 전세 시장 내년엔 어떻게 될 것 같아요? 칠천 생각해요','보증보험 가입되는 금액이야?','완주군이랑 비교하면요?'];
  for(let i=1;i<=3;i++)assert.match((await replay(lease.slice(0,i))).cand,/7,000만/);
  assert.match((await replay(['부산 전세 일억 오천인데','집주인이 법인이래요','아 보증금은 삼억이야'])).cand,/3억/);
  assert.doesNotMatch((await replay(['월세 80만원','아 보증금은 3억'])).cand,/전세/);
  assert.doesNotMatch((await replay(['전세 3억','월세로 바꿀게','보증금은 1억'])).cand,/전세/);
  /* engine #367 12/19 ② MX023: 예산 말한 뒤 '2주택이면 달라져?' — 예산을 가격으로 넣은 취득세는 매물 가격으로 바꿔 계산하고 되묻기만으로 끝내지 않음 */
  { const seen=[]; let start;
    const client=gateway.create({on:true,provider:'server',dev:'mock',pub:1,limits:{msLive:50},post:async body=>{ if(!start){start=body.start;return {ok:true,step:'tools',items:[],calls:[{name:'acq_tax',arguments:JSON.stringify({price:35000,houses:2,code:'48170'}),call_id:'c'}]};} return {ok:true,step:'final',text:'진주시는 비조정대상지역이라 2주택이어도 일반세율이에요. 5억 5,000만 원 기준 취득세 등은 605만 원으로 같아요.'}; }});
    const t=await client.chat({text:'아 저 집이 한 채 더 있어. 2주택이면 달라져?',turns:['경상남도 진주시에 5억 5천만 원짜리 분양권 매매하려는데 보유세 계산해 줘','취득세는? ㅇㅇ','아 예산은 3억 5천이야 ㅠ'].map(x=>({r:'u',t:x}))},async(n,a)=>{seen.push(a);return {ok:true,value:{tax:605}};});
    assert.equal(seen.length,1);assert.equal(seen[0].price,55000);
    assert.match(t.text,/2주택이어도 일반세율/);assert.doesNotMatch(t.text,/보유 현금인가요/);
    assert.doesNotMatch(start.cand,/보유 현금인가요/); }
  /* engine #367 12/19 ① MX012 #1: AI 가 계약금 금액만 말하고 중도금 금액을 빠뜨리면 납부 예시(중도금 금액 포함)를 붙임 */
  { const r=await replay(sub,'rule_info',{},info,'당첨되면 계약금으로 6,000만~1억 2,000만 원이 필요해요.');
    assert.match(r.turn.text,/중도금 60%는 3억 6,000만/); }
  { const r=await replay(sub,'rule_info',{},{ok:true,value:{nums:[{k:'계약금',v:'보통 분양가의 10~20%'},{k:'중도금',v:'보통 분양가의 60% 안팎'},{k:'예',v:'6,000만 원 · 3억 6,000만 원'}]}},'계약금 6,000만 원, 중도금 3억 6,000만 원이에요.');
    assert.doesNotMatch(r.turn.text,/납부 예시/); }
  { const r=await replay(sub,'rule_info',{},info,'중도금은 보통 분양가 6억 원의 60%를 여러 번 나눠 내요.');
    assert.match(r.turn.text,/중도금 60%는 3억 6,000만/); }   // 분양가만 있고 중도금 금액이 없는 글(12/20 재시험 MX012 #1)
  /* engine #367 12/19 ④ 종류 유지: 토지 2억 → '분양권은?' → '예산 10억' 에 토지 가격과 예산을 비교하지 않고 분양권 기준으로 */
  { const r=await replay(['울산 북구에 2억 원짜리 토지 매매 나왔는데 비싼 편이야?','분양권은?','아 예산은 10억이야 ㅇㅇ']);
    assert.match(r.cand,/\[대화 종류\][^\n]*마지막에 말한 종류는 분양권[^\n]*토지에서 바뀜/); assert.doesNotMatch(r.cand,/매매가 2억/); }
  { const r=await replay(['부평구 분양권 매매가 6억이면 시세에 맞는 거야? ㅎㅎ','아 예산은 10억이야 ㅇㅇ','초등학교 가까운 데로 ㅎㅎ'],'budget_search',{deal:'sale',max:100000,region:'부평구',kind:'apt'},{ok:true,value:{rows:[]}},'부평구 아파트 매매 실거래 기준 후보예요.');
    assert.match(r.turn.text,/^분양권은 후보 목록 자료가 없어서/); }
  { const r=await replay(['부평구 아파트 매매 10억 이하','초등학교 가까운 데로'],'budget_search',{deal:'sale',max:100000,region:'부평구',kind:'apt'},{ok:true,value:{rows:[]}},'부평구 아파트 매매 실거래 기준 후보예요.');
    assert.doesNotMatch(r.turn.text,/분양권/); assert.doesNotMatch(r.cand||'',/대화 종류/); }
  /* engine #367 12/19 ③ MX022: '12억짜리 단독주택 전세'의 12억은 보증금 — 전세대출 안내는 정책·보증기관 상한을 넘는다고 말하고 80% 금액(9억 6천)을 만들지 않음 */
  { const DS=require('../assets/asst-deal-scope.js'), G=require('../assets/guide-core.js');
    const st=DS.read(['서울 노원구에 12억짜리 단독주택 전세하면 몇 년 뒤엔 어까떨?','서울 마포구는 어떼?','전세대출은 얼까마지 돼요?'],{G});
    assert.equal(st.amounts.deposit.v,120000); assert.equal(DS.blockOf(st),'lease');
    const g=JSON.stringify(DS.guide(st,'loan_limit').value); assert.match(g,/정책 전세대출 대상이 아니고/); assert.match(g,/수도권 7억 원/); assert.doesNotMatch(g,/9억 6,?000/);
    assert.equal(DS.read(['9억짜리 아파트 전세 끼고 사면 대출 얼마?'],{G}).amounts.price.v,90000);
    const ri=G.infoAnswer('서울 마포구 단독주택 전세 12억 원 전세대출은 얼마까지 되나요?',{tool:true}); assert.equal(ri.id,'rent_in'); assert.doesNotMatch(JSON.stringify(ri),/9억 6,?000/);
    assert.match(G.infoAnswer('전세 3억 들어가려는데 전세대출 얼마',{tool:true}).head,/2억 4,000만/); }
  /* engine #491(12/24): 버팀목 기준상 최대 — 일반 70%·신혼/2자녀 80%, 지역 한도·보증금 상한(#367 MX001·MX013·MX056) */
  { const DS=require('../assets/asst-deal-scope.js'), G=require('../assets/guide-core.js'), hd=m=>DS.guide(DS.read(m,{G}),'loan_limit').value.head;
    assert.match(hd(['충북 음성군 단독주택 전세 요즘 거래 많아? 일억 삼천 정도로 보고 있어','보증금은 팔천으로 바꿀게요','전세대출은 얼마까지 돼요?']),/일반 5,600만 원, 신혼·2자녀 이상 6,400만 원/);
    assert.match(hd(['충북 음성군 빌라 전세 9천만 원 대출 한도?']),/6,300만 원.*7,200만 원/);
    assert.match(hd(['부산 기장군에서 다가구주택 전세 칠천으로 하려면 대출 한도가 어떻게 돼요?']),/4,900만 원.*5,600만 원/);
    assert.match(hd(['서울 마포구 빌라 전세 2억 대출 한도']),/일반 1억 2,000만 원, 신혼·2자녀 이상 1억 6,000만 원/);
    assert.match(hd(['부산 해운대구 아파트 전세 2억 5천 대출 한도']),/^전세 2억 5,000만 원이면 정책 전세대출\(버팀목\) 기준상 신혼·2자녀 이상 1억 6,000만 원까지/);
    assert.doesNotMatch(hd(['서울 마포구 빌라 전세 12억 대출 한도']),/버팀목\) 기준상/);
    assert.doesNotMatch(hd(['전세 1억 대출 한도']),/기준상/);   // 지역 모르면 상한이 달라 금액 안 냄
    assert.doesNotMatch(hd(['강남 상가 보증금 1억 대출 한도']),/버팀목\) 기준상/);
    assert.doesNotMatch(hd(['서울 마포구 빌라 전세 1억인데 갱신하면서 1억 1천으로 올리면 전세대출 얼마?']),/7,700만/);   // 갱신 증액은 신규 비율 상한 안 씀(ChatGPT 12/24)
    assert.match(hd(['충북 음성군 빌라 전세 9,999만 원 대출 한도?']),/6,999만 원/); }   // 내림
  /* engine #367 12/25 ③ RE-50219944682-MX032 담양: 월세 보증금 대출 — 청년 보증부월세대출 기준(보증금 6,500만·월세 70만 원 이하 집, 보증금 4,500만·월세 월 50만×24=1,200만) */
  { const DS=require('../assets/asst-deal-scope.js'), G=require('../assets/guide-core.js'), gv=m=>DS.guide(DS.read(m,{G}),'loan_limit').value;
    const a=gv(['전남 담양군에서 아파트 월세 보증금 이천만 원에 월 팔십만으로 하려면 대출 한도가 어떻게 돼?']);
    assert.match(a.head,/대상이 아니에요.*월세 70만 원 이하.*4,500만 원.*1,200만 원/); assert.doesNotMatch(a.head,/원는/);
    const b=gv(['서울 관악구 원룸 월세 보증금 1천에 월 45만이면 대출 얼마나 돼?']);
    assert.match(b.head,/보증금 700만 원·월세 월 45만 원씩 24개월 1,080만 원까지/);
    const c=gv(['서울 관악구 원룸 월세 보증금 6천에 월 60만이면 대출 얼마나 돼?']);
    assert.match(JSON.stringify(c.nums),/4,200만 원 \(보증금의 70%/); assert.match(JSON.stringify(c.nums),/50만 원 넘는 10만 원은 직접/);
    assert.doesNotMatch(gv(['서울 마포구 빌라 전세 2억 대출 한도']).head,/보증부월세/); }
  /* Codex #415·#421 · ChatGPT 12/20 독립 재시험 */
  { const r=await replay(['부평구 분양권 매매가 6억이면 시세에 맞는 거야?','분양권 말고 아파트로 찾아줘']); assert.doesNotMatch(r.cand||'',/종류는 분양권/); assert.match(r.cand||'',/마지막에 말한 종류는 아파트/); }
  { const DS=require('../assets/asst-deal-scope.js'), G=require('../assets/guide-core.js');
    const a=DS.read(['12억짜리 단독주택 전세 5억이면 대출 얼마?'],{G}).amounts; assert.equal(a.price&&a.price.v,120000); assert.equal(a.deposit&&a.deposit.v,50000);
    for (const k of ['아파트','빌라','오피스텔','단독주택','다가구']) assert.equal(DS.read([`3억짜리 ${k} 전세 구하는데 대출 얼마`],{G}).amounts.deposit.v,30000,k);
    assert.equal(DS.read(['수원 팔달구 3억짜리 아파트 전세 들어가려는데 대출 얼마'],{G}).amounts.deposit.v,30000);
    assert.equal(DS.read(['3억짜리 아파트 사려는데 전세 끼고'],{G}).amounts.price.v,30000);
    const g=JSON.stringify(DS.guide(DS.read(['서울 신혼부부 전세 보증금 3억 5천 대출 얼마?'],{G}),'loan_limit').value); assert.match(g,/일반 버팀목은 대상 아님/); assert.match(g,/신혼부부\(수도권 4억 원\)/);
    assert.match(G.infoAnswer('전세 4억 들어가려는데 전세대출 얼마',{tool:true}).ex,/신혼부부\(수도권 4억 원\)/);
    assert.equal(G.rentIntent('수원 팔달구 아파트 전세 3억 들어가려는데 대출 얼마'),'lease'); assert.equal(G.rentIntent('집 팔고 전세 들어가려는데'),'buy'); }
  console.log('예산·매매가·납부금·보증금 문맥 시험 통과');
})().catch(e=>{console.error(e);process.exitCode=1});
