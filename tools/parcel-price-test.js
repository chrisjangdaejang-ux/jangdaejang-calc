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
 console.log('PASS',n,'transitions + explicit tax, short followup, redaction, private lookup, no data, ambiguity');
})().catch(e=>{console.error(e);process.exitCode=1});
