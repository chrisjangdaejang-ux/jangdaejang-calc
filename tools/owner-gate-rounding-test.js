/* P0 #196: Python brief.py 원자료 반올림과 독립 관문의 일치.
   기대값은 Python 3 round((p / m2 - 1) * 100, 1)로 독립 확인. */
'use strict';
const assert = require('node:assert/strict'), O = require('./owner-gate-oracle.js');
const today = '2026-12-17', d = { code:'x', apt:'A', band:'84㎡대' };
const cases = [[25999,32000,-18.8],[26000,32000,-18.8],[26001,32000,-18.7],
  [37999,32000,18.7],[38000,32000,18.8],[38001,32000,18.8],
  [16880,32000,-47.2],[26200,32000,-18.1],[37800,32000,18.1],
  [32016,32000,0],[31984,32000,0],[32000,32000,0],[410000,455000,-9.9]];
for (const [p,m2,dr] of cases) {
  const S = { g:'x',date:today,trades:[{j:'7-1',d:'d',a:'A',b:'84㎡대',dt:20261129,p,f:5,m2,dr}],rents:[] };
  const e = O.expectLine(d,S,null,today);
  assert.ok(e.tradeTop[0].drCalc === dr, JSON.stringify([p,m2,dr,e.tradeTop[0].drCalc]));
  assert.ok(O.compareLine(e,e.text).ok, JSON.stringify([p,m2,dr,O.compareLine(e,e.text)]));
  assert.equal(O.dataIssues(S).length,0);
  // A one-tenth-point incorrect value must still fail even if the screen repeats it.
  const bad = {...S,trades:[{j:'7-1',...S.trades[0],dr:dr+0.1}]};
  const wrong = O.expectLine(d,bad,null,today);
  assert.ok(!O.compareLine(wrong,wrong.text).ok);
  assert.equal(O.dataIssues(bad).length,1);
}
console.log('owner-gate-rounding: '+cases.length+' Python cross-check cases, source and display errors rejected');
