/* 바깥 글꼴을 기다리느라 화면이 멈추지 않게 — 글꼴 줄 한 모양으로 맞추기(2027-01-03: 글꼴 서버가 답이 없으면 단추·지도가 나오지 않던 결함)
   node tools/font-line.js          모든 화면의 기다리는 글꼴 줄을 기다리지 않는 모양으로 바꿈
   node tools/font-line.js --check  바꾸지 않고, 기다리는 바깥 글꼴·모양 줄이 있는 파일을 적음(있으면 끝 코드 1) */
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process'), ROOT = path.join(__dirname, '..');
const LINK = /<link\b[^>]*>/gi, isOut = s => /\bhref\s*=\s*["']?(https?:)?\/\//i.test(s), isCss = s => /\brel\s*=\s*["']?[^"'>]*stylesheet/i.test(s);
/** 그리기·프로그램을 붙잡지 않는 모양인지: 인쇄용으로 받은 뒤 다 받으면 켬 */
const free = s => /\bmedia\s*=\s*["']?print\b/i.test(s) && /\bonload\s*=\s*"this\.media='all'"/i.test(s);
const fix = html => html.replace(LINK, s => (isOut(s) && isCss(s) && !free(s) && !/\bmedia=|\bonload=/i.test(s) ? s.replace(/\s*\/?>$/, ` media="print" onload="this.media='all'">`) : s));
/** 한 파일에서 기다리게 만드는 줄들: 바깥 모양 링크 · 바깥 @import · defer/async 없는 바깥 프로그램 */
function waits(name, src) {
  const t = /\.css$/.test(name) ? '' : src.replace(/<!--[\s\S]*?-->/g, ''), out = [];
  (t.match(LINK) || []).forEach(s => { if (isOut(s) && isCss(s) && !free(s)) out.push(s); });
  (t.match(/<script\b[^>]*\bsrc\s*=\s*["']?(https?:)?\/\/[^>]*>/gi) || []).forEach(s => { if (!/\b(defer|async)\b|type\s*=\s*["']?module/i.test(s)) out.push(s); });
  const css = /\.css$/.test(name) ? src : (t.match(/<style[\s\S]*?<\/style>/gi) || []).join('\n');
  (css.replace(/\/\*[\s\S]*?\*\//g, '').match(/@import[^;]*(https?:)?\/\/[^;]*;?/gi) || []).forEach(s => out.push(s)); return out;
}
const files = () => cp.execFileSync('git', ['-C', ROOT, 'ls-files', '-z', '--cached', '--others', '--exclude-standard', '*.html', '*.css'], { maxBuffer: 1 << 28 }).toString().split('\0').filter(f => f && fs.existsSync(path.join(ROOT, f)));
module.exports = { fix, waits, free, files, ROOT };
if (require.main === module) {
  const chk = process.argv.includes('--check'); let n = 0, all = 0; const bad = [];
  for (const f of files()) { const p = path.join(ROOT, f); let s = fs.readFileSync(p, 'utf8'); all++; if (!chk && /\.html$/.test(f)) { const z = fix(s); if (z !== s) { fs.writeFileSync(p, z); s = z; n++; } } const w = waits(f, s); if (w.length) bad.push(f + ' — ' + w[0].slice(0, 140)); }
  console.log(`파일 ${all}개 · 고친 것 ${n} · 기다리는 바깥 줄이 남은 것 ${bad.length}`); bad.slice(0, 20).forEach(x => console.log('  ' + x)); process.exit(bad.length ? 1 : 0);
}
