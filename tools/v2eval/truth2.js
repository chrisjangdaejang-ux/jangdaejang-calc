const fs=require('fs');
(async()=>{const {T,E}=await require('./env.js')(); const C=JSON.parse(fs.readFileSync(process.env.CASES||'cases.json'));
 const out={}; let ok=0,no=0;
 for(const c of C){ out[c.id]=[]; for(const t of c.truth){ if(!t){out[c.id].push(null);continue;}
   let r; try{r=await T.run(t,E);}catch(e){r={ok:false,why:'ERR '+e.message}}
   out[c.id].push({call:t,ok:!!r.ok,why:r.why||'',json:JSON.stringify(r).slice(0,20000)}); r.ok?ok++:no++; } }
 fs.writeFileSync((process.env.TRUTH||'truth.json'),JSON.stringify(out)); console.log('truth ok',ok,'fail',no);
 for(const [k,v] of Object.entries(out)) for(const x of v) if(x&&!x.ok) console.log(' 정답 없음',k,JSON.stringify(x.call).slice(0,120),x.why);
})();
