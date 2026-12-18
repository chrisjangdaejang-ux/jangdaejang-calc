'use strict';
// Actual GAS selector, worker delivery loop and Ledger transaction. No customer data/network.
const fs=require('node:fs'), path=require('node:path'), os=require('node:os'), assert=require('node:assert/strict');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'test341-'));
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const ledger=read('worker/src/ledger.js'),gs=read('tools/agent-backend.gs');
const txn=new Function(ledger.slice(ledger.indexOf('async function dailyTxn('),ledger.indexOf('export class Ledger'))+';return dailyTxn')();
const time=Date.parse('2026-12-18T23:00:00Z');
const row=i=>['k'+i.toString(16).padStart(32,'0'),'https://fcm.googleapis.com/mock/'+i,1,'','','','','{"p":"p","a":"a"}',0];
function mock(count){
 let chain=Promise.resolve(),data=new Map();
 const storage={transaction(fn){
   const r=chain.then(()=>fn({get:async k=>Array.isArray(k)?new Map(k.map(i=>[i,data.get(i)])):structuredClone(data.get(k)),
     put:async(k,v)=>{if(typeof k==='string')data.set(k,v);else for(const [id,state] of Object.entries(k))data.set(id,state)}}));
   chain=r.catch(()=>{});return r;
 }};
 const sheet={getLastRow:()=>count+1,getRange:(offset,col,n)=>({getValues:()=>Array.from({length:n},(_,i)=>row(offset-2+i))})};
 const select=new Function('PropertiesService','book','PUSHH','SH_PUSH',gs.slice(gs.indexOf('function pushDailyTargetsPlan('),gs.indexOf('function pushDailyLedgerPlan('))+';return pushDailyTargets')(
 {getScriptProperties:()=>({getProperty:()=>null})},()=>({getSheetByName:()=>sheet}),Array(9),'mock');
 assert.equal(select({}).ok,false);
 return {data,dailyStore:{dailyPage:b=>txn(storage,b)},gas:async b=>b.action==='pushDailyTargets'?select(b):{ok:true}};
}
(async()=>{
 fs.writeFileSync(path.join(tmp,'morning.mjs'),read('worker/src/morning.js'));
 const M=await import(path.join(tmp,'morning.mjs'));
 const dy={day:'2026-12-19',id:'daily-20261219-v1',text:'집예보 오늘의 소식\n오늘의 관심 지역 거래와 청약 일정을 확인해 보세요. 시험에만 사용하는 원고입니다.'};
 dy.sha256=await M.sha256hexBytes(dy.text);
 const deliver=async(o,t=time)=>{
   let r,n=0,okN=0,pages=0;
   do {
     r=await M.dailyMorning({},t,{dy,...o});
     assert.ok(++pages<=100000);
     assert.ok((r.n||0)<=25);
     n+=r.n||0;okN+=r.okN||0;
   }while(r.more);
   return {...r,n,okN};
 };
 // Test the actual alarm method separately; simulated wall clock and continuation.
 const cls=ledger.slice(ledger.indexOf('async function dailyTxn('),ledger.indexOf('  constructor(ctx, env)'));
 let scheduled=0,cleared=0,resumed=0,current=time;
 const Clock=class extends Date{static now(){return current}};
 const Daily=new Function('DurableObject','dailyMorning','kstDay','phaseOf','Date',
    cls.replace('export class Ledger','class Ledger')+'}\nreturn Ledger;')(class {},async()=>{resumed++;return {act:'mock'}},M.kstDay,M.phaseOf,Clock);
 const instance=new Daily();
 const meta={day:dy.day,mid:dy.id,sha:dy.sha256,cursor:25,size:26};
 const storage={get:async()=>meta,getAlarm:async()=>scheduled,setAlarm:async t=>{scheduled=t},deleteAll:async()=>{cleared++},
   transaction:async fn=>fn({get:async()=>meta,put:async()=>{}})};
 instance.ctx={storage,id:{equals:id=>id==='daily-v2:'+dy.day}};instance.env={LEDGER:{idFromName:k=>k}};
 await instance.dailyPage({...meta,now:time,op:'settle',token:'abc',ids:[],next:25,states:[]});
 assert.equal(scheduled,time+1000);
 await instance.alarm();assert.equal(resumed,1);assert.equal(cleared,0);
 current=time+3600000;await instance.alarm();assert.equal(resumed,1);
 current=time+86400000*4;await instance.alarm();assert.equal(cleared,1);
 const count=Number(process.env.DAILY_341_SIZE||1001);
 assert.ok(Number.isSafeInteger(count)&&count>200);
 const hits=new Uint8Array(count),tries=new Uint8Array(count);
 const opt=mock(count);
 opt.sendOne=async(t,body)=>{
   const i=parseInt(t.id,16),p=JSON.parse(body);
   if(i>=count||p.msha!==dy.sha256||p.mid!==dy.id||p.day!==dy.day)throw Error('wrong');
   if(++tries[i]===1 && i%200!==0)return {ok:false,code:429};
   hits[i]++;return {ok:true};
 };
 const first=await deliver(opt);assert.equal(first.okN,Math.ceil(count/200));
 const second=await deliver(opt,time+600000);
 assert.equal(second.okN,count-first.okN);
 const again=await deliver(opt,time+1200000);assert.equal(again.why,'no_target');
 assert.ok(hits.every(x=>x===1));assert.ok(tries.every((x,i)=>x===(i%200===0?1:2)));
 console.log({count,initial:first.okN,retried:second.okN,missing:0,duplicate:0});
 const race=mock(251);let calls=0;
 race.sendOne=async()=>{calls++;return {ok:true}};
 await Promise.all([deliver(race),deliver(race)]);assert.equal(calls,251);
 const restart=mock(201),gas=restart.gas;
 let seen=0;restart.sendOne=async()=>{seen++;return {ok:true}};
 restart.gas=async b=>b.cursor===100?null:gas(b);
 await assert.rejects(deliver(restart),/daily_page/);
 restart.gas=gas;await deliver(restart,time+600000);assert.equal(seen,201);
 const lost=mock(3);let sent=0;
 lost.sendOne=async()=>{sent++;throw Error('timeout')};
 assert.equal((await deliver(lost)).unknown,3);
 await deliver(lost,time+600000);assert.equal(sent,3);
 const mismatch=await deliver({...lost,dy:{...dy,text:dy.text+'!'}});assert.equal(mismatch.why,'msg_sha_mismatch');
 await assert.rejects(deliver({...lost,dy:{...dy,id:'daily-20261219-v2'}}),/daily_conflict/);
 console.log('concurrent, interrupted, uncertain, altered and conflicting sends checked');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>fs.rmSync(tmp,{recursive:true,force:true}));
