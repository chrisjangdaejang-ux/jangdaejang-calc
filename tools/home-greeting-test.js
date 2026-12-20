'use strict';
/* 실제 홈 구현 블록을 실행해 KST/회원 상태/복귀 이벤트를 독립 시험. 브라우저 모의 DOM이며 실기기 아님. */
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),path=require('path');
const js=fs.readFileSync(path.join(__dirname,'../assets/home2.js'),'utf8');
const css=fs.readFileSync(path.join(__dirname,'../assets/home2.css'),'utf8');
const source=js.match(/\/\* HOME_GREETING_START[\s\S]*?HOME_GREETING_END \*\//);
assert(source); let count=0; const check=(name,fn)=>{fn();count++;console.log('PASS '+name)};
let now=Date.parse('2026-12-20T00:00:00Z'),u=null,authCb,interval;
let hi={textContent:''}, winEvents={},docEvents={};
class Clock extends Date{static now(){return now}}
let ctx={Date:Clock,window:{JDJ_AUTH:{user:()=>u,onChange:fn=>authCb=fn},addEventListener:(k,f)=>winEvents[k]=f,setInterval:f=>interval=f},document:{hidden:false,addEventListener:(k,f)=>docEvents[k]=f},$:(id)=>id==='h2Hi'?hi:null};
vm.createContext(ctx); vm.runInContext(source[0],ctx);
const greet=(ms,user)=>ctx.homeGreeting(Date.parse(ms),user);
const days=['일요일','월요일','화요일','수요일','목요일','금요일','토요일'];
for(let d=0;d<7;d++) for(let h of [0,4,5,10,11,16,17,21,22,23]){
  let dt=new Date(Date.UTC(2026,11,20+d,h-9));
  check(days[d]+' '+h+'시',()=>{let s=ctx.homeGreeting(dt.getTime(),null);assert(s.includes(days[d]));assert(s.includes(h<5?'시작':h<11?'아침':h<17?'오후':h<22?'저녁':'밤'));});
}
check('일요일과 월요일 경계 KST',()=>{assert(greet('2026-12-20T14:59:59Z',null).includes('일요일 밤'));assert(greet('2026-12-20T15:00:00Z',null).includes('월요일의 시작'));});
check('주말 아침 인사',()=>assert.match(greet('2026-12-20T00:00:00Z',null),/^여유로운 일요일/));
check('등록된 계정 닉네임',()=>assert.match(greet('2026-12-20T00:00:00Z',{nick:'테스트'}),/^테스트님,/));
check('님 중복 없음',()=>assert.match(greet('2026-12-20T00:00:00Z',{nick:'테스트님'}),/^테스트님,/));
for(let n of ['',null,'카카오 회원','<img>','\u202e가','😀','  ']) check('미설정/부적합 닉네임 '+JSON.stringify(n),()=>assert.equal(greet('2026-12-20T00:00:00Z',{nick:n}),greet('2026-12-20T00:00:00Z',null)));
check('긴 닉네임 제한',()=>assert.match(greet('2026-12-20T00:00:00Z',{nick:'가'.repeat(20)}),new RegExp('^'+'가'.repeat(12)+'님,')));
check('초기 익명 인사',()=>{ctx.watchGreeting();assert.match(hi.textContent,/일요일 아침/);assert(!hi.textContent.includes('님,'));});
check('로그인 이벤트 반영',()=>{u={nick:'첫회원'};authCb();assert.match(hi.textContent,/첫회원님/);});
check('계정 변경 화면 복귀',()=>{u={nick:'다른회원'};winEvents.focus();assert.match(hi.textContent,/다른회원님/);assert(!hi.textContent.includes('첫회원'));});
check('다른 탭 로그아웃',()=>{u=null;winEvents.storage({key:'jdj_auth'});assert(!hi.textContent.includes('다른회원'));});
check('자정 넘어 자동 갱신',()=>{now=Date.parse('2026-12-20T15:00:00Z');interval();assert.match(hi.textContent,/월요일의 시작/);});
check('숨은 탭 다시 보이면 갱신',()=>{ctx.document.hidden=true;now=Date.parse('2026-12-21T03:00:00Z');interval();assert.match(hi.textContent,/시작/);ctx.document.hidden=false;docEvents.visibilitychange();assert.match(hi.textContent,/월요일 오후/);});
check('무효 세션 예외 안전',()=>{ctx.window.JDJ_AUTH.user=()=>{throw Error('invalid')};winEvents.pageshow();assert(!hi.textContent.includes('님,'));});
check('긴 문장 줄바꿈 CSS',()=>{const x=css.match(/\.h2-hi\s*\{[^}]+\}/)[0];assert.match(x,/white-space: normal/);assert.match(x,/overflow-wrap: anywhere/);assert(!/ellipsis/.test(x));});
check('초기 화면 안전 렌더',()=>assert(js.includes('esc(greet())')));
check('시작 시 로그인/시간 갱신 연결',()=>assert(js.includes('watchGreeting();\n    moveBiz();')));
console.log(count+' passed, 0 failed (코드 유닛·모의 이벤트; 실제 브라우저/기기 미실행)');