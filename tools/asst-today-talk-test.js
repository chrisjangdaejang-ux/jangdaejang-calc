/* #132 오늘 톡 전체 및 실제 수신 수. 실제 함수 추출 + mock DOM. node tools/asst-today-talk-test.js */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const h=fs.readFileSync(path.join(__dirname,'../assistant/index.html'),'utf8');
const src=h.slice(h.indexOf('  function todayEntries('),h.indexOf('  function firstView(hid)'));
const today='2026-12-07',at=Date.parse(today+'T01:00:00Z');
const dk=t=>new Date(t+9*3600e3).toISOString().slice(0,10);
const L=[{at:at-864e5,id:'p:y',am:{}},{at,id:'p:a',am:{}},{at:at+1,id:'more:a',more:[{},{}],ids:['p:b','p:c']},{at:at+2,id:'p:c',am:{}},{at:at+3,id:'test:a',am:{}},{at:at+4,id:'q:1',who:'me'}];
let jumped=null;const more={open:false},day={classList:{contains:k=>k==='gday'}};
const nodes={'p:a':{previousElementSibling:day},'more:a':{querySelector:()=>more}};
const badge={disabled:true,setAttribute(){}},doc={querySelector:()=>({querySelector:()=>null})};
const U=new Function('dk','document','$','CHAT','TODAY','morningTarget','jump',src+String.fromCharCode(10)+'return {todayEntries,showTodayTalk,updateTodayTalk,quality(mode){morningGate.ready=marketReady({date:TODAY},{date:TODAY,mode},{date:TODAY,status:"ok"},TODAY);}};')(dk,doc,()=>badge,{log:()=>L},today,id=>nodes[id],el=>{jumped=el});
assert.equal(U.todayEntries(L,today).count,0, '검증 전 저장 목록은 소식으로 세지 않음');
U.quality('normal');
assert.equal(U.todayEntries(L,today).count,3);
assert.ok(U.showTodayTalk());
assert.equal(jumped,day);
assert.equal(more.open,false);   // '소식 n개 더 보기'는 처음엔 접힌 한 줄(대표 12/7 14:20)
assert.equal(badge.textContent,'오늘 톡 3개');
assert.ok(h.indexOf('숫자 출처·저장 안내')<h.indexOf('</aside>'));
assert.ok(!h.includes('<footer class="foot">'));
assert.ok(h.includes('html,body{background-color:#F4F6FA') || (h.includes('html,body{background-color:var(--a-bg)') && /--a-bg:var\(--bg\)/.test(h) && /--bg:#F7F9F8/.test(h)));   // 밝은 바탕(대표 12/7) — 진한 민트 토큰(#534)이면 --a-bg → --bg #F7F9F8
assert.ok(h.includes('PUSH.test(p.title, p.body, url)')&&h.includes('var id=items.count?items.rows[0].id'));
/* 대표 12/19 08:14: 알림으로 열어도 오늘 날짜부터 위에 — 오늘 기준점이 없을 때만 오늘 톡 → 맨 아래 */
assert.ok(h.includes('if (hid || pushEntry()) { if (showTodayTalk()) return; bottom(); return; }') && h.indexOf('var a = anchorEl(); if (a) { jump(a); return; }') < h.indexOf('if (hid || pushEntry()) { if (showTodayTalk())'));
U.quality('hold');
U.updateTodayTalk();
assert.equal(U.todayEntries(L,today).count,0);
assert.ok(badge.hidden && badge.disabled && !badge.textContent);
assert.equal(U.showTodayTalk(),false);
U.quality('normal');
assert.equal(U.todayEntries(L,today).count,3, '대조 재통과 뒤 실제 목록 복원');
console.log('asst-today-talk: passed (mock DOM/source)');
