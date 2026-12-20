// node tools/rent-450/compare.js runs/YYYY-MM-DD/NNN.json
// 동일 질문 두 답의 존재·자동 비교·도구 인자만 검증한다. 누락을 승리나 무승부로 세지 않는다.
'use strict';
const fs = require('node:fs');
const questions = require('../ai-live/sets/rent-450.json');
const {turnsOf}=require('../../assets/asst-llm-eval.js');
const regions='서울 부산 대구 인천 광주 대전 울산 세종 경기 강원 충북 충남 전북 전남 경북 경남 제주'.split(' ');
const alias=['서울특별시','부산광역시','대구광역시','인천광역시','광주광역시','대전광역시','울산광역시','세종특별자치시','경기도','강원특별자치도','충청북도','충청남도','전북특별자치도','전라남도','경상북도','경상남도','제주특별자치도'];
function report(doc){
  const counters={first:{},follow:{},bad:[],missing:[]};
  for (const t of turnsOf(questions)) {
    const [,id,n]=t.sid.split('-'), b=t.i?[1,3,5,1][t.i]:+n;
    const hits=(doc.rows||[]).filter(r=>r.sid===t.sid&&r.i===t.i);
    const label=t.sid+'/'+t.i;
    const r=hits[0];
    if(hits.length!==1 || r.q!==t.t || !r.live || !r.text?.trim() || !r.base?.text?.trim() || !['A','tie','B'].includes(r.base.w)){
      counters.missing.push(label);continue;
    }
    const c=t.i?counters.follow:counters.first;
    if(!c[b])c[b]={A:0,tie:0,B:0};
    c[b][r.base.w]++;
    const args=(r.res||[]).filter(x=>x.tool==='budget_search').map(x=>x.args||{});
    const region=regions[id-1], names=[region,alias[id-1]];
    const reasons=[];
    if(!r.ok||r.base.w==='B')reasons.push('기존 검사 실패 또는 일반 AI 열세');
    if(!args.length || args.some(a=>a.deal!=='jeonse'||+(a.max||a.deposit_max)!==b*10000||!names.includes(a.region)))reasons.push('조회 지역·전세·상한 원문 확인 필요');
    if(new Set(args.map(a=>a.kind||'apt')).size<2)reasons.push('집 유형 통합 확인 필요');
    if(reasons.length)counters.bad.push({label,reasons});
  }
  return counters;
}
if(require.main===module){
  const result=report(JSON.parse(fs.readFileSync(process.argv[2],'utf8')));
  console.log(JSON.stringify(result,null,1));
  if(result.bad.length||result.missing.length)process.exitCode=1;
}
module.exports=report;
