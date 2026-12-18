'use strict';
// 실기기·외부 호출 없이 내 비서의 로그인 전후 재연결을 검증
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(require.resolve('../assets/asst-push.js'),'utf8');
function fixture(patch={}) {
  const endpoint='https://fcm.googleapis.com/fake/only-for-tests-0000000001';
  const today=new Date(Date.now()+32400000).toISOString().slice(0,10);
  const s={id:'1'.repeat(32),m:1,pv:1,kv:1,h:today,ep:endpoint.slice(-24),...patch};
  let session='',fail=false;
  const log=[], sub={endpoint,toJSON:()=>({keys:{p:'a'.repeat(87),auth:'x'.repeat(22)}})};
  const root={document:{addEventListener:(k,fn)=>{root.back=fn}},PushManager:{},Notification:{permission:'granted'},JDJ_SITE:{PUSH_PUBLIC_KEY:'mock'},JDJ_AGENTS:{api:'mock'},JDJ_AUTH:{sessTok:()=>session},
    navigator:{serviceWorker:{getRegistration:async()=>true,ready:Promise.resolve({pushManager:{getSubscription:async()=>sub}})}},
    localStorage:{getItem:k=>k==='jdj_apush'?JSON.stringify(s):null,setItem:(k,v)=>{if(k==='jdj_apush')Object.assign(s,JSON.parse(v))}},
    fetch:async(_,o)=>{log.push(JSON.parse(o.body));return {json:async()=>({ok:!fail,id:s.id,k:true,o:1})}}};
  vm.runInNewContext(source,root);
  return {root,s,log,heal:root.JDJ_APUSH.heal,login:(v='a')=>{session=v.repeat(64)},fail:v=>{fail=v}};
}
(async()=>{
  const f=fixture(); await f.heal(); assert.equal(f.log.length,0);
  f.login(); await Promise.all([f.heal(),f.heal()]);assert.equal(f.log.length,1,'로그인 뒤 당일 등록 한 번');
  assert.equal(f.log[0].s,'a'.repeat(64)); assert.ok(!JSON.stringify(f.s).includes('a'.repeat(64)));
  await f.heal();assert.equal(f.log.length,1);
  f.login('b');await f.heal();assert.equal(f.log.length,2);
  const back=fixture();back.login();back.root.back();await back.heal();assert.equal(back.log.length,1);
  const denied=fixture();denied.login();denied.root.Notification.permission='denied';await denied.heal();assert.equal(denied.log.length,0);
  const noPreview=fixture({pv:0});noPreview.login();await noPreview.heal();assert.equal(noPreview.log.length,0);
  const retry=fixture();retry.login();retry.fail(true);await retry.heal();retry.fail(false);await retry.heal();assert.equal(retry.log.length,2);
  const keep=fixture({u:1,g:['11680']});keep.login();await keep.heal();assert.deepEqual(keep.log[0].g,['11680']);
  const unknown=fixture({u:1});unknown.login();await unknown.heal();assert.equal(unknown.log.length,0);
  const off=fixture({m:0});off.login();await off.heal();assert.equal(off.log.length,0);
  const noid=fixture({id:''});noid.login();await noid.heal();assert.equal(noid.log.length,0);
  console.log('로그인 전후·재시도·동시 복구·동의 및 지역 보존 통과');
})().catch(e=>{console.error(e);process.exitCode=1});
