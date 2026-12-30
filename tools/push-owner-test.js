/* #234: 대표 기기 한 대 시험. 기존 일반 발송 코드와 별도. 실행 전 서버 등록/enable 필요.
   v97 대표 비서톡 원고 발송(engine #132·#234, 대표 12/9 08:48 — ChatGPT 가 원고 등록·발송 요청, 서버·워크플로가 자동 검증, Claude 손 안 거침):
   - assistant/owner-msg.json 이 v2(send:true) 면 '원고 발송': ① 자동 검사(assets/owner-msg.js check — 오늘 날짜·id·필수 칸·금지어·길이·숫자 모양)
     ② 글 해시 = 원고의 sha256 ③ 사이트(Pages)에 올라간 원고가 main 과 글자까지 같을 때까지 기다림(최대 약 3분 30초) ④ 서버가 다시 확인(오늘·같은 원고 재발송 금지) 후 대표 기기 한 대로
     ⑤ 어느 단계든 실패하면 보내지 않고 서버에 사유를 남김(운영 메일) · 실행 요약에 사유. 사유표: 엔진 docs/collab/50-owner-send.md
   - v2 원고가 오늘 날짜가 아니면 아무것도 보내지 않아요(어제 원고 반복 금지). v2 원고가 없으면(예전 모양) PR #55 시험 톡 그대로. */
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {gate,todayKST}=require('./push-wake.js');
const OM=require('../assets/owner-msg.js');
const REPO='chrisjangdaejang-ux/jangdaejang-calc';
const DATA='https://chrisjangdaejang-ux.github.io/jangdaejang-data/data/brief/';
const SITE='https://chrisjangdaejang-ux.github.io/jangdaejang-calc/';
const files=['assistant/index.html','sw.js','assets/assistant-core.js','assets/assistant-hybrid.js','assets/guide.js','assets/owner-msg.js','assistant/owner-msg.json'];
function deploymentOK(main, build){return !!(main&&/^[a-f0-9]{40}$/.test(main.sha||'')&&build&&build.status==='built'&&build.commit===main.sha);}
async function verifyDeployment(getJson,getText) {
  const [main,build]=await Promise.all([getJson('commits/main'),getJson('pages/builds/latest')]);
  if(!deploymentOK(main,build))return null;
  const sha=main.sha, tag='?owner-test='+encodeURIComponent(sha);
  const values=await Promise.all(files.map(async f=>{
    const [raw,web]=await Promise.all([getText('https://raw.githubusercontent.com/'+REPO+'/'+sha+'/'+f),getText(SITE+f+tag)]);
    return raw!==null&&web!==null&&raw.length>0&&raw===web;
  }));
  return values.every(Boolean)?sha:null;
}
/** v97 원고 발송 전 검사 → { ok, mode:'message'|'plain'|'hold', reasons[] }. cfg = main 의 assistant/owner-msg.json, today = KST 날짜 */
async function preflight(cfg, today) {
  if(!cfg||cfg.v!==2)return {ok:true,mode:'plain',reasons:[]};
  const r=OM.check(cfg,today,{send:true});
  if(OM.valid(cfg)&&(await OM.sha(cfg.text))!==cfg.sha256)r.push('sha_mismatch');
  return {ok:!r.length,mode:r.length?'hold':'message',reasons:r};
}
/** 사이트에 올라간 원고가 main 원고와 같은가(id·해시·글자) */
function sameMsg(a,b){return !!(a&&b&&a.v===b.v&&a.id===b.id&&a.sha256===b.sha256&&a.text===b.text&&a.date===b.date&&a.from===b.from&&a.to===b.to&&a.send===b.send&&a.src===b.src&&JSON.stringify(a.choices||[])===JSON.stringify(b.choices||[]));}
function ownerContext(env){return !!(env.GITHUB_REPOSITORY===REPO&&env.GITHUB_REF==='refs/heads/main'&&['workflow_dispatch','push','schedule'].includes(env.GITHUB_EVENT_NAME)&&env.GITHUB_ACTOR==='chrisjangdaejang-ux'&&env.GITHUB_TRIGGERING_ACTOR==='chrisjangdaejang-ux');}
/** #196(ChatGPT 12/16 01:33): GitHub 예약이 몇 시간 늦게 돈 밤 실행(00:39~01:51)이 '어제 원고'를 보고 보류 경보를 냄 → 고장 아님.
    자동 실행(schedule·push)이고 한국 시간 07:50(원고 준비 기한 — 12/30 08:30 발송으로 바꾸며 06:30 에서 늦춤) 전이며, 막힌 이유가 '날짜가 오늘 아님'뿐이고 원고 날짜가 오늘보다 앞이면 '정상 대기'(경보·보류 메모 없음, 보내지도 않음).
    07:50 이후 오늘 원고 없음, 손으로 돌린 실행, 다른 사유(금지어·해시 등)가 섞이면 그대로 보류 경보. 전날 원고 발송·검증 우회 없음. */
const DATE_ONLY=new Set(['date_not_today','range_not_one_day']);
function nightWait(event,pf,cfg,today,now){
  if(event!=='schedule'&&event!=='push')return false;
  if(!pf||pf.mode!=='hold'||!pf.reasons.length||!pf.reasons.every(x=>DATE_ONLY.has(x)))return false;
  if(!cfg||typeof cfg.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(cfg.date)||!(cfg.date<today))return false;
  const k=new Date(now+9*3600e3);
  return k.getUTCHours()*60+k.getUTCMinutes()<7*60+50;
}
function automaticHold(event,pf){return (event==='push'||event==='schedule')&&pf.mode!=='message';}   // 예약 실행(검증 관문)도 오늘 원고가 없으면 시험 톡을 보내지 않고 보류(경보)
/** 보내기 전 검증 관문(대표 12/13 08:55 — 원고 06:30 → 검증 06:30~07:40 → 08:00 발송, 실패면 보내지 않고 경보). engine docs/collab/58 8-12 ③
    o = { phase:'check'|'final'|'push'|'dispatch', gate:'success'|'failure'|''(누락은 보류), mode, now(ms) } → { act:'go'|'wait'|'skip'|'hold', ms?, why } */
const SEND_MIN=8*60+30,SEND_END=9*60;   // 08:30 발송(대표 12/30 20:03), 09:00 이후 자동 발송 없음
/** 원고를 보내도 되는 시각인지(08:30~08:59) — 시작할 때 한 번이 아니라 칸 잡기 직전·보내기 직전마다 다시 봄(ChatGPT #996 반례 B) */
function inWindow(now){const k=new Date(now+9*3600e3),m=k.getUTCHours()*60+k.getUTCMinutes();return m>=SEND_MIN&&m<SEND_END;}
function gatePlan(o){
  if(o.mode!=='message')return {act:'go',why:''};
  if(o.gate==null||o.gate==='')return {act:'hold',why:'gate_missing'};
  if(o.gate!=='success')return {act:'hold',why:'gate_failed'};
  const k=new Date(o.now+9*3600e3), min=k.getUTCHours()*60+k.getUTCMinutes();
  if(o.phase==='check')return {act:'skip',why:'1차 검증 통과 — 08:30 발송 대기'};
  if(min>=SEND_END)return {act:'skip',why:'09시 이후 — 뒤늦은 발송 없음(다음 날 08:30 비서톡에)'};   // 서버가 대신 깨운 실행(workflow_dispatch)도 같음(ChatGPT #996 반례 A)
  if(min<SEND_MIN){
    /* 12/21 #132: GitHub 예약 4개(06:35·07:45·08:03·08:19)가 모두 안 돈 날, 서버 대신 깨우기(workflow_dispatch 07:08·07:38)가
       '08:00 전 = 건너뜀'으로 끝나 그날 발송이 없었음(12/20·12/21 2일 연속). 07:30 이후 대신 실행·손 실행도 최종 검증처럼 08:00까지 기다렸다 발송.
       중복은 아래 서버 기록(이미 보낸 원고 건너뜀)·서버 접수 거절(message_already_sent)이 그대로 막음. push(원고 머지)는 그대로 건너뜀. */
    if((o.phase==='final'||o.phase==='workflow_dispatch')&&SEND_MIN-min<=30)return {act:'wait',ms:(SEND_MIN-min)*60e3-k.getUTCSeconds()*1e3,why:'08:30까지 기다렸다 발송'};
    return {act:'skip',why:'08:30 발송 대기(Cloudflare 08:30 · 예비 08:03·08:19 실행이 보냄)'};
  }
  return {act:'go',why:''};
}
async function run(o) {
  if(!o.sha||!/^[a-f0-9]{40}$/.test(o.sha)||!/^\d{1,20}-\d{1,6}$/.test(o.request))return {status:'invalid_request'};
  const msg=o.msg||null;   // { mid, msha, mday } — 원고 발송(자료 품질검사 qa 와 무관: 원고는 ChatGPT 가 검증해 올린 글)
  if(!msg&&(!o.qa||!['normal','supplement'].includes(o.qa.mode)||!gate(o.qa,todayKST(o.now())).go))return {status:'qa_blocked'};
  if(msg&&!inWindow(o.now()))return {status:'late'};
  const p=await o.claim(Object.assign({request:o.request,sha:o.sha,at:o.now()},msg||{}));
  if(!p||p.ok!==true||!p.item||typeof p.item.e!=='string')return {status:'not_claimed',reason:(p&&p.err||'server')+(p&&p.d&&typeof p.d==='object'?' '+JSON.stringify(p.d).slice(0,300):'')};
  if(!/^https:\/\/(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com|[a-z0-9.-]+\.push\.apple\.com)\//.test(p.item.e))return {status:'invalid_target'};
  let status='unknown';
  try {
    const late=msg&&!inWindow(o.now());   // 칸을 잡는 사이 09시가 됨 → 보내지 않고 '실패(안 나감)'로 기록
    const app=/^https:\/\/fcm\.googleapis\.com\/zyapp\//.test(p.item.e);   // 안드로이드 앱 기기는 웹 알림 방식으로 보낼 수 없음(예비 길에는 앱 발송 열쇠가 없음) → 안 보내고 '실패(안 나감)'
    const r=late||app?null:await o.send(p.item.e);
    status=r&&[200,201,202].includes(r.statusCode)?'accepted':'failed';
  }catch(e){status=e&&Number.isInteger(e.statusCode)?'failed':'unknown';}
  let done=false;
  try{const d=await o.done({request:o.request,sha:o.sha,status});done=!!(d&&d.ok);}catch(e){}
  return {status,recorded:done};
}
async function main(){
  if(!ownerContext(process.env))throw Error('wrong_workflow_context');
  const tok=process.env.PUSH_TOKEN, pub=process.env.VAPID_PUBLIC_KEY, priv=process.env.VAPID_PRIVATE_KEY, gh=process.env.GH_TOKEN;
  if(!tok||!pub||!priv||!gh)throw Error('missing_existing_credentials');
  const api=(/const API = '([^']+)'/.exec(fs.readFileSync(path.join(__dirname,'../assets/agents.js'),'utf8'))||[])[1];
  if(!api||!/^https:\/\/script\.google\.com\//.test(api))throw Error('invalid_api');
  const options={cache:'no-store',signal:AbortSignal.timeout(15000)};
  async function json(u,opt){try{const r=await fetch(u,{...options,...opt,signal:AbortSignal.timeout(15000)});return r.ok?await r.json():null;}catch(e){return null;}}
  async function getText(u){try{const r=await fetch(u,{...options,signal:AbortSignal.timeout(15000)});return r.ok?await r.text():null;}catch(e){return null;}}
  const getJson=p=>json('https://api.github.com/repos/'+REPO+'/'+p,{headers:{Authorization:'Bearer '+gh,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'}});
  const post=(action,b)=>json(api,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({...b,action,tok})});
  const today=todayKST(), cfg=(()=>{try{return JSON.parse(fs.readFileSync(path.join(__dirname,'../assistant/owner-msg.json'),'utf8'));}catch(e){return null;}})();
  const pf=await preflight(cfg,today); let msg=null;
  const ph0=process.env.OWNER_PHASE||'push';
  /* 12/22: 보류 사유를 실행 화면 맨 위(주석 ::error)에도 — 경보 이슈('배포 실패 경보')의 실행 기록 주소로 들어가면 어떤 검사가 실패했는지 바로 보이게. 06:35 1차면 07:45 최종 전 고칠 시간 표시 */
  const hold=async why=>{const mid=cfg&&cfg.id||'';await post('pushTestNote',{mid,reason:why}).catch(()=>null);summary('보류(보내지 않음) · 원고 '+mid+' · 사유 '+why);console.log('대표 비서톡: 보내지 않음 — '+why);console.log('::error title=대표 비서톡 보류('+(ph0==='check'?'1차 검증 — 08:20 전까지 고치면 자동 발송':ph0)+')::'+String(mid+' '+why).replace(/[\r\n%]/g,' ').slice(0,400));process.exitCode=1;};
  if(nightWait(process.env.GITHUB_EVENT_NAME,pf,cfg,today,Date.now())){summary('정상 대기 — 07:50 원고 준비 전, 남은 원고는 '+(cfg.date||'')+'(오늘 '+today+') · 보내지 않음·경보 없음');console.log('대표 비서톡: 07:50 원고 준비 전이라 정상 대기(보내지 않음)');return;}
  if(pf.mode==='hold')return hold(pf.reasons.join(','));
  if(automaticHold(process.env.GITHUB_EVENT_NAME,pf))return hold('automatic_requires_today_v2');
  const gp=gatePlan({phase:ph0,gate:process.env.OWNER_GATE,mode:pf.mode,now:Date.now()});
  /* 12/22: 관문 통과 기록(서버 v196 gate:ok — 메일 없음). Cloudflare 08:00 은 이 원고의 마지막 관문 기록이 보류일 때만 막음 → 06:35 실패 뒤 07:45 통과면 보냄 */
  if(pf.mode==='message'&&process.env.OWNER_GATE==='success'&&cfg&&cfg.id)await post('pushTestNote',{mid:cfg.id,ok:true,phase:ph0==='check'?'check':ph0==='final'?'final':'other'}).catch(()=>null);
  if(gp.act==='hold'&&pf.mode==='message'){const st0=await post('pushTestStatus',{});if(st0&&Array.isArray(st0.ledger)&&st0.ledger.some(x=>x.mid===cfg.id&&x.msha===cfg.sha256&&x.status!=='failed')){summary('검증 관문 실패 — 이미 보낸 원고 '+cfg.id+'라 다시 보내지 않음(경보 메일 없음, 결과는 산출물)');console.log('대표 비서톡: 검증 실패 · 이미 보낸 원고');return;}}   // 오후 재점검(머지·수동 실행)에서 이미 보낸 원고로 보류 메일이 가지 않게
  if(gp.act==='hold'){let f='';try{f=JSON.parse(fs.readFileSync(process.env.OWNER_GATE_JSON||'gate-out/gate.json','utf8')).rows.filter(x=>!x.ok).map(x=>x.id).join('/').slice(0,120);}catch(e){}return hold(gp.why+(f?':'+f:''));}
  if(gp.act==='skip'){summary(gp.why+' · 원고 '+(cfg&&cfg.id||''));console.log('대표 비서톡: '+gp.why);return;}
  if(gp.act==='wait'){console.log('대표 비서톡: '+gp.why+' ('+Math.round(gp.ms/60e3)+'분)');await new Promise(r=>setTimeout(r,Math.max(0,gp.ms)));}
  if(pf.mode==='message'){
    const st=await post('pushTestStatus',{});
    if(!st||!st.ok||!Array.isArray(st.ledger))return hold('status_unverified');
    const previous=st.ledger.filter(x=>(x.mid===cfg.id||x.msha===cfg.sha256)&&x.status!=='failed');
    const attempts=st.ledger.filter(x=>x.mid===cfg.id||x.msha===cfg.sha256);
    const retry=process.env.OWNER_RETRY_ID===cfg.id&&attempts.length===1&&previous.length===1&&previous[0].mid===cfg.id&&previous[0].msha===cfg.sha256&&previous[0].status==='accepted'&&!previous[0].shown&&previous[0].day===today&&Date.now()-previous[0].at>=600000;
    if(previous.length&&!retry){summary('이미 보낸 원고 '+cfg.id+' — 표시 '+(previous.some(x=>x.shown&&x.shownSha===cfg.sha256)?'확인':'미확인')+' · 다시 보내지 않음');console.log('대표 비서톡: 이미 보낸 원고라 건너뜀(재발송 금지)');return;}
    msg={mid:cfg.id,msha:cfg.sha256,mday:cfg.date}; if(retry)msg.retryUnshown=true;
  }
  let sha=null;
  for(let i=0;i<(pf.mode==='message'?31:1)&&!sha;i++){
    if(i)await new Promise(r=>setTimeout(r,30000));
    sha=await verifyDeployment(getJson,getText);
    if(sha&&msg){const web=await json(SITE+'assistant/owner-msg.json?owner-send='+sha);if(!sameMsg(web,cfg))sha=null;}
    if(sha&&msg&&msg.retryUnshown){const ping=await json(api+'?action=ping');if(!ping||!ping.ok||!/^v\d+$/.test(ping.v)||Number(ping.v.slice(1))<106)sha=null;}
  }
  if(!sha){if(msg)return hold('not_deployed');throw Error('latest_deployment_not_verified');}
  const qa=msg?null:await json(DATA+'qa.json');
  const request=String(process.env.GITHUB_RUN_ID||'')+'-'+String(process.env.GITHUB_RUN_ATTEMPT||'');
  const webpush=require('web-push');   // urgency high: normal 이면 휴대폰 절전 중 몇 분 늦게 옴(12/15 08:00 발송 → 08:08 도착)
  const r=await run({sha,request,qa,msg,now:Date.now,claim:b=>post('pushTestClaim',b),done:b=>post('pushTestDone',b),send:e=>webpush.sendNotification({endpoint:e},null,{vapidDetails:{subject:SITE,publicKey:pub,privateKey:priv},TTL:3600,urgency:'high',topic:'jdj-owner-test'})});
  // 외부 응답/주소/식별자/비밀값은 로그에 쓰지 않음. accepted = 중계 접수, 실제 수신은 별도.
  console.log((msg?'대표 비서톡 '+msg.mid:'대표 전용 시험')+': '+r.status+(r.reason?' ('+r.reason+')':'')+' · 기록 '+(r.recorded===true?'성공':'미확인')+' · 배포 '+sha.slice(0,12));
  summary((msg?'원고 '+msg.mid+' (sha256 '+msg.msha.slice(0,12)+')':'시험 톡')+' → '+r.status+(r.reason?' · 사유 '+r.reason:'')+' · 배포 '+sha.slice(0,12));
  /* v172 cf_first: 새 길(Cloudflare 08:00)이 이 원고를 맡는 시간 — 예전 길은 보류 기록을 남기지 않고 조용히 끝(보류 기록이 새 길을 막지 않게, 실패로 세지 않음) */
  if(r.status==='late'){console.log('대표 비서톡: 09시가 지나 보내지 않음');return;}
  if(msg&&r.status==='not_claimed'&&/^(cf_first|not_send_window)/.test(String(r.reason))){console.log(/^cf/.test(String(r.reason))?'대표 비서톡: Cloudflare 08:30 발송이 맡음 — 예전 길은 보내지 않음':'대표 비서톡: 발송 시각(08:30~08:59) 밖이라 서버가 받지 않음');return;}
  if(msg&&r.status==='not_claimed'&&!/already_sent/.test(String(r.reason)))await post('pushTestNote',{mid:msg.mid,reason:'server_'+r.reason}).catch(()=>null);
  if(r.status!=='accepted'||!r.recorded)process.exitCode=1;
}
function summary(t){try{if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,'- '+t+'\n');}catch(e){}}
module.exports={deploymentOK,verifyDeployment,run,preflight,sameMsg,ownerContext,automaticHold,gatePlan,nightWait,inWindow};
/* 이 파일 이름이 tools/*-test.js 묶음 시험에 함께 잡혀요 — GitHub Actions 밖(작업자 컴퓨터)에서는 아무것도 보내지 않고 끝(실패로 세지 않음) */
/* 발송은 calc 저장소의 '대표 전용 시험 톡' 워크플로에서만 — 다른 저장소·다른 워크플로(예: timing 사이트 화면 점검이 tools/*-test.js 묶음으로 실행)에서는 절대 보내지 않음 */
const OWNER_RUN=process.env.GITHUB_ACTIONS==='true'&&process.env.GITHUB_REPOSITORY===REPO&&process.env.GITHUB_WORKFLOW==='대표 전용 시험 톡';
if(require.main===module&&!OWNER_RUN)console.log('대표 전용 시험: 발송 워크플로 밖이라 보내지 않아요(정상).');
else if(require.main===module)main().catch(()=>{console.log('대표 전용 시험: 사전 확인 실패, 또는 실행 상태 미확인. 자동 재발송 금지.');process.exitCode=1;});
