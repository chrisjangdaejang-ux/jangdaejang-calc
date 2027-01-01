/* P0 #196: actual exported gate decision, no network, no push. */
'use strict';
const assert=require('node:assert/strict');
const {gatePlan}=require('./push-owner-test.js');
const cases=[
 ['check','06:35','success','skip'],
 ['final','07:45','success','skip'],
 ['final','08:15','success','wait'],
 ['final','08:30','success','go'],
 ['final','08:59','success','go'],
 ['final','09:00','success','skip'],
 ['push','09:10','success','skip'],
 ['final','08:03','failure','hold'],
 ['final','08:03','','hold'],
 ['final','08:19',undefined,'hold'],
 ['workflow_dispatch','08:03',null,'hold'],
 ['push','08:03','skipped','hold'],
 ['final','08:03','cancelled','hold'],
 ['workflow_dispatch','08:33','success','go'],
 ['push','08:29','success','skip'],
 ['workflow_dispatch','08:15','success','wait'],
 ['workflow_dispatch','07:08','success','skip'],
 ['workflow_dispatch','07:45','failure','hold'],
 ['final','21:00','success','skip']
];
for(const [phase,time,gate,act] of cases){
 const r=gatePlan({phase,gate,mode:'message',now:Date.parse('2026-12-14T'+time+':00+09:00')});
 assert.equal(r.act,act,phase+' '+time+' '+String(gate));
 if(gate==null||gate==='')assert.equal(r.why,'gate_missing');
 if(act==='wait')assert.equal(r.ms,900000);
}
assert.equal(gatePlan({phase:'workflow_dispatch',mode:'plain',now:0}).act,'go');
console.log('P0 #196 gate fail-closed: 20 checks passed (no network)');
