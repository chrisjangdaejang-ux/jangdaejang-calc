const fs=require('fs');(async()=>{const {T,E}=await require('./env.js')(); const D=JSON.parse(fs.readFileSync('danji.json')); const out={};
for(const [c,d] of Object.entries(D)){ const r=await T.run({tool:'recent_trades',args:{danji:{code:d.code,dong:d.dong,apt:d.apt,jibun:d.jibun},area:Math.round(d.area)}},E).catch(e=>({ok:false}));
 out[c]={ok:r.ok, med:r.ok&&r.value.recent3d?r.value.recent3d.med:(r.ok?r.value.price:null), head:r.ok?r.value.head:''}; }
fs.writeFileSync('dmed.json',JSON.stringify(out,null,0)); for(const [c,v] of Object.entries(out)) console.log(c,v.ok,v.med,(v.head||'').slice(0,80));})();
