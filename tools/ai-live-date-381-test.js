'use strict';
// #381: actual run 50439695314 flagged supported full dotted dates as decimals.
// Local, no AI calls. The dates in these minimized cases come from that run;
// other values and the response fragments are synthetic.
const assert = require('node:assert/strict');
const G = require('./ai-live/grade.js');
const S = x => [{r:x}];
const checks = [
 ['MX007 exact transaction day','2026.11.11 계약',S('거래일 2026.11.11'),[],true],
 ['MX038 exact transaction days','2026.10.05 계약, 2026.01.28 계약',S('2026.10.05 / 2026.01.28'),[],true],
 ['MX046 exact transaction days','2026.06.19 계약, 2026.08.11 계약, 2026.04.12 계약',S('2026.06.19 / 2026.08.11 / 2026.04.12'),[],true],
 ['ISO source','2026.11.11 계약',S('2026-11-11'),[],true],
 ['Korean source','2026.11.11 계약',S('2026년 11월 11일'),[],true],
 ['compact source','2026.11.11 계약',S('20261111'),[],true],
 ['supported user date','2026.11.11 계약',[],['2026-11-11 계약'],true],
 ['wrong day','2026.11.12 계약',S('2026.11.11'),[],false],
 ['cross-mixed components','2026.11.12 계약',S('2026.11.11 / 2026.10.12'),[],false],
 ['invalid day','2026.02.30 계약',S('2026.02.30'),[],false],
 ['no source','2026.11.11 계약',[],[],false],
 ['unsupported amount remains','2026.11.11 계약, 987654만 원',S('2026.11.11'),[],false],
 ['supported amount remains','2026.11.11 계약, 5000만 원',S('2026.11.11 금액 5000만 원'),[],true],
 ['non-date decimal remains','2026.11만 원',S('2026.11.11'),[],false],
 ['leap day','2024.02.29 계약',S('2024-02-29'),[],true],
 ['non-leap day','2026.02.29 계약',S('2026-02-29'),[],false]
];
let n=0;
for (const [label,txt,res,usr,ok] of checks) {
  const errs=G.numUnsupported(txt,res,usr);
  try {assert.equal(errs.length===0,ok,label+' : '+JSON.stringify(errs));n++;}
  catch(e){console.error(e.message);process.exitCode=1;}
}
console.log('Exact-date numeric evidence: '+n+'/'+checks.length);
