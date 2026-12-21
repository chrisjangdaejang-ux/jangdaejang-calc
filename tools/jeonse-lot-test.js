// #472 Run the page's event handlers with a minimal DOM, local fixtures and no network.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const file=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8');
const api=require('../assets/jeonse-lot.js');
const local={g:'12345',sido:'가상도',sgg:'가상군',dong:'새봄면 새봄리'};
const lot='213-7',address=[local.sido,local.sgg,local.dong,lot].join(' ');
const sample={ok:true,sgg:local.g,label:address,road:'가상도 가상군 새봄면 솔길 23 (새봄리)',san:0,asOf:'2026-12-21',
  bx:{n:1,main:{use:'제1종근린생활시설',struct:'철근콘크리트',floors:2,day:'2008-11-21'},plat:307,tot:210.43,floors:[['지상',1,'주택',80.3]],atch:[{bun:213,ji:8}]}};
class NodeStub{
  constructor(){this.children=[];this.value='';this.dataset={};this.events={};this.textContent='';this.hidden=false;}
  addEventListener(name,fn){this.events[name]=fn;}
  setAttribute(k,v){this[k]=v;}
  removeAttribute(k){delete this[k];}
  appendChild(c){this.children.push(c);}
  replaceChildren(...cs){this.textContent='';this.children=cs;}
  querySelectorAll(){return [];}
  querySelector(){return new NodeStub();}
  focus(){} insertAdjacentHTML(){} scrollIntoView(){}
  get text(){return this.textContent+this.children.map(x=>x.text).join(' ');}
}
function documentStub(){
  const nodes=new Map(),classes=new Set();
  return {createElement:()=>new NodeStub(),getElementById(id){if(!nodes.has(id))nodes.set(id,new NodeStub());return nodes.get(id);},
    body:{classList:{add:c=>classes.add(c),remove:c=>classes.delete(c),contains:c=>classes.has(c)}}};
}
async function test(){
  const q=api.query(lot,local);
  assert.equal(q.address,address);
  assert.equal(api.query('0213 - 0007번지',local).num,lot);
  assert.equal(api.query('산 32-1',local).num,'산32-1');
  for(const invalid of ['0','99999','9-','123-0','12-3-4','213-7 401호','<b>12</b>',''])assert.equal(api.query(invalid,local),null);
  assert(!api.query(lot,{}));
  assert(api.matches(q,local,sample));
  assert(api.matches(api.query(address,{}),{},sample));
  assert(!api.matches(api.query(address,{}),{},{...sample,label:address.replace('가상도','다른도')}));
  assert(!api.matches(q,local,{...sample,label:address.replace('새봄면','큰새봄면')}));
  assert(!api.matches(api.query('새봄면 솔길 23',local),local,{...sample,road:'가상도 가상군 새봄면 큰솔길 23'}));
  assert(api.matches(api.query('새봄면 솔길 23',local),local,sample));
  for(const patch of [{many:true},{label:address+'9'},{label:address.replace('새봄리','새별리')},{san:1},{sgg:'99887'},{ok:false}, {label:''}])
    assert(!api.matches(q,local,{...sample,...patch}));
  assert.match(api.describe({label:address}).notes.join(' '),/확인하지 못/);
  assert(!api.describe({...sample,bx:{...sample.bx,n:2}}).fields.some(x=>x[0]==='주용도'));
  const land=Object.fromEntries(api.describe({...sample,feat:{jimok:'대',zone:'일반상업지역',road:'소로',year:2025},
      rules:[['가상지구','일부포함'],['가상지구','일부포함']],price:[['2026',123000],['2024',71000]],
      house:[['2025',250000000]]}).fields);
  assert.equal(land['토지이용계획'],'가상지구 · 일부포함');
  assert.equal(land['개별공시지가'],'123,000원/㎡ (2026년)');
  assert.equal(land['개별주택가격'],'250,000,000원 (2025년)');
  const failed=Object.fromEntries(api.describe({...sample,rules:[],price:[],miss:['use','price']}).fields);
  assert.match(failed['토지이용계획'],/조회 실패/);assert.equal(failed['개별공시지가'],'조회 실패');
  assert.match(Object.fromEntries(api.describe({...sample,rules:[]}).fields)['토지이용계획'],/규제 여부 미확인/);
  const doc=documentStub(),$=id=>doc.getElementById(id);
  const html=file('jeonse/index.html');
  const source=html.match(/<script>\s*(var JB =[\s\S]+?)<\/script>/)[1];
  const calls=[], data={
    'index.json':{sido:[{id:'s01',name:local.sido,short:'가상'}],sgg:{[local.g]:{name:local.sgg,sido:local.sido}}},
    'rent/index.json':{to:'202612',kinds:{d:{n:1},v:{n:1}},sgg:{[local.g]:{k:{d:1,v:1}}}},
    ['rent/d/'+local.g+'.json']:{units:[[local.dong,'50~85㎡',0,2,null,null,[0,12],1]],rm:'202612',m0:'202612',to:'202612'}
  };
  const location=new URL('https://local.invalid/jeonse/?k=d&g='+local.g);
  let response=sample;
  const ctx={document:doc,location,URL,URLSearchParams,clearTimeout,setTimeout,innerWidth:390,addEventListener(){},scrollTo(){},
    history:{replaceState(a,b,url){location.href=url.href;}},
    fetch:async url=>{
      const u=new URL(url,location);
      if(u.searchParams.get('action')==='landAddr'){
        assert.equal(u.searchParams.get('full'),'1');calls.push(u.searchParams.get('addr'));
        const result=await response;return {ok:true,json:async()=>result};
      }
      const item=data[u.pathname.split('/data/').pop()];return {ok:!!item,json:async()=>item};
    }};
  ctx.window=ctx;vm.createContext(ctx);
  for(const name of ['mine-core','rent-core','price-sheet','hug-core','kk-core','asst-parcel','jeonse-lot'])
    vm.runInContext(file('assets/'+name+'.js'),ctx,{filename:name+'.js'});
  ctx.JDJ_PRICE={...ctx.JDJ_PRICE,mount(){},tipFn(){return null;}};
  vm.runInContext(source,ctx,{filename:'jeonse/index.html'});
  const tick=()=>new Promise(r=>setImmediate(r));await tick();
  $('dong').value=local.dong;$('dong').onchange();await tick();
  assert(doc.body.classList.contains('dj'));assert(!$('lotPanel').hidden);
  assert.match($('res').innerHTML,/보증금 미확인/);
  assert.match($('res').innerHTML,/동네 계약면적별/);
  const submit=()=>$('lotForm').events.submit({preventDefault(){}});
  $('lotNumber').value=lot;await submit();
  assert.deepEqual(calls,[address]);
  assert.match($('lotResult').text,/210.43㎡/);assert.match($('lotResult').text,/80.3㎡/);
  assert.match($('lotResult').text,/주용도가 단독·다가구와 달라/);
  assert(!location.href.includes(lot) && !$('res').innerHTML.includes(lot));
  for(const [j,re] of [[{...sample,many:true},/여러 곳/],[{...sample,label:address+'9'},/달라요/],[{ok:false,err:'notfound'},/찾지 못/],[null,/잠시 후/]]){
    response=j;await submit();assert.match($('lotResult').text,re);assert(!$('lotResult').text.includes('210.43'));
  }
  let finish;response=new Promise(r=>{finish=r;});
  const request=submit();$('lotNumber').value='123-9';$('lotNumber').events.input();finish(sample);await request;
  assert.equal($('lotResult').text,'');
  $('djFind').onclick();$('ktabs').events.click({target:{closest:()=>({dataset:{kind:'v'}})}});await tick();
  assert($('lotPanel').hidden);assert(!$('qW').hidden);assert.equal($('lotNumber').value,'');
  console.log('PASS #472 address, district comparison, stale responses and subject transitions');
}
test().catch(e=>{console.error(e);process.exitCode=1;});
