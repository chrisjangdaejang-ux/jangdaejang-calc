'use strict';
// Node 22.13+; isolated SQLite, no network. DY_SCALE=100000 for the full run.
const native=process.versions.node.split('.')[0]>=23 && !process.env.DY_PY;
const DatabaseSync=native ? require('node:sqlite').DatabaseSync : null;
const assert=require('node:assert/strict');
const fs=require('node:fs'), os=require('node:os'), path=require('node:path');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'dy132-'));
const file=path.join(tmp,'queue.sqlite');
// Node 20 CI uses the same SQL via a local Python SQLite process.
function bridge(){
 const p=require('node:child_process').spawn('python3',['-u','-c',`
import sys,json,sqlite3
db=sqlite3.connect(sys.argv[1],isolation_level=None)
db.row_factory=sqlite3.Row
for line in sys.stdin:
 try:
  op,sql,args=json.loads(line)
  data=[dict(r) for r in db.execute(sql,args).fetchall()]
  print(json.dumps({'data':data}))
 except Exception as e: print(json.dumps({'error':str(e)}))
`,file],{stdio:['pipe','pipe','inherit']});
 const pending=[];
 require('node:readline').createInterface({input:p.stdout}).on('line',line=>{
   const {data,error}=JSON.parse(line),[ok,no]=pending.shift();
   if(error)no(Error(error));else ok(data);
 });
 p.on('exit',()=>{for(const [,reject] of pending)reject(Error('sqlite bridge exited'));});
 const ask=(sql,a=[])=>new Promise((ok,no)=>{pending.push([ok,no]);p.stdin.write(JSON.stringify(['sql',sql,a])+'\n')});
 return {db:{exec:ask,close:()=>p.stdin.end()},prepare:sql=>({bind:(...a)=>({run:()=>ask(sql,a),first:async()=>(await ask(sql,a))[0],all:async()=>({results:await ask(sql,a)})})})};
}
function connect(){
  if(!native)return bridge();
  const db=new DatabaseSync(file);
  db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL');
  const cache=new Map();
  return {db,prepare(sql){
    if(!cache.has(sql)) cache.set(sql,db.prepare(sql));
    const s=cache.get(sql);
    return {bind:(...a)=>({run:async()=>s.run(...a),first:async()=>s.get(...a),all:async()=>({results:s.all(...a)})})};
  }};
}
(async()=>{
 for(const name of ['daily-outbox.mjs','morning.js']){
  const src=fs.readFileSync(path.join(__dirname,'../worker/src',name),'utf8');
  fs.writeFileSync(path.join(tmp,name.replace('morning.js','morning.mjs')),src.replace("'./morning.js'","'./morning.mjs'"));
 }
 const {dailyOutbox,schema}=await import(path.join(tmp,'daily-outbox.mjs'));
 const {sha256hexBytes}=await import(path.join(tmp,'morning.mjs'));
 const total=Number(process.env.DY_SCALE||1000);
 assert.ok(Number.isSafeInteger(total)&&total>=201);
 let now=Date.parse('2026-12-18T23:00:00Z');
 const dy={day:'2026-12-19',id:'daily-20261219-v1',text:'집예보 오늘의 소식\n오늘의 관심 지역 거래와 청약 일정을 확인해 보세요. 시험에만 사용하는 원고입니다.'};
 dy.sha256=await sha256hexBytes(dy.text);
 const id=i=>'opaque_'+String(i).padStart(8,'0');
 const target=k=>({id:k,owner:false,consent:true});
 const resolve=async ids=>new Map(ids.map(k=>[k,target(k)]));
 let a=connect();for(const sql of schema)await a.db.exec(sql);
 const ids=Array.from({length:total},(_,i)=>id(i));
 const hash=xs=>sha256hexBytes(JSON.stringify(xs));
 const pages=[await hash(ids.slice(0,200))];
 for(let i=200;i<total;i+=500)pages.push(await hash(ids.slice(i,i+500)));
 const cfg={dy,pages,expected:total,clock:()=>now};
 const open=db=>dailyOutbox({...cfg,db});
 let x=await open(a);
 await assert.rejects(x.stage([id(total),...ids.slice(1,200)]),/wrong_audience/);
 await x.stage(ids.slice(0,200));await x.stage(ids.slice(0,200));
 await assert.rejects(x.seal(),/incomplete_snapshot/);
 assert.equal(await x.tick({resolve,send:async()=>{throw Error('premature')}}),0);
 for(let i=200;i<total;i+=500)await x.stage(ids.slice(i,i+500));
 await x.seal();await x.stage(ids.slice(0,200));
 await assert.rejects(dailyOutbox({...cfg,db:a,dy:{...dy,text:dy.text+'!'}}),/sha_mismatch/);
 await assert.rejects(dailyOutbox({...cfg,db:a,dy:{...dy,id:'daily-20261219-v2'}}),/conflicting/);
 const accepted=new Set(),attempts=new Map();
 let duplicate=0,wrong=0,refused=0;
 const send=async(t,body)=>{
   const p=JSON.parse(body),i=Number(t.id.slice(7));
   if(p.mid!==dy.id||p.msha!==dy.sha256||p.day!==dy.day||p.t!=='dy'||p.ti!=='집예보 오늘의 소식')wrong++;
   const n=attempts.get(t.id)||0;attempts.set(t.id,n+1);
   if(i%10===0 && n===0){refused++;return {ok:false,code:429}}
   if(accepted.has(t.id))duplicate++;
   accepted.add(t.id);return {ok:true};
 };
 const opts={resolve,send,limit:100};
 await x.tick(opts);
 a.db.close();a=connect();x=await open(a);
 const b=connect(),y=await open(b);
 async function drain(w){while(await w.tick(opts)){}}
 await Promise.all([drain(x),drain(y),drain(x),drain(y)]);
 assert.equal((await x.report()).allAccepted,false);
 now+=61000;
 await Promise.all([drain(x),drain(y),drain(x),drain(y)]);
 await x.seal();assert.equal(await y.tick(opts),0);
 const report=await x.report();
 const missing=ids.filter(k=>!accepted.has(k)).length;
 console.log({total,attempted:attempts.size,refused,accepted:accepted.size,missing,duplicate,wrong,report});
 assert.ok(report.allAccepted);assert.equal(report.unaccounted,0);
 assert.equal(accepted.size,total);assert.equal(missing+duplicate+wrong,0);assert.equal(refused,Math.ceil(total/10));
 assert.ok(ids.every((k,i)=>attempts.get(k)===(i%10===0?2:1)));
 // Mixed results, withdrawal, timeout after acceptance and ledger write loss.
 now+=86400000;
 const z=await dailyOutbox({...cfg,db:a,pages:[await hash(ids.slice(0,9))],expected:9,dy:{...dy,day:'2026-12-20',id:'daily-20261220-v1'}});
 await z.stage(ids.slice(0,9));await z.seal();
 let calls=0;
 await a.db.exec("CREATE TRIGGER fail_write BEFORE UPDATE OF state ON dy_job WHEN new.target='opaque_00000006' AND new.state='accepted' BEGIN SELECT RAISE(FAIL,'disk'); END");
 const mix={resolve:async ks=>new Map(ks.map(k=>[k,k===id(0)?null:k===id(1)?target(id(0)):k===id(2)?{...target(k),owner:true}:target(k)])),
 send:async t=>{calls++;if(t.id===id(3))return {gone:true};if(t.id===id(4))throw Error('timeout');if(t.id===id(5))return {code:503};if(t.id===id(7))return {code:429};return {ok:true}}};
 await assert.rejects(z.tick(mix),/unconfirmed_write/);await a.db.exec('DROP TRIGGER fail_write');
 for(let i=0;i<6;i++){now+=900000;await z.tick(mix)}
 const r=await z.report();console.log(r);
 assert.deepEqual(r.counts,{accepted:1,blocked:2,revoked:1,gone:1,unknown:3,exhausted:1});
 assert.equal(calls,10);assert.equal(r.allAccepted,false);
 now+=86400000;await assert.rejects(z.tick(mix),/expired/);
 b.db.close();a.db.close();
})().catch(e=>{console.error(e);process.exitCode=1;setTimeout(()=>process.exit(1),100).unref()}).finally(()=>fs.rmSync(tmp,{recursive:true,force:true}));
