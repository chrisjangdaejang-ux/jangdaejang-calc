const assert = require('node:assert/strict');
const R = require('../assets/lease-import.js');
let n = 0;
function check(label, fn) { fn(); n++; console.log('PASS', label); }
const home = (s, weak=false) => ({text:'주택임대차계약서\n'+s, weak});
const read = (s, weak) => R.read([home(s,weak)]);
const f = (s,k) => read(s).fields[k];
for (const [txt,expected] of [
  ['금 1억 2,500만원정',125000000],['금 1억 원',100000000],['1,500만원',15000000],
  ['금 2,100,000원',2100000],['0원',0],['1억 0만원',100000000],
  ['1,50만원',null],['1,000',null],['1O0만원',null],['1억 10000만원',null],
  ['5천만원',null],['100만원(부가세 별도)',null],['-1만원',null],
  ['금 100만원 또는 200만원',null]
]) check('amount '+txt,()=>assert.equal(R.money(txt),expected));
for (const [txt,expected] of [
  ['2026년 12월 21일','2026-12-21'],['2026.12.21','2026-12-21'],
  ['2028-02-29','2028-02-29'],['2026-02-29',null],['2026-04-31',null],
  ['2026-13-01',null],['2026.12',null],['2026-12/21',null]
]) check('date '+txt,()=>assert.equal(R.date(txt),expected));
check('home deposit/rent distinguish',()=>{
  const x=read('보증금: 1억 2,500만원\n월세: 80만원');
  assert.equal(x.fields.deposit.value,125000000); assert.equal(x.fields.rent.value,800000);
  assert.equal(x.fields.deposit.status,'review'); assert.equal(x.needsReview,true);
});
check('explicit zero is not missing',()=>assert.equal(f('월세 0원','rent').value,0));
check('missing is not zero',()=>assert.equal(f('보증금: 1억원','rent').status,'missing'));
check('conflicting duplicates no value',()=>{
  const r=R.read([home('보증금 1억원'),{text:'보증금 2억원'}]);
  assert.deepEqual(r.fields.deposit,{status:'uncertain',pages:[1,2]});
});
check('identical duplicates require user review',()=>{
  const r=R.read([home('보증금 1억원'),{text:'보증금 1억원'}]);
  assert.deepEqual(r.fields.deposit,{status:'review',value:100000000,pages:[1,2]});
});
check('weak OCR no proposed value',()=>{
  assert.deepEqual(read('보증금 1억원',true).fields.deposit,{status:'uncertain',pages:[1]});
});
check('invalid and valid duplicate does not resolve',()=>{
  assert.equal(f('보증금 1O0만원\n보증금 100만원','deposit').status,'uncertain');
});
check('irrelevant details not returned',()=>{
  const r=read('임대인 합성인물\n주민번호 합성식별값\n계좌 합성계좌\n보증금 2억원\n특약 보증금 5억원');
  assert.equal(r.fields.deposit.value,200000000);
  assert.doesNotMatch(JSON.stringify(r),/합성인물|합성식별값|합성계좌|특약/);
});
check('registry not a contract',()=>assert.equal(R.read([{text:'등기사항증명서\n보증금 1억원'}]).type,'unknown'));
check('sale only sale price',()=>{
  const r=R.read([{text:'부동산매매계약서\n매매대금 7억원\n보증금 2억원'}]);
  assert.equal(r.type,'sale'); assert.equal(r.fields.price.value,700000000); assert.equal(r.fields.deposit,undefined);
});
check('shop contract separate',()=>{
  const r=R.read([{text:'상가건물임대차표준계약서\n보증금 5,000만원\n차임 300만원'}]);
  assert.equal(r.type,'shop'); assert.equal(r.fields.rent.value,3000000);
});
check('mixed docs fail closed',()=>{
  assert.equal(R.read([home('보증금 1억원'),{text:'부동산매매계약서\n매매대금 5억원'}]).type,'unknown');
});
check('date reversed no proposal',()=>{
  const x=read('임대차시작일 2026-12-31\n임대차만료일 2026-12-01');
  assert.equal(x.fields.start.status,'uncertain'); assert.equal(x.fields.end.status,'uncertain');
});
check('valid date candidates',()=>{
  const x=read('계약일자 2026년 12월 21일\n임대차시작일 2027-01-01\n임대차만료일 2028-12-31');
  assert.equal(x.fields.signed.value,'2026-12-21'); assert.equal(x.fields.end.value,'2028-12-31');
});
check('generic lease never assumed residential',()=>{
  const r=R.read([{text:'부동산임대차계약서\n보증금 1억원'}]);
  assert.equal(r.type,'lease-unknown'); assert.equal(r.fields.deposit.value,100000000);
});
check('move-in and start remain separate',()=>{
  const r=read('입주일 2027-01-02');
  assert.equal(r.fields.start.status,'missing'); assert.equal(r.fields.moveIn.value,'2027-01-02');
});
check('date label not mistaken for money label',()=>{
  const r=read('잔금 1억원\n잔금지급일 2027-01-01');
  assert.equal(r.fields.balance.value,100000000); assert.equal(r.fields.closing.value,'2027-01-01');
});
for (const x of ['100 200만원','1 2억원','100\t500원','１０　２０만원']) {
  check('reject merged cells '+x,()=>assert.equal(R.money(x),null));
}
for (const x of ['임대차 기간: 2027-01-01 ~ 2028-12-31','계약기간 2027년 1월 1일부터 2028년 12월 31일까지','임대기간 2027.1.1∼2028.12.31']) {
  check(x,()=>{
    const r=read(x).fields;
    assert.equal(r.start.value,'2027-01-01'); assert.equal(r.end.value,'2028-12-31');
  });
}
for(const x of ['2년','2027-02-29~2028-12-31','2028-12-31~2027-01-01','2027-01-01~2028-12-31 연장 가능']){
  check('ambiguous '+x,()=>{
    const r=read('임대차기간 '+x).fields;
    for (const k of ['start','end']) assert.equal(r[k].status,'uncertain');
  });
}
const period='계약기간 2027-01-01~2028-12-31';
check('weak range',()=>assert.equal(read(period,true).fields.end.status,'uncertain'));
check('conflicting end',()=>assert.equal(read(period+'\n계약종료일 2029-01-01').fields.end.status,'uncertain'));
check('no lease on sale',()=>assert.equal(R.read([{text:'매매계약서\n'+period}]).fields.start,undefined));
check('shop range',()=>assert.equal(R.read([{text:'상가임대차계약서\n'+period}]).fields.end.value,'2028-12-31'));
console.log(n+' contract import unit checks passed');

