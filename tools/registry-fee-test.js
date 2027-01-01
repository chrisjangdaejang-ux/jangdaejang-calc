/* 등기부 수수료는 assets/fees.js 한 곳(대법원규칙 제3301호, 2026.11.23 시행: 인터넷 열람 1,100원·발급 1,400원·등기소 창구 1,600원) — 글 속에 금액이 따로 박혀 옛 금액(700원·1,000원·1,200원)이 남는 것을 막음.
   지방 완화 스트레스 금리가 끝나는 날도 대출 규칙(loan-rules.js) 한 곳(2027.01.01 에도 '2026년 말까지'라고 나가던 것) — node tools/registry-fee-test.js */
'use strict';
const fs = require('node:fs'), path = require('node:path'), cp = require('node:child_process'), ROOT = path.join(__dirname, '..'), rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let ok = 0, n = 0; const check = (name, c, d) => { n++; if (c) ok++; else console.log('FAIL ' + name, d === undefined ? '' : JSON.stringify(d).slice(0, 400)); };
const F = require('../assets/fees.js'), G = require('../assets/guide-core.js'), L = require('../assets/loan-core.js');
check('공식 금액', F.REG.view === 1100 && F.REG.issue === 1400 && F.REG.office === 1600 && F.REG.from === '2026-11-23' && /제3301호/.test(F.REG.law) && F.view === '1,100원' && F.since === '2026년 11월 23일부터', F);
/* 사람이 보는 파일 전체: 등기·열람·발급 옆에 수수료 금액을 직접 적은 곳이 없음(주석·공공 수수료가 아닌 우리 상품 약관은 뺌) */
const files = cp.execFileSync('git', ['-C', ROOT, 'ls-files', '--', 'assets', 'agent', 'assistant', 'buy', 'check', 'jeonse', 'land', 'loan', 'map', 'mine', 'move', 'my', 'parcel', 'premium', 'rent', 'solve', 'switch', 'tax', 'worker', 'index.html'], { maxBuffer: 1e9 }).toString().split('\n').filter(f => /\.(js|html)$/.test(f) && !/vendor|\.min\.|^assets\/fees\.js$|^move\/terms\//.test(f)), hit = [];
for (const f of files) { let s; try { s = rd(f); } catch (e) { continue; } if (s.length > 5e6) continue; s = s.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' ')); for (const m of s.matchAll(/(?<![\d,.])(700|1,?000|1,?100|1,?200|1,?400|1,?600)\s*원/g)) { const c = s.slice(Math.max(0, m.index - 40), m.index + 30); if (/(등기부?|등기사항|등기소)[^<\n]*|열람\s*(수수료)?\s*[\d]|발급\s*(1통)?\s*[\d]/.test(c) && /(열람|발급)/.test(c)) hit.push(`${f}:${s.slice(0, m.index).split('\n').length} ${c.replace(/\s+/g, ' ')}`); } }
check('글 속에 따로 적은 등기 수수료 없음', !hit.length, hit);
const q = [G.infoAnswer, G.toolInfo].filter(Boolean).map(f => { try { return JSON.stringify(f('등기부등본 어디서 떼고 뭘 확인해요?', {}) || ''); } catch (e) { return ''; } }).join('') || '', src = rd('assets/guide-core.js');
check('비서 안내가 fees.js 값을 씀', /F\.view/.test(src) && /F\.office/.test(src) && !/열람 700원/.test(src), q.slice(0, 100));
check('이어지는 상담 글', /F\.view/.test(rd('assets/asst-topics.js')) && /F\.issue/.test(rd('assets/asst-topics.js'))); check('등기부 받는 방법', /FE\.view/.test(rd('assets/reg-upload.js')));
for (const f of ['index.html', 'assistant/index.html', 'map/index.html', 'solve/index.html', 'agent/pro/reg/index.html', 'jeonse/safety/index.html', 'jeonse/guard/index.html']) { const s = rd(f), a = s.indexOf('assets/fees.js'), b = Math.min(...['assets/guide-core.js?', 'assets/reg-upload.js?'].map(x => s.indexOf(x)).filter(x => x > 0)); check(`${f}: 수수료 파일을 먼저 받음`, a > 0 && a < b, [a, b]); }
/* 지방 스트레스 금리 */
const to = L.R.STRESS.periods.find(x => x.id === 'local').eff.to; check('대출 규칙의 끝 날', /^\d{4}-\d{2}-\d{2}$/.test(to), to);
for (const f of ['buy/index.html', 'buy/report/index.html', 'switch/index.html']) { const s = rd(f); check(`${f}: 끝나는 날을 글에 박지 않음`, !/2026(년|\.)\s*(말|12(월|\.)\s*31일?)\s*까지/.test(s) && /STRESS\.periods\.find/.test(s)); }
console.log(`registry-fee: ${ok}/${n}`); process.exitCode = ok === n ? 0 : 1;
