/* 면적당 가격 표기 = 3.3㎡(평)당(대표 12/26 공통 규칙 · 10회차 l120-1 — 건축비 근거 줄 '고시 ㎡당 232만 8천 원'이 답 끝에 그대로 나와 ㎡당·3.3㎡당이 섞임)
   AI 답 도구 파일의 화면·근거 글(따옴표 안 글자, 주석 제외)에 3.3 없이 쓴 '㎡당'·'평당'이 없어야 함(괄호 안 원 단위 참고 '(㎡당 …)'·정규식은 제외) */
const fs = require('fs'), path = require('path');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
const files = ['asst-tool-build.js', 'asst-tool-costs.js', 'asst-tool-market.js', 'asst-tool-bld.js', 'asst-tool-comm.js'].map(f => path.join(__dirname, '..', 'assets', f)).filter(f => fs.existsSync(f));
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1');
  const strs = [...src.matchAll(/'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g)].map(m => m[1] != null ? m[1] : m[2]).filter(s => /㎡\s*당|평당/.test(s));
  const badS = strs.filter(s => { const u = s.replace(/\(\s*(?:전용\s*|공시지가\s*)?㎡당[^)]*\)/g, ''); return /평당(?!첨)/.test(u) || /(?<!3\.3)(?<!3\.3 )(㎡|m²|제곱미터)\s*당(?!첨)/.test(u); }).filter(s => !/\\[dsS(]|\[|\]|\|/.test(s));
  t(!badS.length, `${path.basename(f)}: 3.3 없는 ㎡당·평당 글 없음`, badS);
}
t(/고시 원문은 1㎡ 기준 232만 8천 원/.test(fs.readFileSync(path.join(__dirname, '..', 'assets', 'asst-tool-build.js'), 'utf8')), '건축비 근거 줄: 원문 값은 "1㎡ 기준"으로(3.3㎡당 770만 원이 대표 표기)');
console.log(`v2-unit33: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
