/* calc #698: mocked speech recognition + real voice.attach, no external API. */
'use strict';
const assert = require('node:assert/strict');
global.self = global;
const store = { jdjVoiceOk: '2026-12-25|ext' };
global.localStorage = { getItem: k => store[k] || null, setItem: (k,v) => { store[k] = v; } };
global.JDJ_SITE = { VOICE_ENABLED: true, LLM_PUBLIC: true, ASSISTANT_LLM: 'server' };
let rec;
global.SpeechRecognition = class { constructor(){rec=this;} start(){} stop(){this.onend();} abort(){this.onend();} say(t){this.onresult({results:[Object.assign([{transcript:t}],{isFinal:true})]});} };
class El {
  constructor(){this.events={};this.kids={};this.classList={add(){},remove(){}};this.hidden=true;this.value='';this.textContent='';this.placeholder='';}
  setAttribute(){} insertBefore(){} appendChild(){} insertAdjacentElement(){} focus(){} setSelectionRange(){}
  querySelector(s){return this.kids[s] ||= new El();}
  querySelectorAll(){return [];}
  addEventListener(n,f){(this.events[n] ||= []).push(f);}
  click(){return this.fire('click');}
  fire(n){return Promise.all((this.events[n]||[]).map(f=>f({preventDefault(){},stopImmediatePropagation(){}})));}
}
const V = require('../assets/voice.js');
const q='광주 오피스텔 이옥으로 살 수 있는 곳 추천해줘.';
assert.equal(V.moneySpeechHint(q).corrected,'광주 오피스텔 2억으로 살 수 있는 곳 추천해줘.');
assert.equal(V.moneySpeechHint('광주 오피스텔 이 옥 이하').replacement,'2억');
assert.equal(V.moneySpeechHint('아파트 3옥에 사려는데').replacement,'3억');
assert.equal(V.moneySpeechHint('집 매매 십옥원').replacement,'10억');
for(const s of ['이옥빌딩 매매','이옥동 오피스텔','광주 오피스텔 2억','이옥으로 가는 길','이옥 오피스텔']) assert.equal(V.moneySpeechHint(s),null,s);
const doc=new El(); doc.head=new El();doc.getElementById=()=>null;doc.createElement=()=>new El();
const form=new El(),input=new El(),sent=[];
const ui=V.attach({doc,form,input,from:'asst',barInside:true,onVoice:async t=>{sent.push(t); input.value='';}});
const send=ui.bar.querySelector('.jv-send'),fix=ui.bar.querySelector('.jv-fix');
const tick=()=>new Promise(r=>setImmediate(r));
(async()=>{
  let p=ui.btn.click();rec.say(q);await send.click();await p;
  assert.equal(sent.length,0,'suspect speech not automatically sent');
  assert.equal(fix.hidden,false,'suggestion offered');assert.equal(input.value,q,'original preserved');
  await fix.click();assert.equal(input.value,'광주 오피스텔 2억으로 살 수 있는 곳 추천해줘.');assert.equal(sent.length,0);
  await form.fire('submit');await tick();assert.equal(sent[0],'광주 오피스텔 2억으로 살 수 있는 곳 추천해줘.');
  p=ui.btn.click();rec.say('광주 오피스텔 2억으로 추천해줘');await send.click();await p;await tick();assert.equal(sent[1],'광주 오피스텔 2억으로 추천해줘','clear speech sends directly');
  p=ui.btn.click();rec.say(q);await form.fire('submit');await p;assert.equal(sent.length,2,'form send also pauses');
  input.value='광주광역시 오피스텔 2억';await input.fire('input');assert.equal(fix.hidden,true);await form.fire('submit');await tick();assert.equal(sent[2],'광주광역시 오피스텔 2억','manual edit preserved');
  p=ui.btn.click();rec.say(q);await ui.bar.querySelector('.jv-cancel').click();await p;assert.equal(sent.length,3,'cancel never sends');
  console.log('PASS 20 assertions: money hint, ambiguous send pause, one-tap edit, clear send, form send, manual edit, cancel');
})().catch(e=>{console.error(e);process.exitCode=1;});
