/* 한 질문씩 입력 틀(assets/step-wizard.js) 정적 점검: 붙인 화면의 질문 번호·필수 칸 id·캐시 목록 */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } };
const js = fs.readFileSync(path.join(ROOT, 'assets/step-wizard.js'), 'utf8');
ok(!/\.value\s*=(?!=)/.test(js), 'wizard must not write input values (보이기·숨기기만)');
ok(!/fetch\(|XMLHttpRequest|sendBeacon/.test(js), 'wizard must not send anything');
const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
for (const page of ['loan/index.html', 'switch/index.html', 'chungyak/index.html']) {
  const h = fs.readFileSync(path.join(ROOT, page), 'utf8');
  const m = h.match(/<script src="\.\.\/assets\/step-wizard\.js\?v=(\d+)"/);
  ok(m, page + ' loads step-wizard.js');
  if (m) ok(sw.includes(`'./assets/step-wizard.js?v=${m[1]}'`), page + ' version listed in sw.js');
  ok((h.match(/data-wiz="/g) || []).length === 1, page + ' one data-wiz box');
  const steps = [...h.matchAll(/data-wiz-step="(\d+)"/g)].map(x => +x[1]);
  const uniq = [...new Set(steps)].sort((a, b) => a - b);
  ok(uniq.length >= 2 && uniq.every((n, i) => n === i + 1), page + ' steps 1..N continuous: ' + uniq);
  for (const n of uniq) ok(new RegExp(`data-wiz-step="${n}" data-wiz-q="[^"]+"`).test(h), page + ` step ${n} has question`);
  for (const x of h.matchAll(/data-wiz-need="([^"]+)"/g)) for (const id of x[1].split(',')) ok(h.includes(`id="${id.trim()}"`), page + ' need id exists: ' + id);
}
ok(/data-wiz-deep/.test(js) && /hideRest/.test(js), 'deep mode (여러 묶음) supported');
const sh = fs.readFileSync(path.join(ROOT, 'switch/index.html'), 'utf8');
ok(/data-wiz="switch" data-wiz-deep/.test(sh), 'switch uses deep mode');
const ch = fs.readFileSync(path.join(ROOT, 'chungyak/index.html'), 'utf8');
ok(/data-wiz="chungyak" data-wiz-deep data-wiz-res="#elig"/.test(ch), 'chungyak eligibility uses deep mode + result');
for (const id of ['eSido', 'eReg', 'eKind', 'eSize', 'eDep', 'eCnt', 'eHead', 'eWin', 'eHouse', 'eEver', 'eKids', 'eBaby', 'eTax', 'eOld', 'eInst', 'eReloc']) ok(new RegExp(`<div data-wiz-step="\\d"[^>]*><label for="${id}">`).test(ch), 'chungyak field in a step: ' + id);
console.log(fail ? `step-wizard-test: ${fail} FAIL` : 'step-wizard-test: ok');
process.exit(fail ? 1 : 0);
