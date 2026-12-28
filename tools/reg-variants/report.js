/* 등기부 서류 올리기 형태별 시험 — 결과표 만들기. 사용: node tools/reg-variants/report.js <출력 폴더> [경우,…]
   fixtures 를 채점해 <출력 폴더>/result.json·result.md 를 쓰고 요약을 찍어요. */
'use strict';
const fs = require('fs'), path = require('path');
const { gradeAll } = require('./grade.js');
const OUT = process.argv[2] || '/tmp/reg-variants', ONLY = process.argv[3] ? process.argv[3].split(',') : null;
const cases = JSON.parse(fs.readFileSync(path.join(__dirname, 'cases.json'), 'utf8')), byId = {}; cases.forEach(c => { byId[c.id] = c; });
const rows = gradeAll().rows.filter(r => !ONLY || ONLY.indexOf(r.case) >= 0);
const exp = c => !c.expect.reg ? '등기부 아님 → 멈춤' : [c.expect.co ? '공유 ' + c.expect.owners.map(o => `${o[0]} ${o[2]}분의${o[1]}`).join('·') : '소유 ' + c.expect.owner,
  '권리 ' + ((c.expect.liens || []).map(a => (a / 10000) + '억').join('+') || '없음'), Object.keys(c.expect.flags || {}).filter(k => c.expect.flags[k]).join('·') || '위험 없음'].join(' / ');
const gotS = r => r.got.err ? '못 읽음(' + r.got.err + ')' : [`판정 ${r.got.lv}${r.got.unsure ? '(판독불가)' : ''}`, r.got.co ? '공유' : '소유 ' + (r.got.owner || '-'), '권리 ' + ((r.got.liens || []).map(a => (a / 10000) + '억').join('+') || '없음'),
  Object.keys(r.got.flags || {}).filter(k => r.got.flags[k] === 1).join('·')].filter(Boolean).join(' / ');
const md = ['| 경우 | 형태 | 길 | 기대 | 실제 | 판정 | 원인 추정 |', '|---|---|---|---|---|---|---|'].concat(rows.map(r => `| ${r.case} | ${r.form} | ${r.pipe} | ${exp(byId[r.case])} | ${gotS(r)} | ${r.st} | ${(r.why || []).join(' · ').replace(/\|/g, '/').slice(0, 220)} |`));
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'result.md'), md.join('\n'));
fs.writeFileSync(path.join(OUT, 'result.json'), JSON.stringify(rows, null, 1));
const cnt = {}; rows.forEach(r => { cnt[r.st] = (cnt[r.st] || 0) + 1; });
console.log('채점', rows.length, '건:', JSON.stringify(cnt));
rows.filter(r => r.st === 'fatal').forEach(r => console.log('치명', r.key, '—', r.why.join(' · ')));
rows.filter(r => r.real && r.real !== 'same').forEach(r => console.log('받침 점검', r.key, r.real));
