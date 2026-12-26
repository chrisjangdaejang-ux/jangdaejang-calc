const W=require('path').join(__dirname,'..','..')+'/';
module.exports=async()=>{
 const T=require(W+'assets/assistant-tools.js'),ENV=require(W+'assets/stats-env.js'),RS=require(W+'assets/region-stats-core.js');
 const J=async u=>{for(let i=0;i<3;i++){try{const r=await fetch(u);return r.ok?r.json():null;}catch(e){}}return null;};
 RS.setFetch(async()=>J(ENV.DATA+'region/more.json'));
 const E=await ENV.make({json:J}).ready();
 const D=require(W+'assets/guide/scenarios.json');
 Object.assign(E,{L:require(W+'assets/loan-core.js'),T:require(W+'tax/tax-engine.js'),ADJ:require(W+'tax/adjusted-areas.js'),H:require(W+'assets/hug-core.js'),CY:require(W+'chungyak/cy-engine.js'),SC:D.sc,D,RC:require(W+'assets/rent-core.js'),KK:require(W+'assets/kk-core.js'),JS:require(W+'assets/jsafe-core.js'),RD:require(W+'assets/redev-core.js'),solveDirect:1});
 if(!E.M) E.M=require(W+'assets/mine-core.js'); if(!E.A) E.A=require(W+'assets/ask-core.js');
 const V=require(W+'assets/volume-core.js'); const base=V.DATA; V.setFetch(u=>J(u.startsWith('http')?u:'https://chrisjangdaejang-ux.github.io'+(u.startsWith('/')?'':'/jangdaejang-data/')+u)); if(V.setToday) V.setToday(E.today); E.VOL=V;
 return {T,E};
};
