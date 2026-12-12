/* P0 #239 — check real common functions with synthetic trades; no API spend. */
const assert=require('assert'), fs=require('fs'), path=require('path');
const root=path.join(__dirname,'..'), R=p=>fs.readFileSync(path.join(root,p),'utf8'), w={};
for(const p of ['assets/asst-kind.js','assets/asst-market.js','assets/asst-rule-tools.js']) new Function('window','module','require',R(p))(w,undefined,undefined);
const K=w.JDJ_AKIND,M=w.JDJ_AMKT,B=JSON.parse(R('assets/bjd.json')), day='2026-12-12';
const codes=Object.keys(B.g).filter(g=>g.startsWith('11'));
const row=(d,dong,price,area=100,flag=0)=>[d,dong,'1**','업무시설','상업',150,area,0,price,flag,2000];
const docs=Object.fromEntries(codes.map(g=>[g,{to:'202612',tr:{g:[]},sum:{}}]));
docs['11680']={to:'202612',tr:{g:[row(20261201,'청담동',300000)]},sum:{g:{hi1:row(20260102,'청담동',900000),hip:row(20260102,'청담동',900000,50),n1:2,nd1:0}}};
docs['11110']={to:'202612',tr:{g:[row(20261202,'신문로1가',400000)]},sum:{g:{hi1:row(20261202,'신문로1가',400000),hip:row(20261202,'신문로1가',400000),n1:1,nd1:0}}};
const E={bjd:async()=>B,regionFind:M.regionFind,commDoc:async g=>docs[g]};
(async()=>{
  const r=await K.rankAnswer('서울에서 제일 비싼 건물은?',E,day);
  assert(r.card.head.includes('90억')&&r.card.ex.includes('25/25')); // summary maximum not in the 300 recent rows
  assert(!K.rankQ('서울에서 제일 비싼 아파트는?'));
  assert(K.rankQ('서울에서 제일 비싼 상가는?'));
  assert(K.rankQ('서울에서 가장 비싼 토지는?'));
  assert.equal((await K.rankAnswer('서울에서 제일 비싼 오피스텔은?',E,day)).kind,'rank_unavailable');
  assert.equal((await K.rankAnswer('서울에서 평당 제일 비싼 상가 건물은?',E,day)).kind,'rank_unavailable');
  assert((await K.rankAnswer('서울에서 평당 제일 비싼 건물은?',E,day)).card.head.includes('최고가'));
  assert((await K.rankAnswer('서울에서 제일 비싼 건물은?',{...E,commDoc:async g=>g==='11110'?null:docs[g]},day)).card.ex.includes('지역 전체 순위가 아닐 수'));
  assert.equal((await K.rankAnswer('서울에서 제일 비싼 건물 호가는?',E,day)).kind,'rank_unavailable');
  const ai=await w.JDJ_RTOOLS.make({mkt:E,today:day,mods:{AMKT:M,AKIND:K}}).run('market','서울에서 제일 비싼 건물은?');
  assert.equal(ai.value.head,r.card.head);
  const guide=R('assets/guide.js');
  assert(guide.includes("if (rankRequest) { ST = null; HQS = null; MPEND = KPEND = TPEND = null;"));
  assert(guide.includes('if (rankRequest || !open1 || preM || !c) return false;'));
  assert(guide.includes('if (rankRequest && await answerKindRank()) return;'));
  console.log('P0 commercial rank: 10 function assertions + 3 integration source guards passed (synthetic; not production).');
})().catch(e=>{console.error(e);process.exitCode=1;});
