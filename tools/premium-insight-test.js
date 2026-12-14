'use strict';
const assert = require('node:assert/strict');
const I = require('../assets/premium-insight.js');
const plan = sup => I.supply({dataTo:'202611',gu:{a:{sup}}},'a','202611');
assert.deepEqual(plan([0,4610,3231,20]), [['2026.12 ~ 2027.11',0],['2027.12 ~ 2028.11',4610]]);
for (const a of [null, [], [0], [0,null], [-1,5], ['1',2]]) assert.equal(plan(a),null);
assert.equal(I.supply({dataTo:'202610',gu:{a:{sup:[3,4]}}},'a','202611'), null);
const M = require('../assets/mine-core.js');
const months = ['202608','202609','202610','202611'];
const u = (n,p,d='동',b='84') => ['a',d,n,b,85,1,[0,0,0,1600],'0001','',{},[1600],[[20261102,84.95,10,p,0,0]]];
const me=u('본인',400), set=[me,u('먼',100),u('가',300),u('나',500),u('다',600),u('다른동',401,'리'),u('다른평형',402,'동','59'),u('오래됨',0)];
const rows=I.comparison(set,me,months,M);
assert.deepEqual(rows.map(r=>r.name),['본인','가','나','다']);
assert.equal(rows[0].month,'202611');
const data={price:true,units:set};
me[11].push([20261103,84.95,3,200,1,0],[20261201,84.95,5,500,0,0],[20260801,84.95,2,300,0,0]);
const current=I.market(data,me,months,M);
assert.equal(current.median,400);
assert.equal(current.recent.length,2);
assert.match(I.gap(current,420,String),/20 .*5.0%.*높아요/);
assert.match(I.gap(current,380,String),/낮아요/);
assert.match(I.gap(current,400,String),/같아요/);
assert.equal(I.market({price:false,units:set},me,months,M).peers.length,0);
assert.equal(I.market({price:true,units:[me,me]},me,months,M).recent.length,0);
me[7]='0002';
assert.equal(I.market(data,me,months,M).median,null);
const o={buy:10000,price:10000,sale:11000,std:5000};
const R={one:true,rows:[{h:1,total:1000000},{h:2,total:2000000}]};
const m={c:{own:'none',rate:0,term:30},l:{L:3600},mon:10,cd:{total:100}};
const calc=()=>I.result(o,R,m,50,50,String);
assert.match(calc(),/700<\/b><br>7.0%/);
assert.match(calc(),/600<\/b><br>6.0%/);
m.c.rate=12;m.mon=36;
assert.match(calc(),/432<\/td><td><b>268/);
assert.match(calc(),/−264/);
o.std=0;
assert.doesNotMatch(calc(),/<table/);
console.log('입주·단지 비교·이자·세금·수익률 검증 통과');

// 실제 계산기와 독립적으로 100만원씩 전수 탐색하여 경계와 첫 회수 가격 대조
const T = require('../tax/tax-engine.js');
const X = require('../assets/premium-extra.js');
const L = require('../assets/loan-core.js');
for (const buy of [43000, 87500, 115000, 149000, 175000]) {
  const input = {T, today:'2026-12-14', buy, sale:buy, houses:1, resid:2, std:26700, adj:false};
  const taxes = X.taxRows(input);
  for (const row of taxes.rows) {
    const fixed = 2000 + row.h * 1000 + row.holdSum / 10000;
    const price = I.recovery(buy,fixed,row.taxAt,L);
    let candidate = buy;
    while (candidate <= buy*2) {
      const tax = X.taxRows({...input,sale:candidate}).rows.find(r=>r.h===row.h).cgt;
      if (candidate-buy-fixed-L.brokerSale(candidate).broker-tax/10000 >= 0) break;
      candidate += 100;
    }
    assert.equal(price,candidate);
  }
}
assert.equal(I.recovery(43000,4000,()=>({total:NaN}),L),null);
console.log('25개 가격·기간의 회수액 전수 대조 및 결측 검증 통과');
