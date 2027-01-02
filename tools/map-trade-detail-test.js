const assert=require('node:assert/strict'), M=require('../assets/map-trade-detail.js');
const T=require('../assets/trade-list.js');
let n=0;const eq=(a,b)=>{assert.deepEqual(a,b);n++;};
(async()=>{
for(const [k,s,j] of [['a','apt','rent'],['o','offi','orent'],['v','villa','vrent'],['d','house','hrent']]){
 eq(M.kinds(k,'s'),[s]);eq(M.kinds(k,'j'),[j]);eq(M.kinds(k,'w'),[j]);
}
for(const k of ['bld','comm','bldg','indu','land','presale']){eq(M.kinds(k,'j'),[]);eq(M.kinds(k,'w'),[]);}
eq(M.kinds('bld','s'),['comm','bldg','indu']);
eq(M.kinds('all','s'),['apt','offi','villa','house','comm','bldg','indu','land','presale']);eq(M.kinds('all','w'),['rent','orent','vrent','hrent']);
const base={g:'11680',dong:'가상동',kind:'v',deal:'s'};
const sale=[{dong:'가상동',jibun:'10-1',name:'가상빌라',date:'20261101',amt:10000},
 {dong:'가상동',jibun:'10-2',name:'가상빌라',date:'20261102',amt:20000},
 {dong:'다른동',jibun:'10-1',name:'가상빌라',date:'20261103',amt:30000},
 {dong:'가상동',jibun:'1*',name:'',date:'20261104',amt:40000}];
eq(M.select(sale,{...base,jibun:'10-1'}).map(r=>r.amt),[10000]);
eq(M.select(sale,base).map(r=>r.amt),[40000,20000,10000]);
eq(M.select(sale,{...base,jibun:'1*'}),[]);
eq(M.select(sale,{...base,name:'가상'}),[]);
eq(M.select(sale,{...base,from:'20261102',to:'20261103'}).map(r=>r.amt),[20000]);
let rent=[{dong:'가상동',date:'20261102',dep:5000,mon:0},{dong:'가상동',date:'20261103',dep:1000,mon:50},{dong:'가상동',date:'20261104',dep:1000,mon:null}];
eq(M.select(rent,{...base,deal:'j'}).length,1);eq(M.select(rent,{...base,deal:'w'}).length,1);
let out=await M.load({...base,kind:'land',deal:'j'},{T,getJ:()=>{throw Error('must not read');}});eq(out.status,'unsupported');
out=await M.load({...base,kind:'land'},{T,getJ:()=>null});eq(out.status,'unavailable');
out=await M.load({...base,jibun:'1*'},{T,getJ:()=>null});eq(out.status,'address-unverified');
const fixture={ta:{'가상동|10-1|가상빌라':[['20261101',51,3,12345,1]]}};
out=await M.load({...base,jibun:'10-1'},{T,getJ:p=>p==='villa/h/11680'?fixture:p==='villa/11680'?{b:[]}:null});
eq(out.status,'partial');eq(out.groups[0].count,1);assert.ok(out.groups[0].rows[0].some(v=>String(v).includes('1억')));n++;
const many=Array.from({length:36},(_,i)=>({dong:'가상동',date:'20261101',amt:i+1}));
eq(M.select(many,base).length,36);
const fake={...T,loadTx:async(k)=>{let x=k==='land'?sale.slice():[];x.tx={older:0,years:['2026'],fail:[],idx:{from:'20260101',to:'20261130'},first:'20260101',last:'20261130'};return x;}};
out=await M.load({...base,kind:'land',jibun:'10-1'},{T:fake,getJ:()=>null});eq(out.status,'available');eq(out.groups[0].count,1);
console.log('map-trade-detail '+n+'/'+n+' passed');
})().catch(e=>{console.error(e);process.exit(1);});
