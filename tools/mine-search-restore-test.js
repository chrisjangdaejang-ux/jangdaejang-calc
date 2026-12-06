/* #204: independent search-entry / back navigation regression.
   Execute: node tools/mine-search-restore-test.js
   Uses actual navSetup source with a minimal mock DOM, not a browser test. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const s = fs.readFileSync(path.join(__dirname, '../mine/index.html'), 'utf8');
const start = s.indexOf('function navSetup(){'), end = s.indexOf('/* ---------- 시작 ---------- */', start);
assert.ok(start >= 0 && end > start, 'navSetup source exists');
const nav = s.slice(start,end);
async function trial(kind) {
  let got, otherCalled = false;
  const state = { dkey: kind === 'empty' ? '' : 'public-demo', band: '84' };
  const classes = new Set(['dj']), res = {hidden:false}, danji = {value:'public-demo'};
  const tab = {dataset:{t:'a'},click(){}};
  const doc = {body:{classList:{remove:x=>classes.delete(x),add:x=>classes.add(x)}},querySelector:()=>tab};
  const f = new Function('window','document','S','CUR','$','IX','GROUPS','sdOfCode','pickSido','showDanji',nav+'\nnavSetup();');
  f({JDJ_BACK:{inpage:o=>got=o},JDJ_MINE_NAV:{v:async()=>{otherCalled=true;}}},doc,state,{},id=>id==='res'?res:danji,{sido:[]},{},()=>'',()=>{},()=>{});
  await got.restore({get:k=>kind==='other'&&k==='t'?'v':null});
  assert.ok(!classes.has('dj'),kind+': clear hidden-search mode');
  if(kind==='search'){assert.ok(res.hidden);assert.equal(state.dkey,'');assert.equal(danji.value,'');}
  if(kind==='other')assert.ok(otherCalled,'other property tab restore called');
}
function before(a,b){assert.ok(s.includes(a)&&s.includes(b)&&s.indexOf(a)<s.indexOf(b),a+' before '+b);}
(async()=>{
  await trial('search'); await trial('empty'); await trial('other');
  before('id="findSec"','id="homesSec"');
  before('id="findSec"','data-fc-soon="short"');
  before('id="q"','id="sido"');
  console.log('mine search: 6 regression scenarios passed (mock DOM / static ordering)');
})().catch(e=>{console.error(e);process.exitCode=1;});
