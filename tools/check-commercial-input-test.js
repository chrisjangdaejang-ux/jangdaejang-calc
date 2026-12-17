'use strict';
// 매물 글 → 상가 매매가, 보증금, 월세(만원). 공개 자료 요청 없이 실제 화면 함수를 시험한다.
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), assert = require('node:assert/strict');
const CK = require('../assets/check-core.js');
const page = fs.readFileSync(path.join(__dirname, '../check/index.html'), 'utf8');
const read = vm.runInNewContext(page.match(/function commercialInputs\(text\) \{[\s\S]*?\n\}/)[0] + '\ncommercialInputs', { CK });
const cases = [
  ['점포 보증금 2억 월세 1,500만', 0,20000,1500],
  ['점포 월세 1억/200',0,10000,200],
  ['상가 매매 9억 보증금 5천 월세 300',90000,5000,300],
  ['상가 월세 1500',0,null,1500],
  ['1월 3일 상가 가격 2억',20000,null,0],
  ['상가 보증금 2억 5천 월세 100 매매 40억',400000,25000,100],
  ['상가 매매 12억 5천 월세 500',125000,null,500],
  ['상가 보증금 0 월세 300',0,0,300]
];
for (const [text, price, deposit, rent] of cases) {
  const c = read(text);
  assert.deepEqual([c.price,c.deposit,c.rent], [price,deposit,rent], text);
}
console.log('상가 입력', cases.length, '통과');

// 아파트 통계에 없던 군을 입력형 검색에서는 찾을 수 있어야 한다.
(async () => {
  const S = { t:'comm', ix:{sgg:{}} };
  const names = JSON.parse(fs.readFileSync(path.join(__dirname,'../assets/bjd.json'),'utf8'));
  const ix = vm.runInNewContext(page.match(/async function ix\(\) \{[\s\S]*?\n\}/)[0]+';ix', {S,SITE:'/',Jn:async()=>names});
  await ix();
  assert.equal(S.ix.sgg['28720'].name,'옹진군');
  assert.equal(S.ix.sgg['47760'].name,'영양군');
  const run = vm.runInNewContext(page.match(/async function evalComm\(o\) \{[\s\S]*?\n\}/)[0]+';evalComm', {
    S, CK, $: id => ({value:'',innerHTML:''}), document:{querySelector:()=>null},
    sggName:()=> '시험군', esc:String, manIn:()=>0, won:String, headHtml:()=>'', checkHtml:()=>'', paidHtml:()=>'',
    cardBox:()=>'', mountDots:()=>{}, afterRender:()=>{}
  });
  S.region = {g:'28720'};
  for (const n of [1,2,3]) {
    S.doc = {to:'202611', tr:{c:Array.from({length:n},()=>[20261101,'','','','',100,0,0,30000,0])}};
    await run({area:100,price:40000});
    assert.equal(!!S.last.r,n>=3);
  }
  console.log('누락 지역 2건 및 비교 최소 건수 3건 통과');
})().catch(e=>{console.error(e);process.exitCode=1;});
(async () => {
  const src = page.match(/const offiSummaryOnly[\s\S]*?async function availOf\(t\) \{[\s\S]*?\n\}/)[0];
  const ctx = {DATA:'/',Jn:async()=>({sgg:{'28720':{dem:{}},'11110':{n:5,dem:{}}}})};
  const list = await vm.runInNewContext(src+"\navailOf('offi').then(()=>Array.from(offiSummaryOnly))",ctx);
  assert.deepEqual(Array.from(list),['28720']);
  console.log('오피스텔 지역 통계와 건물 거래 자료 구분 통과');
})().catch(e=>{console.error(e);process.exitCode=1;});
