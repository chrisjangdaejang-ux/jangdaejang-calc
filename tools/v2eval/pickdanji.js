const codes=process.argv[2].split(',');
(async()=>{const J=async u=>{const r=await fetch(u);return r.ok?r.json():null;}; const out={};
for(const c of codes){const j=await J('https://chrisjangdaejang-ux.github.io/jangdaejang-data/data/price/'+c+'.json'); const U=(j&&j.units)||[];
 const c84=U.filter(u=>/84|85/.test(String(u[3]))&&+u[5]>0).sort((a,b)=>(+b[5])-(+a[5]));
 const u=c84[0]||U.sort((a,b)=>(+b[5])-(+a[5]))[0]; if(u) out[c]={code:String(u[0]),dong:u[1],apt:u[2],band:u[3],area:u[4],jibun:String(u[8]||''),n:u[5]};}
console.log(JSON.stringify(out,null,0));})();
