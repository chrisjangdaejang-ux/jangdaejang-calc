/* 전월세 실거래 표 '갱신' 계약 인상률(종전 보증금·월세 대비 — 대표 2026-12-12 11:03, 1차) 시험 — assets/price-sheet.js renewTxt·rentTableHtml
   공개 자료 행 = [연월일, 전용, 층, 보증금, 월세, 0 신규·1 갱신·2 미기재, 계약기간, 종전 보증금, 종전 월세](엔진 rent_site.py — 이미 들어 있음)
   실행: node tools/rent-renewal-test.js */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
function check(name, ok, info) { if (ok) pass++; else { fail++; console.log('실패: ' + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 300) : '')); } }
const won = v => (v >= 10000 ? `${Math.floor(v / 10000)}억${v % 10000 ? ' ' + (v % 10000).toLocaleString() + '만' : ''} 원` : `${v.toLocaleString()}만 원`);
const root = { JDJ_MINE: { trades: () => [], monthDeals: () => [], won } }, ctx = { self: root, module: { exports: {} } };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'assets/price-sheet.js'), 'utf8'), ctx);
const PS = ctx.module.exports;
check('price-sheet 불러옴(renewTxt)', !!(PS && PS.renewTxt));
if (PS) {
  const m = root.JDJ_MINE;
  check('전세 갱신: 종전 5억 → 5억 2,500만 = +5%', PS.renewTxt([20261101, 84.9, 10, 52500, 0, 1, '', 50000, 0], 'jeonse', m) === '종전 5억 원 → +5%');
  check('월세 갱신: 종전 월 100만 → 105만 = +5%, 보증금 같으면 생략', PS.renewTxt([20261101, 59, 3, 10000, 105, 1, '', 10000, 100], 'monthly', m) === '종전 월 100만원 → +5%');
  check('월세 갱신: 보증금도 바뀌면 함께', PS.renewTxt([20261101, 59, 3, 12000, 105, 1, '', 10000, 100], 'monthly', m) === '종전 월 100만원 → +5% · 보증금 +20%');
  check('갱신인데 보증금 내림', PS.renewTxt([20261101, 84, 5, 45000, 0, 1, '', 50000, 0], 'jeonse', m) === '종전 5억 원 → -10%');
  check('신규·미기재·종전 없음 → 빈칸(지어내지 않음)', PS.renewTxt([20261101, 84, 5, 45000, 0, 0, '', 50000, 0], 'jeonse', m) === '' && PS.renewTxt([20261101, 84, 5, 45000, 0, 2, '', 50000, 0], 'jeonse', m) === '' && PS.renewTxt([20261101, 84, 5, 45000, 0, 1], 'jeonse', m) === '');
  const h = PS.rentTableHtml([[20261101, 84.9, 10, 52500, 0, 1, '', 50000, 0], [20261001, 84.9, 7, 55000, 0, 0]], ['11680', '대치동', '316', '가상', '84㎡'], 'jeonse', {});
  check('표: 갱신 줄에 인상률, 신규 줄에는 없음', /종전 5억 원 → \+5%/.test(h) && (h.match(/jps-rn/g) || []).length === 1, h.slice(0, 400));
}
const src = fs.readFileSync(path.join(ROOT, 'assets/price-sheet.js'), 'utf8');
check('카드사 심사 중 리포트 화면(/premium/)은 그대로(frozenPage)', /rn=frozenPage\(\)\?'':renewTxt\(t,kind,m\)/.test(src));
console.log(`전월세 갱신 인상률: ${pass} 통과 · ${fail} 실패`);
process.exit(fail ? 1 : 0);
