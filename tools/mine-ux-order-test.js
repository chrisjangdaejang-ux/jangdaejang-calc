/* engine #204·#49: 단지를 고르면 시세가 맨 위 — 순서·접기 정적 회귀 검사 (ChatGPT calc PR #45 검사 아이디어를 main 구조에 맞춤) */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const s = fs.readFileSync(path.join(__dirname, '../mine/index.html'), 'utf8');
const fc = fs.readFileSync(path.join(__dirname, '../assets/fc-soon.js'), 'utf8');
let n = 0;
function before(a, b){ const i = s.indexOf(a), j = s.indexOf(b); assert.ok(i >= 0 && j >= 0 && i < j, a + ' 가 ' + b + ' 보다 앞에 있어야 해요'); n++; }
before('id="djFind"', 'class="dhead"');            // [다른 단지 찾기] → 시세 카드
before('class="dhead"', 'id="trades"');           // 시세 → 최근 실거래
before('id="trades"', 'id="cPrice"');             // 실거래 → 가격 추이
before('id="cPrice"', '<h2>평형별 시세');           // 추이 → 평형별
before('<h2>평형별 시세', '같은 동·구와 비교');       // 평형별 → 동·구 비교
assert.ok(/<details class="save" id="saveBox">/.test(s), '내 집 저장 양식은 접혀 있어야 해요'); n++;
assert.ok(/body\.dj [^{]*#findSec[^{]*\{display:none/.test(s), '결과가 있으면 찾기 칸·소개를 숨겨야 해요'); n++;
assert.ok(!/prefers-color-scheme:\s*dark/.test(fc), '사이트가 밝은 화면뿐이라 준비 현황 칸만 어둡게 바꾸면 검은 글씨가 어두운 바탕에 놓여요'); n++;
assert.ok(/body\.dj2 #villaSec>section\.panel:first-child/.test(s) && s.includes("'다른 빌라 찾기'") && s.includes("'다른 오피스텔 찾기'") && s.includes("'다른 상가·건물 찾기'"), '빌라·오피스텔·상가 결과도 찾기 칸을 접고 [다른 ○○ 찾기]'); n++;
assert.ok(s.includes("'다른 오피스텔 찾기', 'ofB'") && s.includes("'다른 상가·건물 찾기', 'cmB'") && /res\.children\.length && \(!pick \|\| pick\.value\)/.test(s), '빌라·오피스텔·상가: 시·군·구만 골랐을 때(지역 정보)는 고르기 칸을 접지 않고, 건물을 고른 뒤에만 결과를 맨 위로(사이트 자동 점검 12/8)'); n++;
const ov = fs.readFileSync(path.join(__dirname, '../assets/offi-view.js'), 'utf8');
assert.ok(ov.indexOf('<div class="stats">', ov.indexOf("$('ofRes').innerHTML")) < ov.indexOf("narO(S.g, u, 'narOu')"), '오피스텔: 시세 숫자 → 설명 순서'); n++;
console.log('mine UX order: ' + n + ' checks passed');
