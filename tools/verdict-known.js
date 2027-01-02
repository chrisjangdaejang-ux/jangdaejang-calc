/* 확인 못 함이 tools/verdict-known.txt 에 적힌 것뿐인지: node verdict-known.js <기록 파일> <시험 파일> → known | new
   목록 한 줄 = 시험 파일 | 종류(browser·data·part) | 까닭 · 어디서 확인하는지 */
'use strict';
const fs = require('fs'), path = require('path');
const LIST = path.join(__dirname, 'verdict-known.txt');
function read(t) { return t.split('\n').map(x => x.trim()).filter(x => x && x[0] !== '#').map(x => { const [f, kind, why] = x.split('|').map(y => (y || '').trim()); return { f, kind, why }; }); }
function judge(recs, f, list) {
  const mine = recs.filter(r => r.f === path.basename(f)), u = mine.flatMap(r => r.unknown || []);
  return mine.length && u.length && u.every(x => list.some(l => l.f === path.basename(f) && l.kind === x.kind && l.why)) ? 'known' : 'new';
}
module.exports = { read, judge, LIST };
if (require.main === module) {
  let recs = []; try { recs = fs.readFileSync(process.argv[2], 'utf8').split('\n').filter(Boolean).map(x => JSON.parse(x)); } catch (e) { /* 기록이 없으면 새 것 */ }
  process.stdout.write(judge(recs, process.argv[3], read(fs.readFileSync(LIST, 'utf8'))));
}
