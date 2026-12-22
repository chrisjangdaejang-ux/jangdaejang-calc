/* #367 / #421: nationwide deterministic context/amount regression.
   Each case is a synthetic two/three-turn dialog. No real AI, external API, or website.
   Checks: type scope, region code, transaction intent, distinct amounts, loan guard.
   Run node tools/national-root-367-test.js (exit 1 on any failure).
   Baseline 10,752 / 12,288; candidate #421 11,007 / 12,288; both local proposed fixes 12,288 / 12,288.
   Not a measure of answer quality or live-site release readiness. */
'use strict';
const G=require('../assets/guide-core.js'), D=require('../assets/asst-deal-scope.js');
const bjd=require('../assets/bjd.json');
// Repository's own administrative-region dictionary; synthetic user phrasing only; no network/AI calls.
const sgg=Object.entries(bjd.g).map(([code,name])=>({code,name,sido:bjd.sd[code.slice(0,2)][0],short:bjd.sd[code.slice(0,2)][1]}));
const sido=Object.values(bjd.sd).map(([name,short])=>({name,short}));
const ex={sgg,sido};
const read=(u)=>D.read(u,{G,ex});
const types=[['아파트','house'],['빌라','house'],['오피스텔','offi'],['단독주택','house'],['다가구주택','house'],['원룸','house'],['상가','shop'],['통건물','building'],['토지','land'],['분양권','house'],['입주권','house'],['공장','shop'],['창고','shop']];
const leaseTypes=types.filter(([t])=>['아파트','빌라','오피스텔','단독주택','다가구주택','원룸'].includes(t));
const monthTypes=leaseTypes.concat(types.filter(([t])=>['상가','통건물','공장','창고'].includes(t)));
const tally={}, failed=[], example={};
function check(id,data,checks){
 let x=tally[id]??={total:0,pass:0,fail:0,cases:{},byType:{},byRegion:{}};
 x.total++;let bad=Object.keys(checks).filter(k=>!checks[k]);x.pass+=!bad.length;x.fail+=!!bad.length;
 for (const [obj,key] of [[x.byType,data.type],[x.byRegion,data.code.slice(0,2)]]){const z=obj[key]??={total:0,fail:0};z.total++;z.fail+=!!bad.length;}
 for(const k of bad){x.cases[k]=(x.cases[k]||0)+1;if(!example[id+' '+k])example[id+' '+k]={...data,bad};}
 if(bad.length)failed.push({group:id,...data,bad});
}
function view(s){return {kind:s.kind,deal:s.deal,lease:s.lease,region:s.region?.code??s.region?.name,amounts:Object.fromEntries(Object.entries(s.amounts).map(([k,v])=>[k,v.v])),scope:D.blockOf(s),unclear:s.unclear};}
for(const region of sgg){
 const {code,name,sido}=region; const nameFull=name===sido?sido:sido+' '+name;
 for (const [type,kind] of types){
   const a=[nameFull+' '+type+' 매매가 3억 원, 예산 2억 원으로 매수하려고요.','아 예산은 2억 5,000만 원으로 바꿀게요.','그럼 얼마나 더 필요해요?'];
   const st=read(a), v=view(st);
   check('sale-correction',{code,type,a,v},{region:v.region===code,kind:v.kind===kind,deal:v.deal==='buy',price:v.amounts.price===30000,budget:v.amounts.budget===25000,guard:D.blockOf(st)===(kind==='house'?'':'nonhouse')});
   const h=[nameFull+' '+type+' 매매가 삼억 원, 예산 이억 원으로 매수하려고요.','아 예산은 이억 오천만 원으로 바꿀게요.','그럼 얼마나 더 필요해요?'];
   const ss=read(h), vv=view(ss);
   check('sale-korean-numbers',{code,type,a:h,v:vv},{region:vv.region===code,kind:vv.kind===kind,deal:vv.deal==='buy',price:vv.amounts.price===30000,budget:vv.amounts.budget===25000,guard:D.blockOf(ss)===(kind==='house'?'':'nonhouse')});
 }
 for(const [type,kind] of leaseTypes){
   // Same input style as actual MX022, expanded to every district and housing type
   const a=[nameFull+' '+type+' 3억짜리 전세 대출 가능할까요?','그럼 한도는 얼마예요?'];
   const st=read(a),v=view(st);
   check('jeonse-amount-role',{code,type,a,v},{region:v.region===code,kind:v.kind===kind,deal:v.deal==='lease',lease:v.lease==='jeonse',deposit:v.amounts.deposit===30000,notPrice:v.amounts.price==null,guard:D.blockOf(st)==='lease'});
   const b=[nameFull+' '+type+' 전세 보증금 3억 원으로 들어가려고요.','보증금은 2억 원으로 고칠게요.','그럼 한도는 얼마예요?'];
   const ss=read(b),vv=view(ss);
   check('jeonse-correction',{code,type,a:b,v:vv},{region:vv.region===code,kind:vv.kind===kind,deal:vv.deal==='lease',lease:vv.lease==='jeonse',deposit:vv.amounts.deposit===20000,notPrice:vv.amounts.price==null,guard:D.blockOf(ss)==='lease'});
 }
 for(const [type,kind] of monthTypes){
   const a=[nameFull+' '+type+' 월세 보증금 이천만 원, 월 팔십만 원에 임차하려고요.','아 보증금은 오백만 원으로 정정할게요.','그럼 한도는 얼마예요?'];
   const st=read(a),v=view(st);
   check('wolse-korean-correction',{code,type,a,v},{region:v.region===code,kind:v.kind===kind,deal:v.deal==='lease',lease:v.lease==='wolse',deposit:v.amounts.deposit===500,rent:v.amounts.rent===80,notPrice:v.amounts.price==null,guard:D.blockOf(st)==='lease'});
 }
}
const totals=Object.values(tally).reduce((a,b)=>({total:a.total+b.total,pass:a.pass+b.pass,fail:a.fail+b.fail}),{total:0,pass:0,fail:0});
if (process.argv.includes('--json')) console.log(JSON.stringify({totals,tally,example,failed}));
else console.log(JSON.stringify({districts:sgg.length,provinceCodes:Object.keys(bjd.sd).length,types:types.length,totals,groups:Object.fromEntries(Object.entries(tally).map(([k,v])=>[k,{total:v.total,pass:v.pass,fail:v.fail,cases:v.cases}])),example},null,2));

/* Positive/negative controls: preserve genuine sale intent and distinct explicit roles.
   Test raw rentIntent too, because other callers do not use the DS pre-normalizer. */
const amountControls=[
 ['9억짜리 아파트 전세 끼고 사면 대출 얼마?',90000,null,'buy'],
 ['아파트 매매가 9억 원 전세 끼고 사면 대출?',90000,null,'buy'],
 ['아파트 9억짜리 전세 안고 매수할래요',90000,null,'buy'],
 ['전세 보증금 9억짜리 아파트 대출?',null,90000,'lease'],
 ['현금 3억짜리 이야기고 전세 대출?',null,null,'lease'],
 ['오피스텔 3억짜리 전세 대출?',null,30000,'lease'],
 ['아파트 3억짜리 전세 끼고 매수할래요',30000,null,'buy'],
 ['아파트 3억짜리 반전세 대출?',null,30000,'lease']
].map(([q,p,d,k])=>{const z=read([q]);const actual=[z.amounts.price?.v??null,z.amounts.deposit?.v??null,z.deal];const expected=[p,d,k];return {q,actual,expected,ok:JSON.stringify(actual)===JSON.stringify(expected)};});
const intentControls=[
 ['팔달구 아파트 3억짜리 전세 대출 가능할까요?','lease'],
 ['서울 빌라 월세 팔십만 원에 들어가려는데 대출 가능할까요?','lease'],
 ['전세 끼고 아파트 매수하려는데?','buy'],
 ['전세 살다가 집 팔려고 하는데?','buy'],
 ['전세 준 집을 팔면?','buy'],
 ['전세 준 집 팔 때는?','buy'],
 ['전세 끼고 팔 집 알아봐','buy'],
 ['전세금 돌려받고 새 집 사려는데','buy'],
 ['전세 보증금 안전해?','other'],
 ['전세 만기 갱신하면?','other']
].map(([q,expected])=>{const actual=G.rentIntent(q);return {q,actual,expected,ok:actual===expected};});
const controls=amountControls.concat(intentControls);
console.log('normal/boundary controls '+controls.filter(x=>x.ok).length+'/'+controls.length);
for(const c of controls.filter(x=>!x.ok)) console.log('control failure '+JSON.stringify(c));
process.exitCode=(totals.fail||controls.some(x=>!x.ok))?1:0;

