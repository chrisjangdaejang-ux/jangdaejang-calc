/* #234: 대표 기기 한 대 시험. 기존 일반 발송 코드와 별도. 실행 전 서버 등록/enable 필요. */
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {gate,todayKST}=require('./push-wake.js');
const REPO='chrisjangdaejang-ux/jangdaejang-calc';
const DATA='https://chrisjangdaejang-ux.github.io/jangdaejang-data/data/brief/';
const SITE='https://chrisjangdaejang-ux.github.io/jangdaejang-calc/';
const files=['assistant/index.html','sw.js','assets/assistant-core.js','assets/assistant-hybrid.js','assets/guide.js'];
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
async function run(o) {
  if(!o.sha||!/^[a-f0-9]{40}$/.test(o.sha)||!/^\d{1,20}-\d{1,6}$/.test(o.request))return {status:'invalid_request'};
  if(!o.qa||!['normal','supplement'].includes(o.qa.mode)||!gate(o.qa,todayKST(o.now())).go)return {status:'qa_blocked'};
  const p=await o.claim({request:o.request,sha:o.sha,at:o.now()});
  if(!p||p.ok!==true||!p.item||typeof p.item.e!=='string')return {status:'not_claimed',reason:p&&p.err||'server'};
  if(!/^https:\/\/(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com|[a-z0-9.-]+\.push\.apple\.com)\//.test(p.item.e))return {status:'invalid_target'};
  let status='unknown';
  try {
    const r=await o.send(p.item.e);
    status=r&&[200,201,202].includes(r.statusCode)?'accepted':'failed';
  }catch(e){status=e&&Number.isInteger(e.statusCode)?'failed':'unknown';}
  let done=false;
  try{const d=await o.done({request:o.request,sha:o.sha,status});done=!!(d&&d.ok);}catch(e){}
  return {status,recorded:done};
}
async function main(){
  if(process.env.GITHUB_REPOSITORY!==REPO||process.env.GITHUB_EVENT_NAME!=='workflow_dispatch'||process.env.GITHUB_REF!=='refs/heads/main')throw Error('wrong_workflow_context');
  const tok=process.env.PUSH_TOKEN, pub=process.env.VAPID_PUBLIC_KEY, priv=process.env.VAPID_PRIVATE_KEY, gh=process.env.GH_TOKEN;
  if(!tok||!pub||!priv||!gh)throw Error('missing_existing_credentials');
  const api=(/const API = '([^']+)'/.exec(fs.readFileSync(path.join(__dirname,'../assets/agents.js'),'utf8'))||[])[1];
  if(!api||!/^https:\/\/script\.google\.com\//.test(api))throw Error('invalid_api');
  const options={cache:'no-store',signal:AbortSignal.timeout(15000)};
  async function json(u,opt){try{const r=await fetch(u,{...options,...opt,signal:AbortSignal.timeout(15000)});return r.ok?await r.json():null;}catch(e){return null;}}
  async function getText(u){try{const r=await fetch(u,{...options,signal:AbortSignal.timeout(15000)});return r.ok?await r.text():null;}catch(e){return null;}}
  const getJson=p=>json('https://api.github.com/repos/'+REPO+'/'+p,{headers:{Authorization:'Bearer '+gh,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'}});
  const sha=await verifyDeployment(getJson,getText);
  if(!sha)throw Error('latest_deployment_not_verified');
  const qa=await json(DATA+'qa.json');
  const request=String(process.env.GITHUB_RUN_ID||'')+'-'+String(process.env.GITHUB_RUN_ATTEMPT||'');
  const post=(action,b)=>json(api,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({...b,action,tok})});
  const webpush=require('web-push');
  const r=await run({sha,request,qa,now:Date.now,claim:b=>post('pushTestClaim',b),done:b=>post('pushTestDone',b),send:e=>webpush.sendNotification({endpoint:e},null,{vapidDetails:{subject:SITE,publicKey:pub,privateKey:priv},TTL:300,urgency:'normal',topic:'jdj-owner-test'})});
  // 외부 응답/주소/식별자/비밀값은 로그에 쓰지 않음. accepted = 중계 접수, 실제 수신은 별도.
  console.log('대표 전용 시험: '+r.status+' · 기록 '+(r.recorded===true?'성공':'미확인')+' · 배포 '+sha.slice(0,12));
  if(r.status!=='accepted'||!r.recorded)process.exitCode=1;
}
module.exports={deploymentOK,verifyDeployment,run};
/* 이 파일 이름이 tools/*-test.js 묶음 시험에 함께 잡혀요 — GitHub Actions 밖(작업자 컴퓨터)에서는 아무것도 보내지 않고 끝(실패로 세지 않음) */
if(require.main===module&&process.env.GITHUB_ACTIONS!=='true')console.log('대표 전용 시험: GitHub Actions 밖이라 보내지 않아요(정상).');
else if(require.main===module)main().catch(()=>{console.log('대표 전용 시험: 사전 확인 실패, 또는 실행 상태 미확인. 자동 재발송 금지.');process.exitCode=1;});
