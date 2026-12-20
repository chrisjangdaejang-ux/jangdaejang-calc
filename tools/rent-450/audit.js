/* #450. node tools/rent-450/audit.js /path/to/jangdaejang-data/data [apt|other|all]
   로컬 자료를 읽고 공개 가능한 집계만 출력한다. 사용자 질문 인식·AI 문장·실매물 검증과 별도.
   기준 자료 2026-12-20 f18f035c. 단지별 목록의 처음 5곳과 조건 충족 단지 총수 대조. */
'use strict';
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const tools=require('../../assets/assistant-tools.js'), M=require('../../assets/mine-core.js');
const root=process.argv[2], mode=process.argv[3]||'apt';
assert(root && ['apt','other','all'].includes(mode),'data folder required');
const cache=new Map();
function read(name) {
  if (!cache.has(name)) cache.set(name,JSON.parse(fs.readFileSync(path.join(root,name+'.json'),'utf8')));
  return cache.get(name);
}
const ix=read('index'), ri=read('rent/index'), all=Object.keys(ri.sgg);
const extra={'28720':{sido:'인천광역시',name:'옹진군'},'47760':{sido:'경상북도',name:'영양군'}};
const district=g=>ix.sgg[g]||extra[g];
const groups=ix.sido.flatMap(s=>{
  const codes=all.filter(g=>district(g).sido===s.name);
  if(s.short!=='전남광주')return [{region:s.short,codes}];
  const urban=g=>['동구','서구','남구','북구','광산구'].includes(district(g).name);
  return [{region:'광주',codes:codes.filter(urban)},{region:'전남',codes:codes.filter(g=>!urban(g))}];
});
assert.equal(new Set(groups.flatMap(s=>s.codes)).size,all.length);
assert.equal(groups.length,17);
const kinds={apt:['rent','a'],offi:['rent/o','o'],villa:['rent/v','v'],house:['rent/d','d']};
const tests=groups.map(s=>({...s,level:'권역'})).concat(all.map(g=>({region:district(g).sido+' '+district(g).name,codes:[g],level:'기초'})));
function available(g,k) { return ri.sgg[g]?.k?.[k]>0; }
const med=sorted=>Math.round((sorted[(sorted.length-1)>>1]+sorted[sorted.length>>1])/2);
function independent(codes,max) {
  const matches=new Map(), buildings=new Set();
  const date=new Date(Date.UTC(Number(ri.to.slice(0,4)),Number(ri.to.slice(4))-6,1));
  const start=+date.toISOString().slice(0,10).replaceAll('-','');
  for(const g of codes) {
    if(!available(g,'a'))continue;
    const rows=read('rent/'+g);
    assert.equal(rows.v,ri.v);
    for(const u of rows.units) {
      const contracts=(u[10]||[]).filter(c=>c[0]>=start && c[0]<=ri.last && c[4]===0 && c[5]===0 && Number.isFinite(c[3]) && c[3]>0);
      if(contracts.length<2)continue;
      const p=contracts.map(c=>c[3]).sort((a,b)=>a-b);
      if(med(p)>max)continue;
      const key=[g,u[0],u[3]||'',u[1]].join('|');
      const shown=[district(g).name,u[0],u[1],u[2],u[4]].join('|');
      if(!matches.has(shown)) matches.set(shown,[]);
      const within=p.filter(v=>v<=max).length;
      const flag=/임대|행복주택|장기전세/.test(String(u[1]).replace(/\s/g,'')) || within<2;
      const areas=contracts.map(t=>t[1]);
      const lo=Math.min(...areas), hi=Math.max(...areas);
      const areaLabel=areas.every(v=>Number.isFinite(v)&&v>0) ? (lo===hi ? lo : lo+'~'+hi)+'㎡' : '확인 필요';
      matches.get(shown).push({key,areaLabel,price:med(p),lo:p[0],hi:p.at(-1),n:p.length,within,flag,at:Math.max(...contracts.map(c=>+c[0]))});
      if(!flag) buildings.add(key);
    }
  }
  return {matches,total:buildings.size};
}
const rentKeys = new Map();
function checkApt(a,codes,max,errors) {
  const o=independent(codes,max), items=a.value?.items||[];
  if ((a.value?.total||0)!==o.total || items.length!==Math.min(o.total,5)) errors.add('count');
  if (!o.total && !['nomatch','nodata'].includes(a.why)) errors.add('empty');
  for(const r of items) {
    const set=o.matches.get([r.gu,r.dong,r.apt,r.band,r.area].join('|'))||[];
    const correct=set.filter(m=>m.price===r.price && m.n===r.trades6 && m.within===r.qualifyingTrades && m.lo===r.lo && m.hi===r.hi && m.at===+r.at);
    if(!correct.length)errors.add('evidence');
    const i=items.indexOf(r);
    if(!correct.some(m=>m.areaLabel===r.contractArea && a.tbl.rows[i][1]===m.areaLabel &&
      a.value.rows[i].includes('전용 '+m.areaLabel+' —')))errors.add('contractArea');
    if(correct.length && correct.every(m=>m.flag))errors.add('specialOrSingle');
    if (r.detail) {
      const u=new URL(r.detail,'https://example.invalid/'), q=u.searchParams;
      const id=ix.sido.find(s=>s.name===district(q.get('g'))?.sido)?.id;
      if (id && !rentKeys.has(id)) rentKeys.set(id,M.groupDanji(read('rent/'+id).units.map(M.listRow)));
      if (!rentKeys.get(id)?.has(q.get('d'))) errors.add('missingDetailIndex');
      if(!correct.some(m=>m.key===q.get('d') && q.get('g')===m.key.split('|')[0]) || q.get('b')!==r.band || q.get('k')!=='a'||u.pathname!=='/jeonse/')errors.add('link');
    } else errors.add('noLink');
  }
}
function checkOther(a,codes,kind,max,errors){
  const [folder,k]=kinds[kind];
  const start=+new Date(Date.UTC(+ri.to.slice(0,4),+ri.to.slice(4)-12,1)).toISOString().slice(0,10).replaceAll('-','');
  const matches=new Set(), buildings=new Set();
  const offset=12*(+ri.to.slice(0,4)- +ri.m0.slice(0,4)) + +ri.to.slice(4)- +ri.m0.slice(4);
  for(const g of codes){
    if(!available(g,k))continue;
    const doc=read(folder+'/'+g);
    assert.equal(doc.v,ri.v);
    for(const u of doc.units){
      const gu=district(g).name;
      if(kind==='house'){
        const arr=u[4];
        if(!arr)continue;
        const dep=[0,1,2].map(i=>offset-i-arr[0]+1).map(j=>j>0?arr[j]:0).find(v=>v>0);
        if(!(dep>0 && dep<=max))continue;
        buildings.add([g,u[0]].join('|'));
        matches.add([gu,u[0],Math.round(10*u[7])/10,dep].join('|'));
        continue;
      }
      if(/임대|행복주택|장기전세/.test(String(u[1]).replace(/\s/g,'')))continue;
      const tx=(u[10]||[]).filter(t=>t[0]>=start&&t[0]<=ri.last&&t[5]===0&&t[4]===0&&Number.isFinite(t[3])&&t[3]>0);
      const prices=tx.map(t=>t[3]).sort((x,y)=>x-y);
      const n=prices.filter(p=>p<=max).length;
      if(n<2||med(prices)>max)continue;
      const name=u[1]||u[3]||'';
      buildings.add([g,u[0],u[3]||'',name].join('|'));
      const area=med(tx.map(t=>t[1]*10).sort((x,y)=>x-y))/10;
      matches.add([gu,u[0],name,area,med(prices),n,tx.length,prices[0],prices.at(-1),Math.max(...tx.map(t=>t[0]))].join('|'));
    }
  }
  const items=a.value?.items||[];
  if((a.value?.total||0)!==buildings.size||items.length!==Math.min(5,buildings.size))errors.add('count');
  if(kind==='house'&&items.length&&!a.value.head.includes('개별 매물 미확인'))errors.add('aggregate');
  for(const r of items){
    const key=kind==='house'?[r.gu,r.dong,r.area,r.price]:[r.gu,r.dong,r.name,r.area,r.price,r.qualifyingTrades,r.totalNew12,r.lo,r.hi,r.at];
    if(!matches.has(key.join('|')))errors.add('evidence');
  }
}
async function run(s,kind,amount) {
  const calls=[], [folder,k]=kinds[kind], max=amount*10000;
  const E={ix,M,loadSido:async id=>read(id).units,loadAux:async p=>read(p),loadNR:async (f,c)=>{
    if (c==='index')return ri;
    assert.equal(f,folder);
    calls.push(c);
    if(!available(c,k))return null;
    return read(f+'/'+c);
  }};
  const r=await tools.run({id:'b',tool:'budget_search',args:{region:s.region,deal:'jeonse',kind,max,n:'5'}},E);
  const items=r.value?.items||[], errors=new Set();
  if(calls.some(c=>!s.codes.includes(c)))errors.add('outside');
  if(s.codes.some(c=>available(c,k)&&!calls.includes(c)))errors.add('miss');
  if(!r.ok&&!['nomatch','nodata'].includes(r.why))errors.add('unresolved');
  if(items.some(x=>!(x.price>0&&x.price<=max&&x.rent===0)))errors.add('budget');
  if(items.some(x=>!s.codes.some(c=>district(c).name===x.gu)))errors.add('outsideResult');
  if(kind==='apt')checkApt(r,s.codes,max,errors);
  else checkOther(r,s.codes,kind,max,errors);
  const label=items.filter(x=>/임대|행복주택|장기전세/.test(x.apt||x.name)).length;
  return {level:s.level,region:s.region,kind,amount,errors:[...errors],label,seen:new Set(calls).size,total:r.value?.total||0,shown:items.length,why:r.why||'',
    order:items.map(r=>[r.gu,r.dong,r.name||r.apt,r.area,r.price])};
}
(async()=>{
  const runs=[];
  for(const kind of Object.keys(kinds)){
    if(mode!=='all' && (mode==='apt')!==(kind==='apt'))continue;
    for(const s of tests) {
      const seq=[];
      for(const b of [1,3,5,1])seq.push(await run(s,kind,b));
      assert.deepEqual(seq[0],seq[3],s.region+' reset');
      runs.push(...seq.slice(0,3).map(({order,...summary})=>summary));
    }
  }
  console.log(JSON.stringify({version:ri.v,runs}));
  if(runs.some(r=>r.errors.length))process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
