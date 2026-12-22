'use strict';
const vm=require("node:vm"),fs=require("node:fs"),assert=require("node:assert/strict"),test=require("node:test");
const script = new vm.Script(fs.readFileSync(process.env.BACKEND || __dirname+'/agent-backend.gs','utf8'));
const target='owner@example.invalid', other='not-owner@example.invalid', day='2026-12-21';
function ctx({opt=target,admin=true,degraded=false,channel='email',extra=false,partner=false,partnerMail=target,rp=false,hold=false}={}) {
  const state={BRIEF_OWNER_EXCLUDE_DAILY_EMAIL:opt},logs=[],writes=[],mail=[],tasks=[],alerts=[];
  const prop={getProperty:k=>state[k]??null,setProperty:(k,v)=>{state[k]=v; return prop;}};
  const c=vm.createContext({PropertiesService:{getScriptProperties:()=>prop},Utilities:{formatDate:(t,z,f)=>f==='u'?'1':'11'}, LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})}});
  script.runInContext(c);
  const BC=vm.runInContext('BC',c),rows=[],um={};
  for(const [k,to,n] of [['a',"'OwNeR@EXAMPLE.INVALID",21],['b',other,1]]){
    const r=[];r[BC['카카오id']]=k;r[BC['연락처']]=to;r[BC['최근발송일']]=extra?day:'';
    rows.push({r,row:k,s:{channel:k==='a'?channel:'email',active:true,id:k,adm:k==='a'&&admin,sent:1,areas:n,apts:1,pro:true}});
    um[k]={areas:Array.from({length:n},(_,i)=>({g:'x'+i})),apts:[]};
  }
  const noop=()=>{},nil=()=>'',act=s=>()=>tasks.push(s);
  Object.assign(c,{
    ymd:()=>day,briefState:o=>o.s,bRows:()=>rows,myBriefs:k=>rows.filter(o=>o.row===k),bLog:r=>logs.push(r),setB:(...v)=>writes.push(v),
    bAdminIds:()=>admin?['a']:[],briefAdToday:()=>null,book:()=>({getSheetByName:()=>partner}),dpPlusFor:k=>k==='p'?{mail:partnerMail,pid:'p',keys:[]}:null,
    userBriefMap:()=>um,briefChannels:()=>({kakao:true}),bFetchJson:()=>({date:day,kr:{n:1},mode:hold?'hold':'normal',at:'11'}),bHoldAlert:act('held'),bDeg:()=>false,bSup:()=>degraded,
    axMorning:()=>null,bOps:act('ops'),bPrefetch:noop,mailBatchBegin:noop,mailBatchEnd:noop,capRecord:noop,mailLeftNow:()=>99,
    briefPiece:()=>({nm:'가상',items:[],pro:[],url:'x'}),bPieceLabel:nil,bDegBanner:nil,briefWeeklyHtml:nil,briefMarketHtml:nil,briefKitHtml:nil,bpMailHtml:nil,bKey:nil,
    mailSend:(m,done)=>{mail.push(m);if(done)done({ok:true});return {ok:true}},bmOn:()=>false,solapiSend:()=>{tasks.push('kakao');return {ok:true}},briefKakaoVars:noop,
    briefExpiry:act('expiry'),briefCleanup:act('cleanup'),bbtDaily:act('trial'),baBillDaily:act('billing'),dpDaily:act('partner'),mvDaily:act('move'),baTrialEnded:noop,briefAmRecheck:noop,dpImpFlush:noop,
    axRows:()=>[{}],axSubOf:()=>({k:'a',id:'a',state:'활성',prefs:{rp},sent:0}),axCanSend:()=>true,axCtx:()=>({date:day}),axSentAll:()=>({}),axBuild:()=>({}),
    calWeekDone:()=>true,pvItemsFor:()=>[],axSendWithCal:()=>{alerts.push('alert');return {ok:true}},axCleanup:noop,rpReady:()=>true,axHomesMap:noop,axFavsMap:noop,axKeyId:nil,rpCardsFor:()=>[{}],
    rpMailHtml:()=>({html:''}),rpLinksFor:noop,axSend:()=>{alerts.push('report');return {ok:true}},axDone:noop,axMsg:()=>({html:''}),calInto:nil,rpMark:noop
  });
  return {c,mail,writes,state,tasks,logs,alerts,rows};
}
for(const admin of [true,false])for(const degraded of [true,false])test('daily adm='+admin+' degraded='+degraded,()=>{
  const {c,mail,writes,tasks,logs}=ctx({admin,degraded});
  assert.equal(c.briefDaily(),1); assert.deepEqual(mail.map(x=>x.to),[other]);assert.equal(mail[0].subject.includes('[보완]'),degraded);
  assert.ok(writes.length===2&&writes.every(x=>x[0]==='b'));assert.deepEqual(tasks,['trial','billing','expiry','partner','move','cleanup']);
  assert.ok(logs.some(x=>x[1]==='a'&&x[3].includes('제외')));c.briefDaily();assert.equal(mail.length,1);
});
for(const key of ['BRIEF_WAIT','BRIEF_HOLD'])test('resume '+key,()=>{
  const {c,state,mail}=ctx();state[key]=day;assert.equal(c.briefRecover(),'resumed:1');assert.deepEqual(mail.map(m=>m.to),[other]);
});
test('hold still blocks',()=>{const {c,mail,tasks}=ctx({hold:true});assert.equal(c.briefDaily(),'hold');assert.deepEqual(tasks,['held']);assert.equal(mail.length,0)});
test('recover extra',()=>{const {c,state,mail}=ctx({extra:true});state.BRIEF_DEG=state.BRIEF_SENT=day;assert.equal(c.briefRecover(),1);assert.deepEqual(mail.map(m=>m.to),[other]);assert.ok(mail[0].subject.includes('[추가]'));assert.deepEqual(JSON.parse(state.BRIEF_EXTRA_DONE).ids,['b'])});
test('partner skip + normal',()=>{for(const partnerMail of [target,other]){const {c,mail}=ctx({partner:true,partnerMail});const n=c.dpPlusBriefs(day,{p:{areas:[{g:'x'}]}},()=>({}),{},{date:day});assert.equal(n,Number(partnerMail===other));assert.equal(mail.length,n)}});
test('admin direct',()=>{const {c,rows,mail}=ctx();assert.equal(c.bAdminSend(rows[0],rows[0].s,c.userBriefMap(),day,Date.now(),()=>({}),{},null,{date:day},null,()=>null,()=>null),false);assert.equal(mail.length,0)});
test('no property allows original multiple admin chunks',()=>{const {c,mail}=ctx({opt:null});assert.equal(c.briefDaily(),2);assert.equal(mail.length,3)});
test('Kakao channel unaffected',()=>{const {c,tasks}=ctx({channel:'kakao'});assert.equal(c.briefDaily(),2);assert.ok(tasks.includes('kakao'))});
test('free opt-in alerts still eligible',()=>{const {c,alerts}=ctx();assert.equal(c.axBriefMail('a'),null);assert.ok(c.axBriefMail('b'));assert.equal(c.alertsDaily(),1);assert.deepEqual(alerts,['alert'])});
test('opt-in Monday scorecard still eligible',()=>{const {c,alerts}=ctx({rp:true});assert.equal(c.reportWeekly(),1);assert.deepEqual(alerts,['report'])});
test('final dispatch stop',()=>{const {c,mail}=ctx();assert.throws(()=>c.briefMail(target,day,[],{id:'a'},true,{},{}),/일일 이메일 제외/);assert.equal(mail.length,0)});