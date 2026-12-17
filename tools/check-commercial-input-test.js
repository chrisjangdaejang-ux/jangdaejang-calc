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
