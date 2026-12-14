// #313 저장된 발화의 자동 검사와 연속 상담 검토를 분리한다. 외부 호출 없음.
'use strict';
const assert = require('node:assert/strict');
const G = require('./ai-live/grade');
const SIM = require('./ai-live/sim');
const plans = [{sid:'s', n:20}];
const rows = Array.from({length:20}, (_, i) => ({
  sid:'s', i, q:'질문 '+i, text:'답변 '+i, live:true, ok:true,
  act:i === 10 ? 'switch' : 'clarify', judge:{i:2,c:2,n:2,e:2,why:''}
}));
const inspect = a => G.dialogEvidence(a, plans);
assert.equal(inspect(rows).candidates,1);
assert.match(G.dialogNote(inspect(rows)),/통과 보류/);
for (const delta of [{judge:null},{judge:{...rows[0].judge,i:1}},
  {judge:{...rows[0].judge,why:'요청한 내용이 빠짐'}},{ok:false},
  {live:false},{q:' '},{text:''},{i:8},{act:'ask'}]) {
  const a = rows.map(r=>r.i === 10 ? {...r,...delta} : r);
  assert.equal(inspect(a).candidates,0,JSON.stringify(delta));
}
assert.equal(inspect(rows.slice(0,19)).candidates,0);
assert.equal(inspect([]).details.length,1);
for (const skip of [i=>i<10,i=>i>10]) {
  assert.equal(inspect(rows.map(r=>skip(r.i)?{...r,act:'close'}:r)).candidates,0);
}
const fails = [];
G.applyJudge(fails,{ok:null});
assert.deepEqual(fails,['채점: 의미 채점 누락']);
G.applyJudge(fails,{ok:false,fails:['채점: 앞 문맥 놓침']});
assert.equal(fails.length,2);
(async()=>{
  for (const k of [1,2,10,11]) {
    let prompt;
    await SIM.userTurn('x'.repeat(30),{},[{r:'b',t:'직전 답변'}],k,20,async (_,opt)=>{
      prompt=JSON.parse(opt.body).input;
      return {ok:true,status:200,json:async()=>({output:[{content:[{type:'output_text',text:'{"say":"다음 질문"}'}]}],usage:{}})};
    });
    assert.match(prompt,/직전 답변/);
    assert.match(prompt,k===10?/act는 switch/:/act는 clarify/);
  }
  console.log('연속 상담 누락·중단·후속·전환 판정 회귀 확인');
})().catch(e=>{console.error(e);process.exitCode=1;});
