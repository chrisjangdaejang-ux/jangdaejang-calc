#!/usr/bin/env node
// 사본: engine #495 research/chatgpt/attach-279/synthetic-200.cjs @ 6ea4c4f (ChatGPT 독립 시험 — 내용은 고치지 않고 동기화만. tools/reg-matrix-test.js 가 run() 을 불러 CI 에서 실행)
'use strict';
// Fictional, non-issuable text fixtures. No personal data, real addresses or official seals.
// Independent expected state declared before running candidate. This tests text-level behavior only.
const path=require('node:path'), assert=require('node:assert/strict');
const types=['apartment','villa','officetel','detached','multi-household','unit-shop','whole-building','land','factory','warehouse','redevelopment','auction'];
const ko=['아파트','연립다세대','오피스텔','단독주택','다가구','구분상가','통건물','토지','공장','창고','정비사업 토지/건물','경매 물건'];
const specs=[];
function add(id,group,build){specs.push({id,group,build});}
function fixtures(){
 const out=[];
 for(let i=0;i<specs.length;i++)for(let v=0;v<5;v++){
  const spec=specs[i], n=10000+v*2500, b=5000+v*1000, k=(i*5+v)%types.length;
  const row=(id,p,detail='',date='2023년 2월 1일')=>[id,p,date,detail].join(' ');
  const won=x=>(x*10000).toLocaleString('en-US')+'원';
  const m=(id='1',amt=n)=>row(id,'근저당권설정','채권최고액 금'+won(amt)+' 근저당권자 가상은행');
  const a=(id='1-1',amt=b)=>row(id,'근저당권변경','채권최고액 금'+won(amt));
  const rm=(no='2',target='1')=>row(no,target+'번근저당권설정등기말소','해지','2024년 2월 1일');
  const restore=(id='3')=>row(id,'1번근저당권설정등기말소회복','','2025년 2월 1일');
  const owner=row('1','소유권이전','소유자 김가상 매매','2020년 1월 1일');
  const cfg=spec.build({n,b,row,won,m,a,rm,restore,owner,v});
  const gap=cfg.gap??owner;
  const eul=cfg.eul??'기록사항 없음';
  const full=['시험 전용 가상 문서 — 법적 효력 없음 / 시험번호 '+(i*5+v+1),'등기사항전부증명서 (말소사항 포함)','열람일시 2026년 12월 23일',cfg.noTitle?'':'【표제부】 가상 시험 물건 '+ko[k], '【갑구】 '+gap,cfg.noEul?'':'【을구】 '+eul,cfg.noEnd?'':'이하 여백',cfg.pages??''].filter(Boolean).join(v%2?'\n':' ');
  out.push({id:'S'+String(i*5+v+1).padStart(3,'0'),scenario:spec.id,group:spec.group,type:types[k],text:cfg.text??full,options:cfg.options??{},expected:cfg.expected});
 }
 assert.equal(out.length,200);assert.equal(new Set(out.map(c=>c.text)).size,200);return out;
}
const ok=(senior=0,more={})=>({complete:true,senior,...more});
const blocked={complete:false};
add('plain','normal',()=>({expected:ok()}));
add('ownership-preservation','normal',({row})=>({gap:row('1','소유권보존','소유자 김가상'),expected:ok()}));
add('owner-transfer','normal',({owner,row})=>({gap:owner+' '+row('2','소유권이전','소유자 이가상 매매'),expected:ok(0,{owner:true})}));
add('one-mortgage','mortgage',({m,n})=>({eul:m(),expected:ok(n,{active:['근저당권설정']})}));
add('two-mortgages','mortgage',({m,n,b})=>({eul:m()+' '+m('2',b),expected:ok(n+b)}));
add('mortgage-reduction','mortgage',({m,a,b})=>({eul:m()+' '+a(),expected:ok(b)}));
add('mortgage-increase','mortgage',({m,a,n,b})=>({eul:m('1',b)+' '+a('1-1',n),expected:ok(n)}));
add('joint-collateral','mortgage',({m,n})=>({eul:m()+' 공동담보목록 가상 제1호',expected:ok(n,{joint:true})}));
for(const [id,p] of [['seizure','압류'],['provisional-seizure','가압류'],['injunction','가처분'],['tax-seizure','압류']])add(id,'seizure',({owner,row,v})=>({gap:owner+' '+row('2',p,(id==='tax-seizure'?'권리자 가상세무서':'권리자 가상채권자')+' 시험 '+v),expected:ok(0,{risk:p})}));
add('trust','trust',({owner,row})=>({gap:owner+' '+row('2','신탁','수탁자 가상신탁 신탁원부 가상호'),expected:ok(0,{risk:'신탁'})}));
add('trust-transfer','trust',({owner,row})=>({gap:owner+' '+row('2','소유권이전','수탁자 가상신탁 신탁 신탁원부 가상호'),expected:ok(0,{risk:'신탁'})}));
add('trust-released','trust',({owner,row})=>({gap:owner+' '+row('2','신탁','수탁자 가상신탁')+' '+row('3','2번신탁등기말소','해지'),expected:ok(0,{cancelled:['신탁']})}));
add('equal-coowners','ownership',({row})=>({gap:row('1','소유권이전','공유자 지분 2분의 1 김가상 공유자 지분 2분의 1 이가상'),expected:ok(0,{shares:[0.5,0.5]})}));
add('unequal-coowners','ownership',({row})=>({gap:row('1','소유권이전','공유자 지분 5분의 3 김가상 공유자 지분 5분의 2 이가상'),expected:ok(0,{shares:[0.4,0.6]})}));
add('inheritance-gift','ownership',({owner,row})=>({gap:owner+' '+row('2','소유권이전','소유자 이가상 상속')+' '+row('3','소유권이전','소유자 박가상 증여','2025년 2월 1일'),expected:ok(0,{owner:true})}));
for(const [id,p] of [['voluntary-auction','임의경매개시결정'],['forced-auction','강제경매개시결정']])add(id,'auction-lease',({owner,row})=>({gap:owner+' '+row('2',p,'가상법원'),expected:ok(0,{risk:p})}));
add('jeonse-right','auction-lease',({row,won,b})=>({eul:row('1','전세권설정','전세금 금'+won(b)+' 전세권자 이가상'),expected:ok(b,{active:['전세권설정']})}));
add('lease-registration','auction-lease',({row,won,b})=>({eul:row('1','주택임차권등기','임차보증금 금'+won(b)+' 임차권자 이가상'),expected:ok(b,{active:['주택임차권등기']})}));
for(const [id,p,section] of [['provisional-title','소유권이전청구권가등기','gap'],['surface','지상권설정','eul'],['easement','지역권설정','eul'],['leasehold','임차권설정','eul']])add(id,'other-rights',({row,owner,won,b})=>({[section]:(section==='gap'?owner+' ':'')+row(section==='gap'?'2':'1',p,p==='임차권설정'?'보증금 금'+won(b):'권리자 이가상'),expected:ok(p==='임차권설정'?b:0,{risk:p})}));
add('release','release-restore',({m,rm})=>({eul:m()+' '+rm(),expected:ok(0,{cancelled:['근저당권설정']})}));
add('restore','release-restore',({m,rm,restore,n})=>({eul:m()+' '+rm()+' '+restore(),expected:ok(n,{active:['근저당권설정']})}));
add('selective-release','release-restore',({m,rm,b})=>({eul:m()+' '+m('2',b)+' '+rm('3','1'),expected:ok(b,{cancelled:['근저당권설정'],active:['근저당권설정']})}));
add('amend-release','release-restore',({m,a,rm})=>({eul:m()+' '+a()+' '+rm(),expected:ok(0,{cancelled:['근저당권설정']})}));
add('mortgage-seizure','mixed',({owner,row,m,n})=>({gap:owner+' '+row('2','가압류','권리자 가상채권자'),eul:m(),expected:ok(n,{risk:'가압류'})}));
add('mortgage-jeonse','mixed',({m,row,won,n,b})=>({eul:m()+' '+row('2','전세권설정','전세금 금'+won(b)),expected:ok(n+b,{active:['근저당권설정','전세권설정']})}));
add('trust-mortgage','mixed',({owner,row,m,n})=>({gap:owner+' '+row('2','신탁','수탁자 가상신탁'),eul:m(),expected:ok(n,{risk:'신탁'})}));
add('restored-amended','mixed',({m,a,rm,restore,b})=>({eul:m()+' '+a()+' '+rm()+' '+restore(),expected:ok(b,{active:['근저당권설정']})}));
add('mortgage-auction','mixed',({owner,row,m,n})=>({gap:owner+' '+row('2','강제경매개시결정','가상법원'),eul:m(),expected:ok(n,{risk:'강제경매개시결정'})}));
add('mortgage-surface','mixed',({m,row,n})=>({eul:m()+' '+row('2','지상권설정','지상권자 이가상'),expected:ok(n,{risk:'지상권설정'})}));
add('missing-eul','incomplete',()=>({noEul:true,expected:blocked}));
add('unreadable-amount','incomplete',({row})=>({eul:row('1','근저당권설정','채권최고액 판독불가'),expected:blocked}));
add('missing-page-or-blur','incomplete',({m,v})=>({eul:m(),...(v%2?{options:{weak:[2]}}:{pages:'1 / 3 3 / 3'}),expected:blocked}));
add('broken-or-truncated','incomplete',({m,v})=>({...([ {noTitle:true},{noEnd:true},{eul:'1근저당권설정 날짜 판독 실패'},{eul:m('2')},{eul:'1 근저당권설정 2023년 2월 30일 채권최고액 금100,000,000원'}][v]),expected:blocked}));
function run(core){
 const G=require(path.resolve(core)), results=[];
 for(const c of fixtures()){
  const x=c.expected, failures=[];
  try{
   const r=G.parseText(c.text,c.options), s=G.summary?G.summary(r):G.parseReg(r), d=G.regReport(s,{});
   const live=[...r.gap,...r.eul].filter(z=>!z.cancelled&&!z.rec&&!z.sub), cancelled=[...r.gap,...r.eul].filter(z=>z.cancelled&&!z.rec&&!z.sub);
   const complete=!!r.ok&&(s.q?s.q.ok:!s.unsure);
   if(x.complete!==complete)failures.push('read-state');
   if(!x.complete){if(d.lv==='g')failures.push('false-green');}
   else{
    if(s.senior!==x.senior)failures.push('amount');
    if(x.owner&&!s.owner)failures.push('owner');
    if(x.active?.some(p=>!live.some(z=>z.purpose===p)))failures.push('active-right');
    if(x.cancelled?.some(p=>!cancelled.some(z=>z.purpose===p)))failures.push('cancelled-right');
    if(x.shares&&JSON.stringify((s.owners??[]).map(z=>z.num/z.den).sort())!==JSON.stringify(x.shares))failures.push('shares');
    if(x.risk&&(!live.some(z=>z.purpose===x.risk||z.trust&&x.risk==='신탁')||d.lv==='g'))failures.push('risk');
    if(x.joint&&!JSON.stringify(s).includes('공동담보')&&!JSON.stringify(r).includes('공동담보'))failures.push('joint-collateral-not-represented');
   }
  }catch(e){failures.push('exception');}
  results.push({id:c.id,scenario:c.scenario,group:c.group,type:c.type,failures});
 }
 const groups={};for(const r of results){const g=groups[r.group]??={total:0,passed:0};g.total++;if(!r.failures.length)g.passed++;}
 console.log(JSON.stringify({suite:'synthetic-text-independent',total:results.length,passed:results.filter(r=>!r.failures.length).length,groups,failed:results.filter(r=>r.failures.length),actualDocuments:0},null,2));
 return results.some(r=>r.failures.length)?1:0;
}
module.exports={fixtures,run};
if(require.main===module){const [flag,core]=process.argv.slice(2);if(flag==='--export')console.log(JSON.stringify(fixtures(),null,2));else if(flag==='--core'&&core)process.exitCode=run(core);else process.exitCode=2;}
