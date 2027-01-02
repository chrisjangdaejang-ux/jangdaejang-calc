/* #234: synthetic data only; no network or real sends. node tools/push-owner-test-test.js */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'agent-backend.gs'),'utf8');
const p0=src.indexOf('function ownerTestPlan('),p1=src.indexOf('function ownerTestLedger(',p0);
const hosts=src.split('\n').find(x=>x.startsWith('const PUSH_HOSTS = ')), mid=src.split('\n').find(x=>x.startsWith('const OWNER_MID = '));
const plan=new Function(hosts+'\n'+mid+'\n'+src.slice(p0,p1)+'\nreturn ownerTestPlan;')();
const W=require('./push-owner-test.js');
const now=Date.parse('2026-12-08T10:00:00+09:00'),day='2026-12-08',id='a'.repeat(32),sha='b'.repeat(40),req={request:'123-1',sha,at:now},cfg={enabled:'1',id};
const rows=[['k'+id,'https://fcm.googleapis.com/fake-test',1],['k'+'c'.repeat(32),'https://fcm.googleapis.com/another-fake',1]];
async function test(){
const f=(b=req,c=cfg,r=rows,l=[])=>plan(b,c,r,l,now,day);
assert.equal(f().item.e,rows[0][1]);
assert.equal(f(req,{...cfg,enabled:'0'}).err,'test_disabled');
assert.equal(f(req,{...cfg,id:''}).err,'test_device_unconfigured');
assert.equal(f(req,{...cfg,id:'d'.repeat(32)}).err,'device_not_unique_or_inactive');
assert.equal(f(req,cfg,[rows[0],rows[0]]).err,'device_not_unique_or_inactive');
assert.equal(f(req,cfg,[[rows[0][0],rows[0][1],0]]).err,'device_not_unique_or_inactive');
assert.equal(f(req,cfg,[[rows[0][0],'https://example.com/x',1]]).err,'invalid_device');
// #196 12/18 v168(ChatGPT 보안 검토): 대표 번호 줄이 없으면 다른 기기 1대·마지막 성공 뒤 새 줄·성공 기록 없음 모두 자동 재지정 없이 막고 진단만(주소·번호 없음)
{ const nid='e'.repeat(32), nr=['k'+nid,'https://fcm.googleapis.com/new-sub',1,'','2026-12-08'], acc=[{request:'9-1',at:now-864e5,day:'2026-12-07',status:'accepted'}];
  for (const [r,l] of [[[nr],acc],[[nr],[]],[[['k'+'c'.repeat(32),'https://fcm.googleapis.com/x',1,'','2026-12-05'],nr],acc],[[[nr[0],nr[1],1,'','2026-12-07']],acc]]) { const g=f(req,cfg,r,l); assert.equal(g.err,'device_not_unique_or_inactive'); assert.equal(g.rebind,undefined); assert.ok(g.d && !/fcm|k[a-f0-9]{32}/.test(JSON.stringify(g.d))); }
  const dg=f(req,cfg,[nr,['k'+id,'https://fcm.googleapis.com/old',0,'','2026-12-01']],acc).d; assert.deepEqual([dg.own,dg.ownOn,dg.act,dg.made.join(),dg.last],[1,0,1,'2026-12-08','2026-12-07']);
  assert.equal(f().item.e,rows[0][1]); assert.equal(f().rebind,undefined); }
assert.equal(f({...req,at:now-301000}).err,'invalid_request');
assert.equal(f({...req,sha:'main'}).err,'invalid_request');
assert.equal(f(req,cfg,rows,null).err,'ledger_invalid');
assert.equal(f(req,cfg,rows,[{request:req.request,at:now-100000,day}]).err,'duplicate');
assert.equal(f(req,cfg,rows,[{request:'1-1',at:now-1000,day}]).err,'test_limit');
assert.equal(f(req,cfg,rows,Array.from({length:5},(_,i)=>({request:i+'-1',at:now-100000-i,day}))).err,'test_limit');
assert.equal(W.deploymentOK({sha},{status:'built',commit:sha}),true);
assert.equal(W.deploymentOK({sha},{status:'building',commit:sha}),false);
assert.equal(W.deploymentOK({sha},{status:'built',commit:'c'.repeat(40)}),false);
const json=async x=>x==='commits/main'?{sha}:{status:'built',commit:sha};
assert.equal(await W.verifyDeployment(json,async()=>'<same>'),sha);
assert.equal(await W.verifyDeployment(json,async x=>x.includes('githubusercontent')?'raw':'stale'),null);
let sent=0,claimed=0,done=0;
const o={sha,request:req.request,qa:{date:day,mode:'normal'},now:()=>now,claim:async()=>{claimed++;return f();},send:async()=>{sent++;return {statusCode:201}},done:async()=>{done++;return {ok:true}}};
assert.deepEqual(await W.run(o),{status:'accepted',recorded:true});
assert.deepEqual([sent,claimed,done],[1,1,1]);
assert.equal((await W.run({...o,qa:{date:day,mode:'hold'}})).status,'qa_blocked');
assert.equal((await W.run({...o,claim:async()=>({ok:false,err:'test_disabled'})})).status,'not_claimed');
assert.equal((await W.run({...o,claim:async()=>({ok:true,item:{e:'https://example.com/x'}})})).status,'invalid_target');
assert.equal(sent,1);
assert.equal((await W.run({...o,send:async()=>{throw Error('uncertain')}})).status,'unknown');
assert.ok(src.includes("if (b.action === 'pushTestClaim' || b.action === 'pushTestDone') return pushTok(b) ?"));
// engine #234 보완(대표 12/8 10:38 '처음 보낸다 생각하고 다시'): 시험 기기 확인·오늘 대화만 새로
const q0=src.indexOf('function ownerTestPeekPlan('),q1=src.indexOf('function pushTestPeek(',q0);
const peek=new Function(src.slice(q0,q1)+'\nreturn ownerTestPeekPlan;')();
const OWNER_MID=/^owner-(\d{8})-v\d{1,3}$/;
const L=()=>[{request:'9-1',sha,at:now-60000,day,status:'accepted'}];
assert.ok(peek(id,cfg,L(),now));
assert.equal(peek(id,{...cfg,enabled:'0'},L(),now),null);
assert.equal(peek('c'.repeat(32),cfg,L(),now),null);
assert.equal(peek(id,cfg,[{...L()[0],at:now-601000}],now),null);
assert.equal(peek(id,cfg,[{...L()[0],peek:now-1000}],now),null);
assert.equal(peek(id,cfg,[{...L()[0],status:'failed'}],now),null);
assert.equal(peek(id,cfg,null,now),null);
assert.ok(src.includes("pushTestPeek: 1, pushTestShown: 1, pushTestNote: 1, pushTestStatus: 1, ownerToday: 1") && src.includes("if (b.action === 'pushTestPeek') return pushTestPeek(b);"));
assert.ok(/백엔드 \((v9[8-9]:[^/]*\/ )*v97: 대표 비서톡 원고 발송[^\n]*대표 전용 시험 톡[^\n]*\/ v96: /.test(src.split('\n')[1]));
/* ---------- v97 대표 비서톡 원고 발송(engine #132·#234 — 대표 12/9 08:48) ---------- */
const H='e'.repeat(64), msg={mid:'owner-20261208-v1',msha:H,mday:day};
const mreq={...req,...msg};
assert.deepEqual(f(mreq).entry,{request:req.request,sha,at:now,day,status:'claimed',mid:msg.mid,msha:H});
assert.equal(f({...mreq,mday:'2026-12-07'}).err,'message_not_today');                       // 날짜 지난 원고
assert.equal(f({...mreq,mid:'owner-20261207-v1'}).err,'message_not_today');                 // id 날짜가 오늘이 아님
assert.equal(f({...mreq,mid:'owner-x'}).err,'message_invalid');
assert.equal(f({...mreq,msha:'abc'}).err,'message_invalid');
assert.equal(f({...req,mid:msg.mid}).err,'message_invalid');                                // 일부만 오면 거절
assert.equal(f(mreq,cfg,rows,[{request:'7-1',at:now-90000,day,status:'accepted',mid:msg.mid,msha:'f'.repeat(64)}]).err,'message_already_sent');   // 같은 id 재발송 금지
assert.equal(f(mreq,cfg,rows,[{request:'7-1',at:now-90000,day,status:'claimed',mid:msg.mid,msha:H}]).err,'message_already_sent');           // 결과 불명(claimed)도 재발송 금지
assert.equal(f({...mreq,mid:'owner-20261208-v2'},cfg,rows,[{request:'7-1',at:now-90000,day,status:'accepted',mid:msg.mid,msha:H}]).err,'message_text_already_sent');   // 같은 글을 번호만 바꿔 재발송 금지
assert.ok(f(mreq,cfg,rows,[{request:'7-1',at:now-90000,day,status:'failed',mid:msg.mid,msha:H}]).ok);                                      // 중계가 거절(failed)한 것만 다시 가능
assert.ok(f(mreq,cfg,rows,[{request:'7-1',at:now-864e5,day:'2026-12-07',status:'accepted',mid:'owner-20261207-v1',msha:'f'.repeat(64)}]).ok);
// 기기: 서버가 보낸 원고 id·해시를 알려 줌
const pk=peek(id,cfg,[{request:'9-1',sha,at:now-60000,day,status:'accepted',mid:msg.mid,msha:H}],now);
assert.equal(pk.mid,msg.mid); assert.equal(pk.msha,H);
/* #132 12/11: 전달이 지연되거나 첫 조회 이후 화면을 열어도 당일 원고 복구. */
const delayed={...L()[0],at:now-1800000,mid:msg.mid,msha:H,peek:now-1200000};
assert.equal(peek(id,cfg,[delayed],now),delayed);
assert.equal(peek(id,cfg,[{...delayed,shown:now-1000}],now),null);
assert.equal(peek('c'.repeat(32),cfg,[delayed],now),null);
assert.equal(peek(id,{...cfg,enabled:'0'},[delayed],now),null);
assert.equal(peek(id,cfg,[{...delayed,day:'2026-12-07',mid:'owner-20261207-v1'}],now),null);
assert.equal(peek(id,cfg,[{...delayed,msha:'invalid'}],now),null);
assert.equal(peek(id,cfg,[{...delayed,mid:'owner-20261207-v1'}],now),null);
assert.equal(peek(id,cfg,[{...delayed,at:now+1}],now),null);
assert.equal(peek(id,cfg,[{...delayed,status:'failed'}],now),null);
const later={...delayed,mid:'owner-20261208-v2',at:now-60000};
assert.equal(peek(id,cfg,[later,delayed],now),later);
assert.equal(peek(id,cfg,[delayed,{...later,shown:now-1000}],now),null);
const prior={...L()[0],at:now-1800000,mid:msg.mid,msha:H};
const recover={...mreq,retryUnshown:true};
assert.equal(f(recover,cfg,rows,[prior]).err,'retry_not_allowed');   // v220 접수된 원고 다시 보내기는 대표 요청 길도 끔(engine #132·#625 반례 2)
assert.equal(f(recover,cfg,rows,[]).err,'retry_not_allowed');
assert.equal(f(recover,cfg,rows,[{...prior,shown:now-1}]).err,'retry_not_allowed');
assert.equal(f(recover,cfg,rows,[{...prior,status:'claimed'}]).err,'retry_not_allowed');
assert.equal(f(recover,cfg,rows,[{...prior,at:now-599999}]).err,'retry_not_allowed');
assert.equal(f(recover,cfg,rows,[prior,{...prior,request:'new-1',status:'failed'}]).err,'retry_not_allowed');
assert.equal(f(recover,cfg,rows,[prior,{...prior,request:'new-1',status:'accepted'}]).err,'retry_not_allowed');
assert.equal(f(recover,cfg,rows,[{...prior,msha:'f'.repeat(64)}]).err,'retry_not_allowed');
assert.equal(f(mreq,cfg,rows,[prior]).err,'message_already_sent');


assert.ok(src.includes("return x.mid ? { ok: true, fresh: true, mid: x.mid, msha: x.msha, day: x.day } : { ok: true, fresh: true };"));
// 실제 표시 기록(pushTestShown) — 시험 기기·같은 원고만, 한 번
const s0=src.indexOf('function ownerShownPlan('),s1=src.indexOf('function pushTestShown(',s0);
const shown=new Function('OWNER_MID',src.slice(s0,s1)+'\nreturn ownerShownPlan;')(OWNER_MID);
const LS=()=>[{request:'9-1',sha,at:now-60000,day,status:'accepted',mid:msg.mid,msha:H}];
const cfgS={...cfg,sent:[{ref:msg.mid+':'+H,at:now-60000}]};   // 그 원고를 실제로 보낸 기기
assert.ok(shown({id,mid:msg.mid,msha:H},cfgS,LS(),now));
assert.equal(shown({id,mid:msg.mid,msha:H},cfg,LS(),now),null);   // 번호·지문을 알아도 보낸 기록이 없으면 안 적음
assert.equal(shown({id,mid:msg.mid,msha:H},{...cfg,sent:[{ref:msg.mid+':'+'f'.repeat(64),at:now}]},LS(),now),null);
assert.equal(shown({id:'c'.repeat(32),mid:msg.mid,msha:H},cfg,LS(),now),null);
assert.equal(shown({id,mid:msg.mid,msha:'f'.repeat(64)},cfgS,LS(),now),null);
assert.equal(shown({id,mid:'owner-20261208-v2',msha:H},cfgS,LS(),now),null);
assert.equal(shown({id,mid:msg.mid,msha:H},cfgS,[{...LS()[0],shown:now-5}],now),null);
assert.equal(shown({id,mid:msg.mid,msha:H},{...cfgS,enabled:'0'},LS(),now),null);
// 원고 감시(ChatGPT 가 원고만 올려도 30분 안에 발송 워크플로를 깨움)
const w0=src.indexOf('const OS_WIN'),w1=src.indexOf('function ownerSendWatch(',w0);
const watch=new Function('OWNER_MID','WEB_ROOT',src.slice(w0,w1)+'\nreturn ownerSendWatchPlan;')(OWNER_MID,'https://x/');
const om={v:2,id:msg.mid,date:day,send:true,sha256:H};
assert.equal(watch(om,[],{},day,8*60),msg.mid);
assert.equal(watch(om,[],{},day,7*60+49),null);                                            // 07:50 전 안 깨움
assert.equal(watch(om,[],{},day,9*60),null); assert.equal(watch(om,[],{},day,8*60+59),msg.mid); assert.equal(watch(om,[],{},day,12*60),null);   // 09:00 이후 안 깨움(#996 반례 A)
assert.equal(watch({...om,date:'2026-12-07',id:'owner-20261207-v1'},[],{},day,8*60),null); // 어제 원고 안 보냄
assert.equal(watch({...om,send:false},[],{},day,8*60),null);
assert.equal(watch({...om,v:1},[],{},day,8*60),null);
assert.equal(watch(om,[{mid:msg.mid,status:'accepted'}],{},day,8*60),null);                // 이미 보냄
assert.equal(watch(om,[{msha:H,status:'unknown'}],{},day,8*60),null);
assert.equal(watch(om,[],{d:day,k:[{id:msg.mid,m:8*60-10}]},day,8*60),null);                // 20분 간격
assert.equal(watch(om,[],{d:day,k:[1,2,3].map(i=>({id:msg.mid,m:i}))},day,8*60),null);      // 같은 원고 3번까지
assert.ok(src.includes("try { rw = rw.concat(ownerSendWatch(new Date())); }"));
assert.ok(src.includes("if (b.action === 'pushTestShown') return pushTestShown(b);") && src.includes("if (b.action === 'pushTestNote' || b.action === 'pushTestStatus') return pushTok(b) ?"));
// 워크플로 쪽 검사(preflight) · 배포 원고 비교 · 원고 발송은 자료 품질검사와 무관
const OM=require('../assets/owner-msg.js'), text='좋은 아침이에요, 대표님!\n12월 8일 화요일, 오늘 확인할 소식을 정리했어요. 서울 아파트 거래 34,483건, 1억 7,250만 원 차이예요. 출처를 함께 적었어요.';
const H2=require('node:crypto').createHash('sha256').update(text).digest('hex');
const c2={v:2,id:'owner-20261208-v1',date:day,from:day,to:day,send:true,text,choices:[],src:'engine#132 comment 1',sha256:H2};
assert.deepEqual(await W.preflight(c2,day),{ok:true,mode:'message',reasons:[]});
assert.equal((await W.preflight({...c2,text:text+' '},day)).reasons.includes('sha_mismatch'),true);   // 글자가 한 글자라도 바뀌면 보내지 않음
assert.equal((await W.preflight(c2,'2026-12-09')).mode,'hold');                                     // 다음 날엔 어제 원고 안 보냄
assert.equal((await W.preflight({...c2,send:false},day)).reasons.includes('send_not_requested'),true);
assert.equal((await W.preflight({id:'owner-20261208-v1',from:day,to:day,text},day)).mode,'plain');  // 예전 모양 → PR #55 시험 톡
assert.equal(W.sameMsg(c2,{...c2}),true); assert.equal(W.sameMsg(c2,{...c2,text:text+'.'}),false); assert.equal(W.sameMsg(c2,null),false);
let cl=null; const at830=()=>Date.parse(day+'T08:31:00+09:00'), om2={...o,now:at830,qa:null,msg,claim:async b=>{cl=b;return plan(b,cfg,rows,[],b.at,day);}};
assert.deepEqual(await W.run(om2),{status:'accepted',recorded:true});
{ // ChatGPT #996 반례 B: 시작은 09시 전이어도 칸 잡기 직전·보내기 직전 시각이 09시를 넘으면 나가지 않음
  const T=h=>Date.parse(day+'T'+h+'+09:00'); let n=0,c=0,st='';
  const go=async(a,b)=>{n=0;c=0;st='';let k=0;const r=await W.run({...om2,now:()=>T(k++?b:a),claim:async b2=>{c++;return plan(b2,cfg,rows,[],b2.at,day);},send:async()=>{n++;return {statusCode:201};},done:async d=>{st=d.status;return {ok:true};}});return [r.status,c,n,st];};
  assert.deepEqual(await go('09:00:00','09:00:00'),['late',0,0,'']);
  assert.deepEqual(await go('08:29:59','08:29:59'),['late',0,0,'']);
  assert.deepEqual(await go('08:59:59','09:00:30'),['failed',1,0,'failed']);
  assert.deepEqual(await go('08:30:00','08:59:59'),['accepted',1,1,'accepted']);
}
assert.equal(cl.mid,msg.mid); assert.equal(cl.msha,H); assert.equal(cl.mday,day);
const pt=fs.readFileSync(path.join(__dirname,'push-owner-test.js'),'utf8');
assert.ok(pt.includes("'assistant/owner-msg.json'];") && pt.includes("return hold('not_deployed')") && pt.includes("post('pushTestStatus',{})") && pt.includes("post('pushTestNote',{mid,reason:why})"));
const TH=require('../assets/asst-thread.js'), start=Date.parse('2026-12-08T00:00:00+09:00');
const th={v:1,st:{x:1},log:[{who:'bot',id:'hello@2026-12-07',at:start-5e6},{who:'me',t:'어제 질문',at:start-4e6},{who:'bot',id:'hello@2026-12-08',at:start+1e6},{who:'me',t:'오늘 질문',at:start+2e6}],meta:{cy:{my:30},seen:{'p:old':start-9e6,'p:today':start+1e6}}};
const r=TH.freshReset(th,start);
assert.deepEqual(r.log.map(m=>m.at),[start-5e6,start-4e6]);
assert.deepEqual(Object.keys(r.meta.seen),['p:old']);
assert.deepEqual(r.meta.cy,{my:30});
assert.equal(th.log.length,4); assert.equal(Object.keys(th.meta.seen).length,2);   // 원본(백업 대상)은 그대로
const sw=fs.readFileSync(path.join(__dirname,'../sw.js'),'utf8');
assert.ok(sw.includes("fresh ? A.pushPick(msgs, [], [], today)") && sw.includes("if (fresh) await asstPut('fresh', [today0]);") && sw.includes("action: 'pushTestPeek', id"));
const page=fs.readFileSync(path.join(__dirname,'../assistant/index.html'),'utf8');
assert.ok(page.includes("LSO.setItem('jdj_asst_thread_bak'") && page.indexOf("LSO.setItem('jdj_asst_thread_bak'")<page.indexOf('TH.freshReset(') && /asst-thread\.js\?v=\d+/.test(page));
{ // #196 밤 늦은 예약 실행: 07:50 전 어제 원고는 정상 대기, 그 뒤·수동·다른 사유는 보류 경보 유지
  const {nightWait}=require('./push-owner-test.js');
  const at=t=>Date.parse('2026-12-16T'+t+':00+09:00'), y={date:'2026-12-15'}, hd=r=>({mode:'hold',reasons:r});
  assert.equal(nightWait('schedule',hd(['date_not_today']),y,'2026-12-16',at('00:39')),true);
  assert.equal(nightWait('push',hd(['date_not_today','range_not_one_day']),y,'2026-12-16',at('07:49')),true);
  assert.equal(nightWait('schedule',hd(['date_not_today']),y,'2026-12-16',at('07:50')),false);   // 준비 기한 뒤 = 진짜 누락
  assert.equal(nightWait('schedule',hd(['date_not_today']),y,'2026-12-16',at('08:03')),false);
  assert.equal(nightWait('workflow_dispatch',hd(['date_not_today']),y,'2026-12-16',at('01:00')),false);   // 손으로 돌린 실행은 그대로 알림
  assert.equal(nightWait('schedule',hd(['date_not_today','banned_word']),y,'2026-12-16',at('01:00')),false);   // 다른 사유 섞임
  assert.equal(nightWait('schedule',hd(['sha_mismatch']),{date:'2026-12-16'},'2026-12-16',at('01:00')),false);
  assert.equal(nightWait('schedule',hd(['date_not_today']),{date:'2026-12-17'},'2026-12-16',at('01:00')),false);   // 미래 날짜 원고는 이상
  assert.equal(nightWait('schedule',{mode:'message',reasons:[]},y,'2026-12-16',at('01:00')),false);
  assert.equal(nightWait('schedule',hd(['date_not_today']),null,'2026-12-16',at('01:00')),false);
  assert.ok(pt.indexOf('nightWait(process.env.GITHUB_EVENT_NAME')<pt.indexOf("if(pf.mode==='hold')return hold("));
}
console.log('대표 전용 시험 발송: 118 checks passed (기존 98 + 명시 재발송 9 + 밤 정상 대기 11, mock only)');
}
test().catch(e=>{console.error(e);process.exitCode=1});
