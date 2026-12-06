// 취득세 화면: 계산하면 결과가 첫 화면 맨 위(engine #49 대표 12/6 화면 배열 원칙) — 구조 회귀 검사
const fs = require('fs'), path = require('path');
const h = fs.readFileSync(path.join(__dirname, '..', 'tax', 'index.html'), 'utf8');
const u = fs.readFileSync(path.join(__dirname, '..', 'tax', 'tax-ui.js'), 'utf8');
let ok = 0, bad = 0;
const t = (name, c) => { if (c) ok++; else { bad++; console.log('FAIL', name); } };
t('결과 모드에서 소개·입력 칸 접기', h.includes('#vAcq.ares>.hero,#vAcq.ares>.q{display:none}'));
t('입력 요약 줄이 결과 바로 위', /id="aSum" hidden>[\s\S]{0,260}<\/div>\s*<div class="sec result rf-v rf-in" id="aRes" hidden><\/div>/.test(h));
t('계산하면 결과 모드 + 맨 위로', /\$\('aRes'\)\.hidden = false;[\s\S]{0,700}\$\('vAcq'\)\.classList\.add\('ares'\);\s*window\.scrollTo\(0, 0\);/.test(u));
t('[조건 바꾸기]는 입력 칸 다시 펼침', /\$\('aEdit'\)\.addEventListener\('click', \(\) => \{ aOpen\(\);/.test(u));
t('다른 화면에서 다시 들어오면 입력 칸부터', /v === 'acq' && \$\('vAcq'\)\.classList\.contains\('ares'\)/.test(u));
t('tax-ui 버전 sw 와 일치', (h.match(/tax-ui\.js\?v=(\d+)/) || [])[1] === (fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8').match(/tax\/tax-ui\.js\?v=(\d+)/) || [])[1]);
console.log(`tax-acq-first-test ${ok}/${ok + bad}`); if (bad) process.exit(1);
