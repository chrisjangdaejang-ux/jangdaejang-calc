// Run without network. This calls the actual conversation and trade table code.
const H=require('../assets/assistant-hybrid'),A=require('../assets/asst-data-tools'),T=require('../assets/trade-list');
const assert=require('node:assert/strict');
const ix={sgg:{'99999':{sido:'가상도',name:'가상군'}}},Q='가상군 예시면 예시리 '+[521,9].join('-')+'번지 시세 알려줘';
const gw={chat(){throw Error('unexpected chat')},plan(){throw Error('unexpected plan')}};
const tx=(d,sub='대')=>({date:'20261130',dong:d,area:80,amt:8000,land:70,sub});
const E={ix,loadAux:async()=>null,loadNR:async(f,c)=>c==='index'?{sido:[{g:[{n:'가상군',c:'99999',e:['예시면']}]}]}:{c:'99999',e:{예시면:{pj:{대:[3,50,100]}}}}};
const run=(reg,ix0=ix)=>H.create({gw,E:{...E,ix:ix0,parcelRecord:async()=>reg}}).handle(Q,null,{first:true,live:true,turns:[{t:'땅 양도세',r:'u'}]});
(async()=>{
 for(const k of ['land','bldg','comm','indu','house','hrent','villa','apt'])assert(A.AUX_RE.test('tx/'+k+'/99999'));
 for (const p of ['tx/land/00000/2026','tx/land/../private','tx/secret/99999','tx/land/9999','tx/land/00000?x'])assert(!A.AUX_RE.test(p));
 const orig=T.loadTx;
 try{
  for (const [kind,code] of [['land','land'],['factory','indu'],['building','bldg']]){
   for (const tool of ['trade_volume','nonres_rank']){
    const ask=dong=>H._autoTrades([{tool,args:{kind,code:'99999',dong},r:{ok:true}}],E);
    T.loadTx=async(k)=>{assert.equal(k,code);return [tx('예시면 예시리'),tx('이웃면 예시리')]};
    for (const d of ['예시면 예시리','예시면예시리']){
      const g=await ask(d); assert.equal(g[1].rows.length,1);assert(!JSON.stringify(g).includes('이웃면'));
    }
    for (const d of ['예시리','다른면 다른리','무효 입력'])assert.equal(await ask(d),null);
    T.loadTx=async()=>Object.assign([tx('예시면 예시리')],{tx:{fail:['2025']}});
    assert.equal(await ask('예시면 예시리'),null);
   }
  }
 }finally{T.loadTx=orig;}
 const snap={match:'unique',holds:['area','collective','scope'],total:455.33};
 for(const data of [ix,{sgg:{}}]){
   const r=await run(snap,data);
   const s=r.msgs[0].hy.t;
   assert(s.includes('집합건물')&&s.includes('대지면적')&&s.includes('부속 필지')&&s.includes('455.33'));
   assert(!/양도세|만원|가려/.test(s));
 }
 const r=await run({match:'ambiguous',holds:[]});assert(r.msgs[0].hy.t.includes('후보'));
 console.log('PASS parcel coverage, 8 allowlisted routes, 6 kind/tool pairs, scoped village, no partial data totals, mixed title');
})().catch(e=>{console.error(e);process.exitCode=1});
