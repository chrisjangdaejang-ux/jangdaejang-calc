// node tools/rent-450/compare.js runs/YYYY-MM-DD/NNN.json
// #450. Audit old and new files. Exclude unverified pairs from every verdict.
'use strict';
const fs = require('node:fs');
// Standalone #453 must not silently score new mixed searches with an old grader.
const pair = fs.existsSync(require('node:path').join(__dirname,'../ai-live/pair-check.js'))
  ? require('../ai-live/pair-check.js') : null;
const questions = require('../ai-live/sets/rent-450.json');
const {turnsOf}=require('../../assets/asst-llm-eval.js');
const regions='서울 부산 대구 인천 광주 대전 울산 세종 경기 강원 충북 충남 전북 전남 경북 경남 제주'.split(' ');
const alias=['서울특별시','부산광역시','대구광역시','인천광역시','광주광역시','대전광역시','울산광역시','세종특별자치시','경기도','강원특별자치도','충청북도','충청남도','전북특별자치도','전라남도','경상북도','경상남도','제주특별자치도'];
const alternate={세종:'세종시',강원:'강원도',전북:'전라북도',제주:'제주도'};
function parsed(v){
  if(typeof v!=='string')return v;
  try{return JSON.parse(v);}catch(_){return null;}
}
function report(doc){
  const counters={paired:0,scored:0,review:0,first:{},follow:{},bad:[],missing:[]};
  for (const t of turnsOf(questions)) {
    const [,id,n]=t.sid.split('-'), b=t.i?[1,3,5,1][t.i]:+n;
    const hits=(doc.rows||[]).filter(r=>r.sid===t.sid&&r.i===t.i);
    const label=t.sid+'/'+t.i, r=hits[0];
    const c=t.i?counters.follow:counters.first;
    if(!c[b])c[b]={A:0,tie:0,B:0,review:0};
    if(hits.length!==1 || r.q!==t.t || !r.live || !r.text?.trim() || !r.base?.text?.trim()){
      counters.missing.push(label);continue;
    }
    counters.paired++;
    const calls=(r.res||[]).filter(x=>x.tool==='budget_search');
    const region=regions[id-1], names=[region,alias[id-1],alternate[region]].filter(Boolean);
    const reasons=new Set(), kinds=new Set();
    if(r.base.q!==t.t || r.base.paired!==true) {
      reasons.add(t.i?'독립 대화 이력 미확인':'일반 AI 질문 원문 대조 불가');
      if(r.base.text.length>=900)reasons.add('기존 답변 저장 한도 도달');
    }
    if(!calls.length)reasons.add('전세 검색 기록 없음');
    for(const call of calls){
      const a=call.args||{}, data=parsed(call.r), head=String(data?.value?.head||'').trim();
      if(data?.value?.rentScope){
        const issue = pair?.mixedIssue ? pair.rentIssue(t,[call],r.text) : '유형 통합 검색 채점기 확인 필요';
        if (issue) reasons.add(issue);
        else for (const kind of Object.keys(data.value.rentScope.counts)) kinds.add(kind);
        continue;
      }
      if(!names.includes(a.region) ||
        (region==='광주' && /^(경기(도)?\s*)?광주시(?:\s|$)/.test(head)) ||
        (region==='제주' && /^(제주(도|특별자치도)?\s*)?(제주시|서귀포시)(?:\s|$)/.test(head))) reasons.add('조회 지역 불일치');
      const caps=[a.max,a.deposit_max].filter(v=>v!=null&&v!=='');
      if(a.deal!=='jeonse'||+a.rent_max>0||!caps.length||caps.some(v=>+v!==b*10000))reasons.add('전세 조건 또는 상한 불일치');
      if(!data || (data.ok!==true && !(data.ok===false&&data.why==='nomatch')))reasons.add('전세 자료 확인 실패');
      if(['apt','villa','offi','house'].includes(a.kind||'apt'))kinds.add(a.kind||'apt');
    }
    if(kinds.size<2)reasons.add('주택 유형 비교 필요');
    if(r.base.review)reasons.add(r.base.review);
    if(!['A','tie','B'].includes(r.base.w))reasons.add('비교 판정 없음');
    if(!r.ok&&r.base.w!=='B')reasons.add('기본 검사와 판정 충돌');
    if(reasons.size){
      counters.review++;c[b].review++;
    }else{
      counters.scored++;c[b][r.base.w]++;
      if(r.base.w==='B')reasons.add('일반 AI 우세로 집예보 개선 필요');
    }
    if(reasons.size)counters.bad.push({label,reasons:[...reasons]});
  }
  return counters;
}
if(require.main===module){
  const result=report(JSON.parse(fs.readFileSync(process.argv[2],'utf8')));
  console.log(JSON.stringify(result,null,1));
  if(result.bad.length||result.missing.length)process.exitCode=1;
}
module.exports=report;
