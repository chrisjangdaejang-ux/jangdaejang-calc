/* Independent development schedule evidence tests. Run: node tools/chatgpt-development-evidence-test.js */
'use strict';
const assert = require('node:assert/strict');
const V = require('../assets/devmap-view.js');
const F = require('./guide-eval/chatgpt-development-consult-audit.json');
for (const t of F.tests) assert.equal(V.dues(t.input).length, t.expected, t.id);
for (const [date,n] of [['2026-02-30',0],['2026-13',0],['2026-02',1],['2026',1],['2024-02-29',1],['2025-02-29',0]]) assert.equal(V.dues({due:[{say:'2030년 개통 목표',src:{official:true,url:'https://www.korea.kr/',date}}]}).length,n,date);
assert.equal(V.dues({due:[{say:'2030년 개통 목표',src:{official:'false',url:'https://www.korea.kr/',date:'2024-02-28'}}]}).length,0);
console.log('13 evidence guard cases passed');
