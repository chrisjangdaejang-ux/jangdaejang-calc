#!/usr/bin/env node
// 복사본: engine PR #418 research/chatgpt/broker-territory-qa/audit.cjs (ChatGPT 독립 QA, 2026-12-19) — 내용 수정 금지, 원본이 바뀌면 다시 복사. tools/agent-zones-test.js 가 실제 권역 표로 실행
'use strict';
// Standalone pre-release audit. Inputs are independently normalized, not raw PII.
// official: {sourceUrl, asOf, sha256, areas:[{code,parent,count}]}
// registry: {sourceSha256, asOf, version, territories:[{id,parent,members,count,exceptionReason?}]}
// areas = complete official child-code list incl. 0 offices, deduplicated ACTIVE offices.
// An office source row with unknown area must be resolved before creating official input.
// Does not assert official authenticity, contiguity, or address mapping by itself.
const assert=require('node:assert/strict'),fs=require('node:fs');
function audit(official,registry){
  const errors=[],reviews=[];
  const need=(c,m)=>{if(!c)errors.push(m);};
  const hash=s=>typeof s==='string'&&/^[a-f0-9]{64}$/i.test(s);
  const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
  const count=n=>Number.isSafeInteger(n)&&n>=0;
  const validCode=v=>typeof v==='string'&&/^\d{10}$/.test(v);
  const parentCode=v=>typeof v==='string'&&/^\d{5}$/.test(v);
  need(!!official.sourceUrl&&/^https:\/\//.test(official.sourceUrl),'missing source URL');
  need(hash(official.sha256),'invalid official source digest');
  need(date(official.asOf),'invalid source date');
  need(registry.sourceSha256===official.sha256,'different source digest');
  need(registry.asOf===official.asOf,'different source date');
  need(typeof registry.version==='string'&&registry.version.trim().length>0,'missing version');
  need(Array.isArray(official.areas)&&official.areas.length>0,'empty official area list');
  need(Array.isArray(registry.territories)&&registry.territories.length>0,'empty territory list');
  const source=new Map(),members=new Map(),ids=new Set();
  let sourceTotal=0,registryTotal=0;
  for(const a of official.areas||[]){
    need(validCode(a.code),'invalid official child code: '+a.code);
    need(parentCode(a.parent),'invalid official parent: '+a.parent);
    need(!source.has(a.code),'duplicate official child code: '+a.code);
    need(count(a.count),'invalid office total: '+a.code);
    if(!source.has(a.code)){source.set(a.code,a);if(count(a.count))sourceTotal+=a.count;}
  }
  for(const t of registry.territories||[]){
    need(typeof t.id==='string'&&t.id.trim().length>0&&!ids.has(t.id),'missing or duplicate territory ID: '+t.id);
    ids.add(t.id);
    need(parentCode(t.parent),'invalid territory parent: '+t.id);
    need(Array.isArray(t.members)&&t.members.length>0,'missing territory child codes: '+t.id);
    need(count(t.count),'invalid territory count: '+t.id);
    let sum=0;
    for(const code of t.members||[]){
      const a=source.get(code);
      need(!!a,'unknown official child code: '+code);
      need(!members.has(code),'overlapping territory child code: '+code);
      members.set(code,t.id);
      if(a){need(a.parent===t.parent,'child and parent mismatch: '+code);if(count(a.count))sum+=a.count;}
    }
    need(sum===t.count,'territory office count mismatch: '+t.id);
    if(count(t.count))registryTotal+=t.count;
    if(t.count>=300){reviews.push(t.id);need(typeof t.exceptionReason==='string'&&t.exceptionReason.trim().length>0,'300+ office territory lacks split/exception reason: '+t.id);}
  }
  for(const code of source.keys())need(members.has(code),'missing official child code: '+code);
  need(sourceTotal===registryTotal,'national totals mismatch');
  return {ok:errors.length===0,officialAreas:source.size,territories:ids.size,coveredAreas:members.size,officialOffices:sourceTotal,territoryOffices:registryTotal,review300Plus:reviews,errors};
}
if(process.argv[2]==='--self-test'){
 const o={sourceUrl:'https://data.go.kr/fixture-only',asOf:'2026-12-19',sha256:'a'.repeat(64),areas:[{code:'0000100001',parent:'00001',count:100},{code:'0000100002',parent:'00001',count:200},{code:'0000200001',parent:'00002',count:0}]};
 const r={sourceSha256:o.sha256,asOf:o.asOf,version:'synthetic-v1',territories:[{id:'fixture-a',parent:'00001',members:['0000100001'],count:100},{id:'fixture-b',parent:'00001',members:['0000100002'],count:200},{id:'fixture-c',parent:'00002',members:['0000200001'],count:0}]};
 const tests=[['valid incl zero-count area',null,true],['missing area',x=>x.territories.pop(),false],['overlap',x=>x.territories[0].members.push('0000100002'),false],['invalid area',x=>x.territories[2].members=['0000200999'],false],['wrong office count',x=>x.territories[0].count++,false],['duplicate id',x=>x.territories[1].id=x.territories[0].id,false],['wrong parent',x=>x.territories[0].parent='00002',false],['wrong source',x=>x.sourceSha256='b'.repeat(64),false],['overloaded territory with no reason',x=>{x.territories[0].members.push('0000100002');x.territories[0].count=300;x.territories.splice(1,1)},false],['overload documented for human review',x=>{x.territories[0].members.push('0000100002');x.territories[0].count=300;x.territories[0].exceptionReason='fixture only';x.territories.splice(1,1)},true]];
 for(const [name,change,ok] of tests){const x=structuredClone(r);change?.(x);assert.equal(audit(o,x).ok,ok,name);console.log('PASS',name);}
 console.log(tests.length+'/'+tests.length+' synthetic audit tests pass. No actual nationwide data tested.');
}else if(process.argv.length===4){const r=audit(...process.argv.slice(2).map(p=>JSON.parse(fs.readFileSync(p,'utf8'))));console.log(JSON.stringify(r,null,2));process.exitCode=r.ok?0:1;}
else{console.error('Usage: node audit.cjs official-normalized.json territory-registry.json | --self-test');process.exitCode=2;}