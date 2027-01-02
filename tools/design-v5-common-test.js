/* 합격 디자인 v5 2단계(홈·공통 v02.3) 공통 값 — assets/aplus.css · assets/tabbar.js
   ① 색 값이 합격본과 같음 ② 글자·바탕 명암비 4.5 이상(값에서 직접 계산) ③ 화면 코드가 쓰는 예전 변수 이름이 모두 남아 있음 ④ 단추·입력칸 44px 이상
   실행: node tools/design-v5-common-test.js */
'use strict';
const fs = require('fs'), path = require('path');
const css = fs.readFileSync(path.join(__dirname, '../assets/aplus.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
let pass = 0, fail = 0;
const check = (n, ok, i) => { if (ok) pass++; else { fail++; console.log('  실패: ' + n + (i !== undefined ? ' ' + JSON.stringify(i, null, 1).slice(0, 9000) : '')); } };
const block = re => { const m = re.exec(css), o = {}; if (m) m[1].replace(/(--[\w-]+)\s*:\s*([^;]+);/g, (x, k, v) => { o[k] = v.trim(); }); return o; };
const mint = block(/:root, \[data-theme="mint"\]\{([^}]*)\}/), blue = Object.assign({}, mint, block(/\n\[data-theme="blue"\]\{([^}]*)\}/));
const val = (t, k) => { let v = t[k], i = 0, m; while (v && (m = /^var\((--[\w-]+)\)$/.exec(v)) && i++ < 5) v = t[m[1]]; return (v || '').toUpperCase(); };
const WANT = { '--brand': '#087F60', '--brand-soft': '#E5F5EF', '--brand-strong': '#096F55', '--brand-line': '#B3DEC9', '--bg': '#F7F9F8', '--surface': '#FFFFFF', '--surface-muted': '#F1F5F3', '--text': '#192D32', '--text-sub': '#53686C', '--line': '#DCE5E1', '--line-strong': '#C1D1CB', '--up': '#C5382F', '--up-l': '#FDECEA', '--down': '#235FE0', '--down-l': '#EFF6FF', '--warn': '#92400E', '--warn-l': '#FEF3C7', '--danger': '#B91C1C', '--danger-l': '#FEE2E2' };
for (const k in WANT) check('합격본 색 ' + k, val(mint, k) === WANT[k], val(mint, k));
const BLUE = { '--brand': '#1B56B8', '--brand-strong': '#16469A', '--brand-soft': '#EAF1FC', '--brand-line': '#BDD2F3', '--bg': '#F5F7FA', '--line': '#D7E0EC', '--line-strong': '#BCC9DC' };
for (const k in BLUE) check('파란색 전환 ' + k, val(blue, k) === BLUE[k], val(blue, k));
const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const PAIRS = [['--text', '--surface'], ['--text', '--bg'], ['--text-sub', '--surface'], ['--text-sub', '--bg'], ['--text-sub', '--surface-muted'], ['--sub2', '--surface'], ['--sub2', '--gray'], ['--sub3', '--surface'], ['--brand', '--surface'], ['--brand-strong', '--brand-soft'], ['--up', '--surface'], ['--down', '--surface'], ['--down', '--down-l'], ['--up', '--up-l'], ['--neg', '--neg-l'], ['--up', '--surface-muted'], ['--neg', '--gray'], ['--blue', '--blue-l'], ['--blue', '--gray'], ['--gold-t', '--surface'], ['--gold-t', '--creamc'], ['--warn', '--warn-l'], ['--danger', '--danger-l']];
const low = [];
for (const [n, t] of [['민트', mint], ['파란색', blue]]) for (const [a, b] of PAIRS) { const r = cr(val(t, a), val(t, b)); check(`${n} 명암비 ${a} / ${b} ≥ 4.5`, r >= 4.5, +r.toFixed(2)); low.push(r); }
/* 실제 화면에 적힌 조합 전수: 모든 html·css·js 의 한 규칙 안에서 글자색·바탕색이 함께 정해진 곳(공통 변수가 하나라도 든 것)을 찾아 두 색 표(민트·파란색)로 계산 — 짝 몇 개만 골라 보다가 세금·대출 경고 표시(4.40)를 놓친 것(ChatGPT #1076).
   기준 4.5, 같은 규칙에 큰 글자(24px 이상, 굵으면 18.7px 이상)라고 적힌 곳은 3. 칸 밖(부모)에서 바탕을 물려받는 글자는 이 계산에 안 들어감 */
for (const [tn, T] of [['민트', mint], ['파란색', blue]]) {
  const ROOT = path.join(__dirname, '..'), hex = v => { v = v.trim().replace(/\s*!important$/, ''); const m = /^var\((--[\w-]+)(?:\s*,\s*(#[0-9a-f]{3,6}))?\)$/i.exec(v); if (m) v = val(T, m[1]) || m[2] || ''; if (/^white$/i.test(v)) v = '#FFFFFF'; if (/^#[0-9a-f]{3}$/i.test(v)) v = '#' + [...v.slice(1)].map(c => c + c).join(''); return /^#[0-9a-f]{6}$/i.test(v) ? v.toUpperCase() : ''; };
  const pairs = new Map(); let files = 0;
  (function walk(d) { for (const f of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) { const r = d ? d + '/' + f.name : f.name; if (/^(\.git|node_modules|tools|docs|apt|villa\/z|sitemaps|assets\/(leaflet|vendor))$/.test(r)) continue; if (f.isDirectory()) { walk(r); continue; } if (!/\.(html|css|js)$/.test(f.name)) continue; files++;
    for (const m of fs.readFileSync(path.join(ROOT, r), 'utf8').matchAll(/([^{}]{0,80})\{([^{}]{5,900})\}/g)) { const g = k => (new RegExp('(?:^|;)\\s*' + k + '\\s*:\\s*([^;]+)').exec(m[2]) || [])[1] || '', c = g('color'), b = g('background(?:-color)?'); if (!c || !b || !/var\(--/.test(c + b)) continue; const px = parseFloat(g('font-size')) || 0, big = px >= 24 || (px >= 18.7 && +g('font-weight') >= 700), k = c.trim() + ' / ' + b.trim() + (big ? ' 큰 글자' : ''); if (!pairs.has(k)) pairs.set(k, [c, b, [], big]); pairs.get(k)[2].push(r + ' ' + m[1].trim().slice(-40)); } } })('');
  let n = 0, places = 0; const bad = [];
  for (const [k, [c, b, at, big]] of pairs) { const x = hex(c), y = hex(b); if (!x || !y || x === y) continue; n++; places += at.length; const q = cr(x, y); if (q < (big ? 3 : 4.5)) bad.push(k + ' = ' + q.toFixed(2) + ' ×' + at.length + ' (' + at[0] + ')'); }
  check(`${tn}: 실제 화면에 적힌 글자·바탕 조합 ${n}종(${places}곳, 파일 ${files}개) 명암비`, n > 40 && !bad.length, bad); console.log(`  ${tn}: 글자·바탕 조합 ${n}종 ${places}곳 계산, 기준 아래 ${bad.length}종`);
}
for (const k of ['--sub', '--sub2', '--sub3', '--gray', '--gray2', '--blue', '--blue-d', '--blue-l', '--gold', '--creamc', '--creamb', '--neg', '--neg-l', '--pos', '--pos-l', '--cream', '--olive', '--ink', '--muted', '--red', '--green', '--amber', '--card', '--page', '--touch', '--focus-ring', '--focus-soft', '--font', '--line2']) check('예전 이름 그대로 ' + k, !!mint[k]);
check('단추·입력칸 누르는 높이 44px 이상', /\.btn\{[^}]*min-height:48px/.test(css) && /\.inp\{[^}]*min-height:52px/.test(css) && /\.chip\{min-height:44px/.test(css) && /\.topbtn\{[^}]*min-height:44px/.test(css));
check('카드·단추 모서리는 공통 값 하나로', /--r-card:14px/.test(css) && /--r-btn:10px/.test(css) && /\.panel\{[^}]*var\(--r-card\)/.test(css) && /\.btn\{[^}]*var\(--r-btn\)/.test(css));
console.log(`design-v5-common-test: ${pass} 통과, ${fail} 실패 · 가장 낮은 명암비 ${Math.min(...low).toFixed(2)}`);
process.exit(fail ? 1 : 0);
