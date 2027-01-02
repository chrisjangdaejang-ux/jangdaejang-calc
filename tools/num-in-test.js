/* 숫자 입력칸 공통 관문(assets/num-in.js) 읽기 규칙 + 숫자 칸이 있는 화면에 빠짐없이 붙었는지 — 실행: node tools/num-in-test.js. 화면 동작은 tools/num-in-screen-test.js */
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), ROOT = path.join(__dirname, '..'), N = require('../assets/num-in.js'); let pass = 0, fail = 0;
const ck = (n, ok, g) => { if (ok) pass++; else { fail++; if (fail < 20) console.log('  실패:', n, JSON.stringify(g)); } }, M = { unit: '만 원' }, P = { dec: true, unit: '%' };
const good = [['30,000', M, 30000], ['30000', M, 30000], [' 30 000 ', M, 30000], ['+300', M, 300], ['0', M, 0], ['300만원', M, 300], ['300 만 원', M, 300], ['4.5', P, 4.5], ['4.', P, 4], ['.5', P, 0.5], ['4.5%', P, 4.5], ['12개월', { unit: '개월' }, 12], ['25년', { unit: '년' }, 25], ['3억 5,000만', { unit: '만원', kr: true }, 35000], ['1.5억', { kr: true }, 15000], ['3억5천', { kr: true }, 35000], ['-3', { signed: true, min: -5 }, -3], ['84.97', { dec: true, unit: '㎡' }, 84.97], ['1,234', P, 1234]];
for (const [r, o, v] of good) { const z = N.judge(r, o); ck('맞는 값 ' + r, z.ok && !z.empty && Math.abs(z.v - v) < 1e-9, z); }
for (const r of ['', '  ', null, undefined]) { const z = N.judge(r, M); ck('빈칸은 오류가 아님', z.ok && z.empty && Number.isNaN(z.v), z); }
const signs = ['-', '−', '–', '—', '－', '△', '▲', '('], bad = ['3.9.1', '4..5', '.', 'abc', '30~40', '30-40', '1e5', '5억', '3천', '５', '300000원', '25년', '84평', '4,5', '12a', 'ㅁ', '!', '3/4'];
for (const s of signs) for (const b of ['3.9', '30000', '0', '']) for (const o of [M, P]) { const z = N.judge(s + b, o); ck('부호를 지우지 않고 알림 ' + s + b, !z.ok && Number.isNaN(z.v) && /작은 수|숫자/.test(z.msg), z); }
for (const b of bad) { const z = N.judge(b, b === '4,5' ? P : M); ck('고쳐 읽지 않고 알림 ' + b, !z.ok && Number.isNaN(z.v) && z.msg.length > 8, z); }
ck("'3억 5,000만'을 만 원 칸에 넣으면 바꿔 적을 숫자를 알려 줌", /35,000/.test(N.judge('3억 5,000만', M).msg)); ck('정수 칸의 소수(60000.5 → 600005 방지)', !N.judge('60000.5', M).ok && !N.judge('60000.0', M).ok);
ck('음수가 정상인 칸도 범위는 봄', !N.judge('-9', { signed: true, min: -5 }).ok);
/* 아무 글자나 섞어도: 통과한 것은 숫자·쉼표·빈칸·점·그 칸 단위만 있고, 읽은 값이 글자에 적힌 수와 같음 */
let seed = 7; const rnd = k => (seed = (seed * 1103515245 + 12345) >>> 0) % k, CH = '0123456789.,-−() +억만천%년e~/'; for (let i = 0; i < 60000; i++) { const s = Array.from({ length: 1 + rnd(7) }, () => CH[rnd(CH.length)]).join(''), o = i % 2 ? M : P, z = N.judge(s, o); if (z.ok && !z.empty) { const t = s.trim().replace(/^\+/, '').replace(i % 2 ? /만$/ : /%$/, ''); ck('섞은 글 ' + s, /^[\d.,\s]+$/.test(t) && z.v === parseFloat(t.replace(/[,\s]/g, '')) && z.v >= 0, z); } }
/* 붙은 화면: 숫자 칸을 직접 그리거나, 그리는 공통 코드를 쓰는 모든 화면. 결제 화면(pay/·premium/checkout/)은 보호 영역이라 숫자 칸이 생기면 여기서 걸림 */
const ls = a => execFileSync('git', ['ls-files', '-z', ...a], { cwd: ROOT, maxBuffer: 1e8 }).toString().split('\0').filter(Boolean), rd = f => { try { return fs.readFileSync(path.join(ROOT, f), 'utf8'); } catch (e) { return null; } }, RE = /inputmode=[\\"']{0,2}(?:numeric|decimal)|type=[\\"']{0,2}number/;
const draw = ls(['assets/*.js', 'tax/*.js']).filter(f => f !== 'assets/num-in.js' && RE.test(rd(f) || '')).map(f => path.basename(f)); let on = 0, skip = 0; const miss = [], late = [];
for (const f of ls(['*index.html'])) { if (/^(apt|gu|dong|vt|offi)\//.test(f)) continue; const s = rd(f); if (s == null) { skip++; continue; } if (!RE.test(s) && !draw.some(a => s.includes(a))) continue; on++; const i = s.indexOf('num-in.js'), j = s.search(/<script(?![^>]*num-in\.js)[^>]*src=/); if (i < 0) miss.push(f); else if (/<script[^>]*num-in\.js[^>]*(defer|async)/.test(s) || s.indexOf('<input') >= 0 && i > s.indexOf('<input')) late.push(f); }
ck('숫자 칸이 있는 모든 화면에 관문이 붙음(빠진 화면)', !miss.length && on > 50, miss); ck('입력칸보다 먼저 불림', !late.length, late);
console.log(`숫자 입력 관문: ${pass}개 통과, ${fail}개 실패 · 붙은 화면 ${on}곳 · 이 폴더에 없어 못 본 화면 ${skip}곳`); process.exit(fail ? 1 : 0);
