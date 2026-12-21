// Synthetic fixtures. No network, credentials or recorded user inputs.
const assert = require('node:assert/strict');
const H=require('../assets/assistant-hybrid'), G=require('../assets/guide-core');
const L=require('../assets/llm-gateway'), R=require('../assets/asst-rule-tools');
const ix={sgg:{'99999':{name:'가상군',sido:'가상도'}}};
const doc={c:'99999',pfrom:'202312',to:'202611',e:{예시면:{pj:{답:[6,0,12000],대:[10,0,30000],전:[2,0,90000]}}}};
const E={ix,G,rules:R.make({G}),today:'2026-12-21',loadNR:async(f,c)=>f==='land'&&c==='99999'?doc:null};
const fail=()=>{throw Error('unexpected external call')};
global.fetch=fail;
const ask=(t,i,e=E)=>H.create({gw:{chat:fail,plan:fail},E:e}).handle(t,{goal:'hold',need:['danji']},i);
(async()=>{
 let n=0;
 const lot=[321,7].join('-');
 const addr='가상군 예시면 예시리 '+lot;
 const q=addr+'번지 시세 알려줘';
 assert(!L.mask(q).includes(lot));
 for (const prev of ['토지 양도세 알려줘','땅 매입가 5억 매도가 9억 양도세','취득세 계산','전세 대출 얼마야','']) {
   const info={first:1,live:true,turns:[{r:'u',t:prev},{r:'b',k:'card',t:'세금 안내'}],users:[prev]};
   for (const t of [q,addr+' 시세는?',addr+'번지 토지 실거래',addr+'번지 땅값 알려줘',addr.replace(lot,'산 '+lot)+' 평당가',addr+'번지 주변 시세가 지금 어느 정도인지 알려 주세요']) {
     const pre=await H.preTools(t,info,E);
     assert(!H.preCard(pre)?.head?.includes('양도세'));
     const r=await ask(t,info),txt=r.msgs[0].hy.t;
     assert(r.trace.parcelPrice && !r.trace.live);
     assert(!decodeURIComponent(JSON.stringify(r)).includes(lot));
     assert(!/양도세|취득세|5억|9억|가려|90,000/.test(txt));
     assert(txt.includes('예시면 전체') && txt.includes('30,000') && txt.includes('12,000'));
     n++;
   }
 }
 const i={first:1,live:true,turns:[{r:'u',t:'토지 양도세'}]};
 assert(!H.preQs('시세는?',i).some(([key,t])=>key==='rule_info' && t.includes('양도세')));
 assert(H.preQs('양도세는?',i).some(([key,t])=>key==='rule_info' && t.includes('토지')));
 assert((await H.preTools('토지 양도세 알려줘',i,E)).some(x=>x.tool==='rule_info'));
 let seen='';
 const check=await ask(q,i,{...E,landAddr:async a=>{seen=a;return {ok:true,feat:{jimok:'대',zone:'가상지역'},price:[[2026,21000]]}}});
 assert.equal(seen,addr);
 assert(check.msgs[0].hy.t.includes('30,000')&&!check.msgs[0].hy.t.includes('12,000'));
 assert(!JSON.stringify(check).includes(lot));
 const none=await ask(q,i,{...E,loadNR:async()=>null});
 assert(none.msgs[0].hy.t.includes('확인하지 못'));
 const multi=await ask(q,i,{...E,landAddr:async()=>({ok:true,many:true,feat:{jimok:'답'},price:[[2026,45678]]})});
 assert(!multi.msgs[0].hy.t.includes('45,678'));
 // Exercise the production gateway and hybrid handler using only a fake transport.
 // The generated sentence can never write to the verified number block.
 const districtNote='도로에 접한 길이나 용도에 따라 같은 지역 안에서도 가격 차이가 날 수 있어요.';
 const unitNote='같은 건물 안에서도 호실마다 전용면적과 대지권이 달라 가격 차이가 날 수 있어요.';
 const packed={...i,turns:[{r:'u',t:'종전매입액 7억 희망가 8억 양도세'},{r:'b',t:'대화번호 112233',k:'card'}],
     hq:'보유액 16억',known:'내 메모',ctab:'이전 단지',users:['부담액 7억']};
 let partial=0, streamed=0;
 const call=async(note,e=E,info=packed)=>{
   const sent=[];
   const wire=L.create({on:true,provider:'server',dev:'offline',pub:true,limits:{msLive:200},post:async(o,h)=>{
     sent.push(o.start);
     if(h && typeof h.onDelta==='function'){
       streamed++;h.onLead(['검증 전 잘못된 제목']);h.onDelta('번지가 가려졌습니다. ');h.onDelta('가격 8억');h.onReset();
     }
     if(note===null)throw Error('offline');
     return {ok:true,step:'final',text:note};
   }});
   wire.state.srvLive=true;
   const r=await H.create({gw:wire,E:e}).handle(q,{goal:'hold',need:['danji']},info);
   for(const req of sent){
     assert.deepEqual(req.turns,[]);assert(!req.known&&!req.hq&&!req.ctab&&!req.cand);
     assert(!/가상군|예시면|예시리|종전매입액|희망가|양도세|112233|메모|단지|보유액|부담액|[0-9]/.test(req.text));
   }
   return {calls:sent.length,t:r.msgs[0].hy.t,ok:!!r.trace.parcelNote};
 };
 global.JDJ_ASTREAM_VIEW=()=>{partial++};
 const local=await call(null);
 const good=await call(districtNote);
 assert(good.ok && good.calls===1 && good.t.includes('대지 10건 · ㎡당 30,000원') && good.t.includes(districtNote));
 assert.equal(good.t.replace(districtNote+'\n',''),local.t);
 const unit=await call(unitNote,{...E,parcelRecord:async()=>({match:'unique',holds:['collective','area'],total:206.78,title_land:'420',lot_sum:'435',lot_evidence:{source:'토지대장',same_scope:true,complete:true,as_of:'2026-11',sum:435}})});
 assert(unit.ok && unit.t.includes('206.78㎡') && unit.t.includes('15㎡') && !unit.t.includes('30,000원'));
 for(const bad of [null,{source:'참고사이트'},{same_scope:false},{complete:false},{sum:436},{as_of:''}]){
   const lot_evidence=bad && {source:'토지대장',same_scope:true,complete:true,as_of:'2026-11',sum:435,...bad};
   const r=await call(unitNote,{...E,parcelRecord:async()=>({match:'unique',holds:['collective','area'],
     total:206.78,title_land:'420',lot_sum:'435',lot_evidence})});
   assert(r.t.includes('420㎡') && !r.t.includes('435㎡') && !r.t.includes('15㎡') && r.t.includes('토지대장 면적과 대조'));
 }
 for (const bad of ['도로에 따라 차이가 나지만 매도 희망가가 8억입니다.', '도로에 따라 가격은 삼억원 차이가 나요.',
   '도로에 따라 차이가 나지만 평당 삼천만 원이에요.', '번지가 가려져 도로에 따른 차이를 확인할 수 없어요.',
   '도로가 달라 양도세 차이가 나요.', '도로에 따라 삼 천 만 원 차이가 나요.', '이 건물은 도로에 접해 있어 가격 차이가 나요.', unitNote,
   '도로의 차이로 시세는 이십억입니다.', '도로에 따라 달라져요.\n지금 사세요.', '도로에 따라 달라요 <tag>']){
   const r=await call(bad);
   assert(!r.ok && r.t===local.t,bad);
 }
 assert.equal((await call(districtNote,E,{...packed,live:false})).calls,0);
 assert.equal((await call(districtNote,{...E,loadNR:async()=>({...doc,c:'99998'})})).calls,0);
 assert.equal((await call(districtNote,{...E,loadNR:async()=>({...doc,pfrom:'202613'})})).calls,0);
 assert.equal((await call(districtNote,{...E,loadNR:async()=>({...doc,e:{예시면:{pj:{대:[8,0,Infinity]}}}})})).calls,0);
 assert(streamed>0);assert.equal(partial,0);
 delete global.JDJ_ASTREAM_VIEW;
 console.log('PASS gateway mock: grounded blocks, isolated history, no partial display, invalid note fallback, no calls when off');
 console.log('PASS',n,'transitions + explicit tax, short followup, redaction, private lookup, no data, ambiguity');
})().catch(e=>{console.error(e);process.exitCode=1});
