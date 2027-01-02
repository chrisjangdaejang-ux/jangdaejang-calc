'use strict';
const assert=require('node:assert/strict');
const R=require('./ai-live/matrix-retry'), M=require('./ai-live/matrix');
const seeds=require('./ai-live/matrix-initial.json');
const sum=xs=>xs.reduce((s,c)=>s+c.length,0);
assert.equal(seeds.filter(x=>x.failed).length,107);
assert.equal(sum(seeds.map(R.restore)),422);
assert.equal(sum(seeds.filter(x=>x.failed).map(R.restore)),377);
assert.throws(()=>R.restore({...seeds[0],digest:'changed'}));
const a=R.plan(60,'2026-12-19',M.emptyLedger());
assert.equal(a.tests.length,60);assert.equal(a.selected.length,48);
assert.equal(a.tests[0][3].t,'아 예산은 팔천이야');
assert.equal(a.tests[1][2].t,'금액은 3억으로 바게꿀여');
assert.equal(a.tests[2][2].t,'완주군이랑 비교하면요?');
const rows=a.tests.flatMap(c=>c.map(x=>({sid:x.sid,q:x.t,i:x.i,text:'모의',ok:true,live:true,fails:[],judge:{i:2,c:2,n:2,e:2},base:{w:'A'}})));
const run=rs=>R.settle(a,rs,'Actions 999',true);
assert.equal(run(rows).review.length,60);
assert.equal(R.settle(a,rows,'Actions 999',false).review.length,0);
assert.equal(run([]).stat.incomplete,60);
delete rows[0].judge;delete rows[4].base;rows[8].base.w='B';rows[11].live=false;
const q=run(rows.slice(0,-1));
assert.equal(q.review.length,55);assert.equal(q.stat.incomplete,1);
assert.equal(q.pending.length,77);assert.equal(q.stat.missingJudge,1);
assert.equal(q.stat.missingBase,1);
const b=R.plan(60,'2026-12-20',{...M.emptyLedger(),recheck:JSON.parse(JSON.stringify(q))});
assert.equal(b.selected[0].digest,R.digest(a.tests.at(-1)));
assert.equal(b.selected[1].digest,seeds[48].digest);
assert.equal(new Set(b.tests.map(R.digest)).size,60);
/* 1/2: 기록부 지문 속 19자리 숫자가 '○'로 가려진 경우(run 53084413742) — 같은 대화면 지문 되살리고, 아니면 그 건만 빼고 시험은 계속 */
{ const real=seeds[0].digest, m=/\d{19}/.exec(real);
  if (m) { const it={...seeds[0],digest:real.replace(/\d{19}/,'○')}; R.restore(it); assert.equal(it.digest,real); }
  assert.equal(R.masked(real.slice(0,20)+'○',real.slice(0,20)+'1234567890123456789'),true);
  assert.equal(R.masked(real.slice(0,20)+'○',real.slice(0,20)+'12345'),false);
  assert.equal(R.masked('zz○',real),false);
  const L={...M.emptyLedger(),recheck:{pending:[{...seeds[0],digest:'0'.repeat(64)},...seeds.slice(1)],review:[]}};
  const c=R.plan(60,'2026-12-19',L);
  assert.equal(c.tests.length,60); assert.equal(c.broken.length,1); assert.equal(c.selected.length,48); assert.equal(c.taken,49);
  assert.ok(!c.selected.some(x=>x.sid===seeds[0].sid));
  const rows2=c.tests.flatMap(cv=>cv.map(x=>({sid:x.sid,q:x.t,i:x.i,text:'모의',ok:true,live:true,fails:[],judge:{i:2,c:2,n:2,e:2},base:{w:'A'}})));
  const q2=R.settle(c,rows2,'Actions 998',true);
  assert.equal(q2.broken.length,1); assert.equal(q2.pending.length,seeds.length-49); assert.ok(!q2.review.some(x=>x.sid===seeds[0].sid));
  assert.ok(/복원 안 돼 뺀 대화 1건/.test(R.note(q2)));
  assert.throws(()=>R.restore({...seeds[0],digest:'changed'}));
  /* broken 되살리기: 지금 복원되면 재시험 맨 앞으로, 아니면 broken 그대로(통과·검토 아님) */
  const r1=R.plan(60,'2026-12-19',{...M.emptyLedger(),recheck:{pending:seeds.slice(1),review:[],broken:[{...seeds[0],broken:'x'}]}});
  assert.equal(r1.selected[0].sid,seeds[0].sid); assert.equal(r1.broken.length,0); assert.equal(r1.selected[0].broken,undefined);
  const r2=R.plan(60,'2026-12-19',{...M.emptyLedger(),recheck:{pending:seeds.slice(1),review:[],broken:[{...seeds[0],digest:'0'.repeat(64),broken:'x'}]}});
  assert.equal(r2.broken.length,1); assert.ok(!r2.selected.some(x=>x.sid===seeds[0].sid)); }
console.log('120대화 422턴 복원·107실패 377턴·재시도·누락·중단·비교 검증 통과');
