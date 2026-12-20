// 전세 집 추천. 사용자 발화와 도구 인자를 독립시켜, 지역 축소와 아파트 고정을 재현한다.
'use strict';
const assert = require('node:assert/strict');
const { turnsOf } = require('../assets/asst-llm-eval');
const questions = require('./ai-live/sets/rent-450.json');
const B = require('../assets/asst-budget-search');
const H = require('../assets/assistant-hybrid');
const T = require('../assets/assistant-tools');
const ix = structuredClone(require('./fixtures/asst-budget/index.json'));
ix.sgg = {};
const names = '서울 부산 대구 인천 광주 대전 울산 세종 경기 강원 충북 충남 전북 전남 경북 경남 제주'.split(' ');
const area = {};
for (const sd of ix.sido) {
  const code = String(11000 + Number(sd.id.slice(1))*100);
  const districts = {s04:['동구','서구','남구','북구','광산구','목포시'],s08:['광주시','성남시'],s03:['옹진군'],s13:['영양군'],s15:['제주시','서귀포시']}[sd.id] || ['가상구'];
  districts.forEach((name,j) => {
    const k = String(+code+j);
    ix.sgg[k] = {name,sido:sd.name};
    const label = sd.id !== 's04' ? sd.short : j===5 ? '전남' : '광주';
    (area[label] ||= []).push(k);
  });
}
const ver = {m0:'202610',to:'202612',v:'fixture',last:20261218};
const index = {...ver,sgg:Object.fromEntries(Object.keys(ix.sgg).map(k=>[k,{k:{a:1,v:1,o:1,d:1}}]))};
const req = [], env = {ix,today:'2026-12-21', loadSido:async()=>[],loadAux:async()=>null,
  async loadNR(folder,code) {
    if (code==='index') return index;
    req.push(folder+'|'+code);
    const kind = {rent:'a','rent/v':'v','rent/o':'o','rent/d':'d'}[folder];
    const unit = kind==='d' ? ['가동','소형',9,0,[0,5000,5000,5000],[],[],32] :
      ['가동','예시'+kind,'소형','',32,0,0,[],[],[],[[20261201,32,2,6500,0,0],[20261101,32,3,7500,0,0]]];
    return {...ver, kind,units:[unit]};
  }};
const first = '전세 1억원으로 광주에 거주할 수 있는 집 추천해줘';
const args = {deal:'jeonse',region:'광주시',max:10000,kind:'apt',n:'5',sort:'best'};
async function actual(t, users, calls) {
  const outs = [];
  const gw = {chat:async(_,tool)=>{
    const results = await Promise.all(calls.map(async a=>({tool:'budget_search',args:a,r:await tool('budget_search',a)})));
    outs.push(...results.map(z=>z.r));
    return {ok:true,results,text:'전세 계약을 유형별로 확인했어요.',live:true};
  }};
  const o = await H.create({gw,E:env}).handle(t,null,{users,turns:[],first:1,live:true,noPre:true});
  return {outs,msg:o?.msgs?.[0].hy};
}
// 실제 상세 페이지의 초기화·선택·URL 갱신을 실행한다. 그래프와 화면 렌더링은 별도 검사다.
async function selectedBand(kind,band) {
  const fs=require('node:fs'), vm=require('node:vm'), path=require('node:path');
  const html=fs.readFileSync(path.join(__dirname,'../jeonse/index.html'),'utf8');
  const start=html.indexOf('var JB =');
  const code=html.slice(start,html.indexOf('</script>',start))
    .replace('  render();\n  if (opt','  return;\n  if (opt');
  assert.ok(start>=0 && code.includes('  return;\n  if (opt'));
  const codeGu=area.광주[0], key='가동||예시';
  const u=new URL('https://example.invalid/jeonse/');
  u.search = new URLSearchParams({k:kind,b:band,g:codeGu,d:key});
  const data={'/data/index.json':ix,'/data/rent/index.json':{...index,kinds:{[kind]:{n:2}}},
    ['/data/rent/'+kind+'/'+codeGu+'.json']:{...ver,kind,units:[
      ['가동','예시','84㎡대','',84,9,1],['가동','예시','소형','',32,2,0]]}};
  let selected;
  const tags={}, el={value:'',classList:{remove(){}},insertAdjacentHTML(){},querySelectorAll(){return []},addEventListener(){}};
  const context={URL,URLSearchParams,innerWidth:390,location:u,addEventListener(){},
    document:{getElementById:id=>tags[id]||=(Object.assign({},el)),body:el,querySelectorAll:()=>[]},
    history:{replaceState:(_,__,url)=>{selected=url.searchParams.get('b');}},
    JDJ_BASE:{DATA:'/',SITE:'/'}, JDJ_MINE:require('../assets/mine-core'), JDJ_RENT:require('../assets/rent-core'),
    fetch:async p=>({ok:!!data[p],json:async()=>data[p]})};
  context.window=context;
  vm.runInNewContext(code,context);
  await new Promise(resolve=>setImmediate(resolve));
  if (band==='없는 평형') assert.match(tags.res.textContent,/선택한 평형/);
  return selected;
}
(async()=>{
  for (const kind of ['v','o']) {
    assert.equal(await selectedBand(kind,'소형'),'소형');
    assert.equal(await selectedBand(kind,'없는 평형'),undefined);
    assert.equal(await selectedBand(kind,''),'84㎡대');
  }
  const prev = new Map();
  const turns = turnsOf(questions);
  assert.equal(turns.length,102);
  for (const t of turns) {
    const [,id,start] = t.sid.split('-'), region = names[id-1];
    const max = (t.i ? [1,3,5,1][t.i] : Number(start))*10000;
    const users = prev.get(t.sid)||[];
    const a = {...args, max, region:region==='광주'||region==='제주' ? region+'시' : region};
    req.length=0;
    const {outs:[r],msg} = await actual(t.t,users,[a]);
    assert.equal(r?.value?.rentScope?.region,region,t.t);
    assert.equal(r.value.rentScope.max,max);
    assert.equal(r.value.rentScope.complete,true);
    assert.deepEqual(req.sort(),area[region].flatMap(c=>['rent','rent/o','rent/v','rent/d'].map(f=>f+'|'+c)).sort());
    assert.equal(r.total,area[region].length*3); // 단독·다가구는 동별 참고치
    assert.deepEqual(r.value.items.slice(0,3).map(x=>x.type),['apt','villa','offi']);
    assert.ok(!r.value.items.some(x=>x.type==='house'||x.price>max));
    assert.equal(msg.tbl.rows.length,r.value.items.length);
    assert.match(msg.tbl.cap,/동별/);
    assert.equal(msg.tbl.hrefs.length,msg.tbl.rows.length);
    for(const href of msg.tbl.hrefs){
      const u=new URL(href,'https://example.invalid/');
      assert.equal(u.searchParams.get('b'),'소형');
      assert.ok(area[region].includes(u.searchParams.get('g')));
    }
    const hq=JSON.parse(new URL(msg.cond.href,'https://example.invalid/').searchParams.get('hq'));
    assert.deepEqual(hq.t,['apt','villa','offi']);
    assert.deepEqual(hq.g,area[region]);
    prev.set(t.sid,users.concat([t.t]));
  }
  req.length=0;
  const many = await actual(first,[],[args,{...args,kind:'villa'},{...args,kind:'offi'}]);
  assert.equal(req.length,20);
  assert.equal(many.outs.length,3);
  assert.equal(many.outs[0].value.rentScope.counts.house,5);
  assert.ok(!JSON.stringify(many.outs[0]).includes('경기 광주시'));
  for (const [t,region,codes] of [['경기 광주시에서 전셋집 추천','경기 광주시',area.경기.slice(0,1)],['제주시 전세집 찾아줘','제주시',area.제주.slice(0,1)],['제주 서귀포시 전세집 찾아줘','서귀포시',area.제주.slice(1)]]) {
    req.length=0;
    await actual(t+' 1억',[],[{...args,region}]);
    assert.deepEqual([...new Set(req.map(x=>x.split('|')[1]))],codes);
  }
  for (const [t,users] of [['서울 아파트 전세 추천',[]],['빌라만 보여줘',[first]],['3억으로 올리면?',['광주 아파트 전세 찾아줘']],['3억이면?',[first,'서울에 아파트만']],['3억으로 바꿔줘',[first,'다른 질문할게']],['광주에서 월세집 찾아줘',[]]]) {
    assert.ok(!B.dialogScope(args,t,{users},ix)?.mixed,t);
  }
  for (const a of [{deal:'sale'},{deal:'wolse'},{station:'서울역'},{commute_to:'여의도'},{rent_max:50}]) {
    assert.equal(B.dialogScope({...args,...a},first,{},ix),null);
  }
  assert.equal(B.dialogScope(args,'3억으로 올리면?',{users:['광주 아파트 전세 찾아줘']},ix).region,'광주');
  assert.equal(B.dialogScope(args,'3억으로 올리면?',{turns:[{r:'b',t:first}]},ix),null);
  const scope=B.dialogScope(args,first,{},ix);
  const mixed=(loadNR)=>T.run({tool:'budget_search',args:{...args,region:'광주'}},{...env,loadNR,rentDialog:scope});
  const partial=await mixed((f,c)=>f==='rent/v'&&c===area.광주[0]?null:env.loadNR(f,c));
  assert.ok(partial.ok&&!partial.value.rentScope.complete);
  assert.match(partial.tbl.cap,/일부/);
  // 색인에 없는 구·유형은 파일을 요청하지 않고 일부 미확인으로 남긴다.
  // 색인이 갱신돼 다시 등록되면 같은 예산에서 정상 조회해야 한다.
  const gap=structuredClone(index), district=area.광주[0];
  delete gap.sgg[district].k.o;
  let absentLoads=0;
  const counted=async(f,c)=>{
    if(c==='index')return gap;
    if(f==='rent/o'&&c===district)absentLoads++;
    return env.loadNR(f,c);
  };
  for(let i=0;i<2;i++){
    const r=await mixed(counted);
    assert.equal(r.value.rentScope.missing.offi,1);
    assert.equal(r.value.rentScope.complete,false);
    assert.match(r.tbl.cap,/일부 자료 미확인/);
  }
  assert.equal(absentLoads,0,'자료 목록에 없는 파일을 반복 요청하면 안 됨');
  gap.sgg[district].k.o=1;
  assert.equal((await mixed(counted)).value.rentScope.complete,true);
  assert.equal(absentLoads,1);
  const missing=await mixed(async()=>null);
  assert.equal(missing.why,'nodata');
  const none=await mixed(async(f,c)=>{
    if(c==='index')return index;
    const d=await env.loadNR(f,c);
    if(d.kind!=='d')d.units[0][10].forEach(x=>x[5]=1);
    return d;
  });
  assert.equal(none.why,'nomatch');
  assert.equal(none.value.rentScope.counts.house,5);
  assert.equal(none.value.total,0);
  // 세부 표와 달리 대화에서는 예산을 바꿔도 쓸 수 있는 신규 계약 자료만 보관한다.
  let reads=0;
  const reduced=B.mixedReader(async(f,g)=>{reads++;return env.loadNR(f,g)});
  for (const max of [10000,30000,50000,10000]) {
    const req={tool:'budget_search',args:{...args,region:'광주',max}};
    const full=await T.run(req,{...env,rentDialog:scope});
    const small=await T.run(req,{...env,rentDialog:scope,loadRentSearch:reduced});
    assert.deepEqual(small,full);
  }
  assert.equal(reads,20);
  const gu=area.광주[0];
  const data=await env.loadNR('rent/v',gu);
  data.units[0][10].push([20261203,32,3,6000,0,1],[20261201,32,2,1000,65,0],[20241101,32,2,1500,0,0]);
  const original=structuredClone(data);
  let n=0;
  const retry=B.mixedReader(async()=>{n++;return n===1?null:data});
  assert.equal(await retry('rent/v',gu,ver.v,1),null);
  const [a,b]=await Promise.all([retry('rent/v',gu,ver.v,1),retry('rent/v',gu,ver.v,1)]);
  assert.equal(n,2);
  assert.equal(a,b);
  assert.equal(a.units[0][10].length,2);
  assert.deepEqual(data,original);
  assert.equal(await retry('other',gu,ver.v,1),null);
  await retry('rent/v',gu,'next',1);
  await retry('rent/v',gu,'next',1);
  assert.equal(n,4);
  console.log('통과: 전세 102문항 대화 연결(모의 호출), 명시 지역·유형·예산 정정, 중복 조회, 일부 누락·자료 없음·후보 없음');
})().catch(e=>{console.error(e);process.exitCode=1;});
