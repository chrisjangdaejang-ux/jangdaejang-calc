'use strict';
const assert = require('node:assert/strict');
const NR = require('../assets/asst-nonres.js');
for (const [name,dong] of [['성동구','성수동1가'],['중구','테스트동']]) {
  const row = ['20260522',dong,'6**','제2종근린생활','준공업',83.3,618,'',1000,0,1977];
  const docs = [{ name, doc:{to:'202612', tr:{g:[row,[...row.slice(0,8),500,2],[...row.slice(0,8),90000,0]]}}}];
  const result = metric => NR.rank(docs,{kind:'building',metric,regionName:name});
  const low = result('lo');
  assert.deepEqual(low.rows.map(r=>r.amt),[1000,90000]);
  assert.match(low.head,/조회 표본/);
  assert.match(low.basis,/올해 전체.*단정할 수 없/);
  assert.ok(low.lines.every(l=>l.includes('토지 포함 여부와 소유권 이전 범위 미확인') && !l.includes('3.3㎡당')));
  assert.equal(low.rows[0].ppy,0);
  assert.equal(result('hi').rows[0].amt,90000);
  assert.ok(result('pp').rows[0].ppy>0);
}
console.log('PASS #347');
