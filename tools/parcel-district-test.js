// Run with public data/index.json and data/land/index.json paths. Synthetic lots.
const H=require('../assets/assistant-hybrid'),fs=require('fs'),ix=JSON.parse(fs.readFileSync(process.argv[2]));
const all=JSON.parse(fs.readFileSync(process.argv[3],'utf8'));let count=0,matched=0,wrong=0,miss=[];
(async()=>{for(const s of all.sido)for(const g of s.g){
 const loc=g.e.find(x=>/^[가-힣0-9]{2,12}[읍면동]$/.test(x));
 if(!loc){miss.push([g.c,'fixture']);continue}
 let seen='';
 const E={ix,loadNR:async(k,c)=>{if(c==='index')return all;seen=c;return null},parcelRecord:async()=>({match:'unique',holds:['collective','scope','area'],title_land:'222',lot_sum:230,total:400})};
 let r;count++;
 try{r=await H.create({gw:{},E}).handle([s.n,g.n,loc,[123,9].join('-')+'번지 시세 알려줘'].join(' '),null,{first:true,live:true,turns:[{r:'u',t:'토지 양도세'}]});}catch(e){}
 if(seen&&seen!==g.c)wrong++;
 if(seen===g.c && r?.msgs?.[0]?.hy?.t.includes('집합건물'))matched++;else miss.push([g.c,seen||'-']);
}if (count!==all.sido.flatMap(s=>s.g).length || miss.length || wrong)process.exitCode=1;console.log({count,matched,wrong,miss:miss.slice(0,14)});})()
