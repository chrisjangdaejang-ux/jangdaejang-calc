'use strict';
const assert=require('node:assert/strict');
const {check}=require('./release-stop');
(async()=>{
const ticket={number:341,title:'[배포차단] 누락',state:'closed',created_at:'2026-12-18T10:00Z',closed_at:'2026-12-18T12:00Z'};
const note={body:'/retest-pass '+'a'.repeat(40),author_association:'OWNER',created_at:'2026-12-18T11:00Z',updated_at:'2026-12-18T11:00Z'};
const run=(rows=[ticket],notes=[note],files=()=>true,proof=async()=>true)=>check({list:async p=>p.includes('comments')?notes:rows,files,proof});
assert.equal(await run(),1);
for(const agent of ['Claude','ChatGPT'])await assert.rejects(run([ticket,{...ticket,number:342,title:'[배포차단] '+agent,state:'open'}]),/open/);
await assert.rejects(run([]),/registry/);
await assert.rejects(run(undefined,[]),/retest/);
await assert.rejects(run(undefined,[{...note,author_association:'NONE'}]),/retest/);
await assert.rejects(run(undefined,[{...note,updated_at:'2026-12-18T13:00Z'}]),/retest/);
await assert.rejects(run(undefined,undefined,()=>false),/proof/);
await assert.rejects(run(undefined,undefined,()=>true,async()=>false),/proof/);
await assert.rejects(check({list:async()=>{throw Error('offline')}}),/offline/);
console.log('release-stop 10 checks passed');
})().catch(e=>{console.error(e);process.exitCode=1});
