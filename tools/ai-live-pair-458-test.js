// #458. No network, no customer data or keys. Assertions use synthetic replies.
'use strict';
const assert = require('node:assert/strict');
const P = require('./ai-live/pair-check');
const SIM = require('./ai-live/sim');
const {args} = require('./ai-live/run');
const opts = args(['--only=baseweb;luna','--sim=1']);
assert.ok(+opts.base && +opts.baseweb && +opts.luna);
const list = ['연향동','매곡동','해룡면 신대리','석현동','덕암동'].map(n => '- '+n+' · 전용 33㎡ · 전세 3,500만 원').join('\n');
const alt = '- 빛나빌라: 전용 44㎡, 전세 5천만 원\n- 초원빌라: 전용 45㎡, 전세 6천만 원';
const q = '첫 번째랑 두 번째 중 어디가 나아?';
function record(d,t,a,b,win,errors=[],live=true) {
  const base = d.record({t},{live,text:a},{base:b,win},errors);
  return {base,errors};
}
function dialog(){
  const d = P.dialog();
  record(d,'전세 추천',list,alt,'tie');
  return d;
}
const bad = record(dialog(),q,'신대리와 덕암동','빛나빌라와 초원빌라','A');
assert.equal(bad.base.raw,'A');
assert.equal(bad.base.w,null);
assert.match(bad.errors[0],/대상/);
const good = record(dialog(),q,'연향동과 매곡동','초원빌라와 빛나빌라','A');
assert.equal(good.base.w,'A');
assert.equal(good.errors.length,0);
assert.equal(record(dialog(),q,'첫 번째는 매곡동, 두 번째는 연향동','초원빌라와 빛나빌라','A').base.w,null);
assert.equal(record(dialog(),'2번과 1번 비교','연향동과 매곡동','빛나빌라','B').base.w,null);
assert.equal(record(P.dialog(),q,'연향동과 매곡동','모름','A').base.w,null);
assert.equal(record(dialog(),'다시 알려줘','원문','다른 답','tie',['자료 오류']).base.w,null);
const missing = P.dialog();
const absent = record(missing,'질문','답','','A');
assert.equal(absent.base.w,null);
assert.equal(record(missing,'그럼 3억은?','답','답','A').base.w,null);
assert.equal(record(P.dialog(),'질문','규칙','답','A',[],false).base.w,null);
const manual = record(P.dialog(),'질문','답','가'.repeat(1250),null);
assert.equal(manual.base.text.length,1250);
assert.equal(manual.base.w,null);
assert.deepEqual(P.totals([good,absent,bad,manual],5),{planned:5,paired:3,n:1,ours:1,tie:0,base:0,review:2,missing:1,notRun:1});
const call = (max, region='서울', deal='jeonse')=>({tool:'budget_search',args:{region,deal,max},r:{ok:true}});
const mix=(max,region='서울')=>[call(max,region),{...call(max,region),args:{...call(max,region).args, kind:'villa'}}];
const sid='J450-01-1';
for(const [i,max] of [10000,30000,50000,10000].entries()) {
  assert.equal(P.rentIssue({sid,i},mix(max)),'');
  assert.match(P.rentIssue({sid,i},[call(max)]),/유형별/);
  assert.match(P.rentIssue({sid,i},[call(max),call(max)]),/유형별/);
  assert.match(P.rentIssue({sid,i},[call(max+1)]),/상한/);
  assert.match(P.rentIssue({sid,i},[call(max),call(max,'부산')]),/지역/);
  assert.match(P.rentIssue({sid,i},[call(max,'서울','wolse')]),/전세/);
  assert.ok(P.rentIssue({sid,i},[]));
}
assert.equal(P.rentIssue({sid:'J450-05-5',i:0},mix(50000,'광주광역시')),'');
assert.ok(P.rentIssue({sid:'J450-05-5',i:0},[call(50000,'경기')]));
assert.ok(P.rentIssue({sid,i:0},[{...call(10000),r:{ok:false}}]));
for (const [id,region,bad] of [['05','광주','경기 광주시'],['17','제주','제주 제주시'],['17','제주도','서귀포시']]) {
  const x={sid:'J450-'+id+'-5',i:0};
  const both=mix(50000,region);
  assert.equal(P.rentIssue(x,both),'');
  both[0].r=JSON.stringify({ok:true,value:{head:bad+' 아파트 전세 5억 원'}});
  assert.match(P.rentIssue(x,both),/범위/);
  both[0].r='broken'; assert.match(P.rentIssue(x,both),/자료/);
  both[0].r=JSON.stringify({ok:false,why:'nomatch'});assert.equal(P.rentIssue(x,both),'');
}
for (const [id,region] of [['08','세종시'],['10','강원도'],['13','전라북도']])
  assert.equal(P.rentIssue({sid:'J450-'+id+'-1',i:0},mix(10000,region)),'');
const review=P.dialog().record({sid,i:0,t:'전세 집 추천'}, {live:true,text:'서울 아파트',res:[call(10000)]}, {base:'비교 답',win:'A'},[]);
assert.deepEqual([review.raw,review.w,review.paired],['A',null,true]);
assert.match(review.review,/유형별/);
async function exercise(judge, status='completed') {
  const d = dialog(), requests = [];
  const fake = async (_url, init) => {
    const n = requests.push(JSON.parse(init.body));
    const text = n===1 ? '비교답'.repeat(400) : judge;
    return {ok:true,json:async()=>({status:n===1?status:'completed',output:[{content:[{type:'output_text',text}]}]})};
  };
  const v=await SIM.vsBase('',d.other,q,'연향동과 매곡동',fake,true,d.ours);
  assert.ok(requests[0].input.endsWith(q));
  assert.ok(requests[0].input.includes('빛나빌라'));
  assert.ok(!requests[0].input.includes('연향동'));
  assert.ok(v.base.length===1200);
  if (status!=='completed') {assert.equal(requests.length,1);return v;}
  const data=JSON.parse(requests[1].input);
  assert.equal(data.question,q);
  assert.equal(data.A.history[1].t,list);
  assert.equal(data.B.history[1].t,alt);
  assert.equal(data.B.answer,v.base);
  return v;
}
(async()=>{
  assert.equal((await exercise('{"win":"A","why":"근거 우세"}')).win,'A');
  assert.equal((await exercise('{"win":"review"}')).win,null);
  assert.equal((await exercise('bad json')).win,null);
  assert.equal((await exercise('{"win":"tie"}','incomplete')).win,null);
  console.log('OK #458 순번·독립 이력·답 누락·판정 보류·전세 상한. 외부 호출 없음');
})().catch(e=>{console.error(e);process.exitCode=1;});

// Original arguments remain visible even when a user-scoped search corrects them.
for (const [id,region,codes] of [['05','광주','12210,12240,12270,12300,12330'],['17','제주','50110,50130']]) {
  const x={sid:'J450-'+id+'-1',i:0};
  const scope={region,checkedCodes:codes,districts:codes.split(',').length,max:10000,complete:true,
    counts:{apt:2,villa:3,offi:0,house:4},missing:{apt:0,villa:0,offi:0,house:0}};
  const check=(patch={},answer='아파트 2곳과 빌라 3곳',total=5,raw=region+'시')=>P.rentIssue(x,[{
    ...call(10000,raw),r:JSON.stringify({ok:true,value:{head:region+' 전세 1억 원 이하',total,rentScope:{...scope,...patch}}})
  }],answer);
  assert.equal(check(),'');
  assert.match(check({complete:false}),/누락/);
  assert.match(check({missing:{...scope.missing,villa:1}}),/누락/);
  assert.match(check({counts:{apt:2,villa:3,offi:0}}),/누락/);
  assert.match(check({max:50000}),/상한/);
  assert.match(check({checkedCodes:'50110'}),/범위/);
  assert.match(check({districts:1}),/범위/);
  assert.match(check({},'아파트 2곳'),/유형/);
  assert.match(check({},'아파트 2곳. 빌라나 오피스텔은 다음에 찾아볼게요.'),/유형/);
  assert.match(check({},'아파트 2곳, 빌라 30곳'),/후보 수/);
  assert.equal(check({},'아파트 8,000만 원, 빌라 7,000만 원'),'');
  assert.match(check({},undefined,9),/합계/);
  assert.match(check({},undefined,5,'부산'),/지역/);
  assert.match(check({},region==='광주'?'경기 광주시 아파트와 빌라':'제주시 기준 아파트·빌라'),/지역/);
}
