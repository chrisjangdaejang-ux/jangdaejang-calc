/* 등기사항증명서 수수료(대법원규칙, 2026-11-23 시행: 인터넷 열람 1,100원·발급 1,400원) — 옛 700원·1,000원 안내 회귀 방지
   (engine #313 ChatGPT 12/12 21:11 실제 AI 시험 G04 지적) */
'use strict';
const fs = require('node:fs'), path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '../assets/asst-topics.js'), 'utf8');
let ok = 0, n = 0;
const check = (name, c) => { n++; ok += !!c; console.log((c ? 'ok  ' : 'FAIL') + ' ' + name); };
check('등기부 안내에 열람 1,100원·발급 1,400원', /열람 1,100원, 발급 1,400원/.test(src));
check('옛 수수료(열람 700원·발급 1,000원) 없음', !/열람 700원|발급 1,000원/.test(src));
console.log(`registry-fee: ${ok}/${n}`);
process.exitCode = ok === n ? 0 : 1;
